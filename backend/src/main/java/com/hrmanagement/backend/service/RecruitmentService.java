package com.hrmanagement.backend.service;

import com.hrmanagement.backend.dto.RecruitmentDtos.*;
import com.hrmanagement.backend.entity.*;
import com.hrmanagement.backend.entity.enums.*;
import com.hrmanagement.backend.entity.id.*;
import com.hrmanagement.backend.mapper.RecruitmentMapper;
import com.hrmanagement.backend.notification.event.InterviewScheduledEvent;
import com.hrmanagement.backend.repository.*;
import com.hrmanagement.backend.security.AppRole;
import com.hrmanagement.backend.security.CustomUserDetails;
import jakarta.persistence.criteria.JoinType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.*;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class RecruitmentService {
    private final ApplicationRepository applications;
    private final InterviewProcessRepository interviews;
    private final InterviewStageRepository stages;
    private final InterviewMethodRepository methods;
    private final AccountRepository accounts;
    private final CandidateRepository candidates;
    private final JobDescriptionRepository jobs;
    private final RecruitmentMapper mapper;
    private final ApplicationDecisionService decisions;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;
    private final long duration;

    public RecruitmentService(ApplicationRepository applications, InterviewProcessRepository interviews,
            InterviewStageRepository stages, InterviewMethodRepository methods, AccountRepository accounts,
            CandidateRepository candidates, JobDescriptionRepository jobs, RecruitmentMapper mapper,
            ApplicationDecisionService decisions, ApplicationEventPublisher eventPublisher, Clock clock,
            @Value("${app.interview-duration-minutes:60}") long duration) {
        if (duration <= 0)
            throw new IllegalArgumentException("Interview duration must be positive");
        this.applications = applications;
        this.interviews = interviews;
        this.stages = stages;
        this.methods = methods;
        this.accounts = accounts;
        this.candidates = candidates;
        this.jobs = jobs;
        this.mapper = mapper;
        this.decisions = decisions;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
        this.duration = duration;
    }

    public Lookups lookups() {
        return lookups(null, null);
    }

    public Lookups lookups(UUID jobId, UUID stageId) {
        List<Account> staff = accounts.findStaff();
        if (jobId != null && stageId != null) {
            JobDescription job = jobs.findById(jobId).orElse(null);
            InterviewStage stage = stages.findById(stageId).orElse(null);
            staff = job == null || stage == null ? List.of()
                    : staff.stream().filter(account -> eligibleInterviewer(account, job, stage)).toList();
        }
        return new Lookups(
                stages.findAllByOrderByIsOrderAscIsIdAsc().stream().filter(s -> !LegacyOutcomeStages.isOutcome(s))
                        .map(mapper::stage).toList(),
                methods.findAll(Sort.by("imName", "imId")).stream().map(m -> new Option(m.getImId(), m.getImName()))
                        .toList(),
                staff.stream().map(mapper::interviewer).toList(),
                jobs.findAllByOrderByJdTitleAscJdIdAsc().stream().map(mapper::job).toList());
    }

    private boolean eligibleInterviewer(Account account, JobDescription job, InterviewStage stage) {
        AppRole role = AppRole.fromRoleName(account.getRole().getRoleName());
        if (isTechnicalStage(stage)) {
            return role == AppRole.INTERVIEWER
                    && job.getDepartment() != null
                    && account.getDepartment() != null
                    && job.getDepartment().getDepId().equals(account.getDepartment().getDepId());
        }
        return role == AppRole.RECRUITER || role == AppRole.HR_MANAGER;
    }

    private boolean isTechnicalStage(InterviewStage stage) {
        String name = stage.getIsName() == null ? "" : stage.getIsName().toLowerCase(Locale.ROOT);
        return name.contains("kỹ thuật") || name.contains("ky thuat") || name.contains("technical");
    }

    public PageResult<ApplicationView> pipeline(String query, UUID jobId, ApplicationStatus status, UUID stageId,
            int page, int size) {
        Specification<Application> spec = (root, q, cb) -> cb.conjunction();
        CustomUserDetails user = currentUser();
        if (user != null && user.getAppRole() == AppRole.INTERVIEWER) {
            UUID accId = user.getAccId();
            spec = spec.and((r, q, cb) -> {
                var assigned = q.subquery(Integer.class);
                var ip = assigned.from(InterviewProcess.class);
                assigned.select(cb.literal(1)).where(
                        cb.equal(ip.get("application"), r),
                        cb.equal(ip.get("interviewer").get("accId"), accId));
                return cb.exists(assigned);
            });
        }
        if (jobId != null)
            spec = spec.and((r, q, cb) -> cb.equal(r.get("jobDescription").get("jdId"), jobId));
        if (status != null)
            spec = spec.and((r, q, cb) -> cb.equal(r.get("appStatus"), status));
        if (query != null && !query.isBlank())
            spec = spec.and((r, q, cb) -> {
                var candidate = r.join("candidate", JoinType.LEFT);
                var account = candidate.join("account", JoinType.LEFT);
                var jd = r.join("jobDescription", JoinType.LEFT);
                String term = "%"
                        + query.toLowerCase(Locale.ROOT).replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
                return cb.or(
                        cb.like(cb.lower(account.get("accName")), term, '!'),
                        cb.like(cb.lower(account.get("accEmail")), term, '!'),
                        cb.like(cb.lower(jd.get("jdTitle")), term, '!'));
            });
        var operationalStageIds = stages.findAllByOrderByIsOrderAscIsIdAsc().stream()
                .filter(s -> !LegacyOutcomeStages.isOutcome(s)).map(InterviewStage::getIsId).toList();
        if (stageId != null)
            spec = spec.and((r, q, cb) -> {
                var matching = q.subquery(Integer.class);
                var ip = matching.from(InterviewProcess.class);
                var later = matching.subquery(Integer.class);
                var other = later.from(InterviewProcess.class);
                later.select(cb.literal(1)).where(
                        cb.equal(other.get("application"), r),
                        other.get("interviewStage").get("isId").in(operationalStageIds),
                        cb.greaterThan(other.get("interviewStage").get("isOrder"),
                                ip.get("interviewStage").get("isOrder")));
                matching.select(cb.literal(1)).where(
                        cb.equal(ip.get("application"), r),
                        cb.equal(ip.get("interviewStage").get("isId"), stageId),
                        cb.not(cb.exists(later)));
                return cb.exists(matching);
            });
        var result = applications.findAll(spec, PageRequest.of(page, size, Sort.by("appCreatedAt").descending()));
        var current = latest(result.isEmpty() ? List.of() : interviews.findForApplications(result.getContent()));
        return new PageResult<>(result.stream().map(a -> mapper.application(a, current.get(a.getAppId()))).toList(),
                result.getTotalElements(), page, size);
    }

    public PageResult<InterviewView> schedule(LocalDate from, LocalDate to, UUID interviewerId, UUID jobId,
            UUID stageId, InterviewProcessStatus status, String query, int page, int size) {
        if (from != null && to != null && to.isBefore(from))
            throw bad("Ngày kết thúc phải từ ngày bắt đầu trở đi.");

        CustomUserDetails user = currentUser();
        UUID effectiveInterviewerId = (user != null && user.getAppRole() == AppRole.INTERVIEWER)
                ? user.getAccId()
                : interviewerId;

        Specification<InterviewProcess> spec = (r, q, cb) -> cb.conjunction();
        if (status == InterviewProcessStatus.SCHEDULED || status == InterviewProcessStatus.UNSCHEDULED)
            spec = spec.and((r, q, cb) -> cb.equal(r.get("application").get("appStatus"), ApplicationStatus.SUBMITTED));
        if (from != null)
            spec = spec.and((r, q, cb) -> cb.greaterThanOrEqualTo(r.get("ipScheduledAt"), from.atStartOfDay()));
        if (to != null)
            spec = spec.and((r, q, cb) -> cb.lessThan(r.get("ipScheduledAt"), to.plusDays(1).atStartOfDay()));
        if (effectiveInterviewerId != null)
            spec = spec.and((r, q, cb) -> cb.equal(r.get("interviewer").get("accId"), effectiveInterviewerId));
        if (jobId != null)
            spec = spec.and((r, q, cb) -> cb.equal(r.get("application").get("jobDescription").get("jdId"), jobId));
        var operationalStageIds = stages.findAllByOrderByIsOrderAscIsIdAsc().stream()
                .filter(s -> !LegacyOutcomeStages.isOutcome(s)).map(InterviewStage::getIsId).toList();
        if (stageId != null)
            spec = spec.and((r, q, cb) -> cb.equal(r.get("interviewStage").get("isId"), stageId));
        spec = spec.and((r, q, cb) -> r.get("interviewStage").get("isId").in(operationalStageIds));
        if (status != null)
            spec = spec.and((r, q, cb) -> cb.equal(r.get("ipStatus"), status));
        if (query != null && !query.isBlank())
            spec = spec.and((r, q, cb) -> {
                var account = r.join("application").join("candidate").join("account", JoinType.LEFT);
                var interviewer = r.join("interviewer", JoinType.LEFT);
                var jd = r.join("application").join("jobDescription", JoinType.LEFT);
                String term = "%"
                        + query.toLowerCase(Locale.ROOT).replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
                return cb.or(
                        cb.like(cb.lower(account.get("accName")), term, '!'),
                        cb.like(cb.lower(interviewer.get("accName")), term, '!'),
                        cb.like(cb.lower(jd.get("jdTitle")), term, '!'));
            });
        var result = interviews.findAll(spec, PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "ipScheduledAt")));
        return new PageResult<>(result.stream().map(mapper::interview).toList(), result.getTotalElements(), page, size);
    }

    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER')")
    public WorkflowPreview workflow(UUID appId) {
        Application app = applications.findById(appId).orElseThrow(() -> missing("Hồ sơ ứng tuyển"));
        decisions.requireManagementAccess(app);
        return new WorkflowPreview(app.getAppStatus(),
                interviews.findRounds(appId).stream().filter(i -> !LegacyOutcomeStages.isOutcome(i.getInterviewStage()))
                        .map(mapper::interview).toList(),
                stages.findAllByOrderByIsOrderAscIsIdAsc().stream().filter(s -> !LegacyOutcomeStages.isOutcome(s))
                        .map(mapper::stage).toList());
    }

    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER')")
    public Detail applicationDetail(UUID appId) {
        Application app = applications.findById(appId).orElseThrow(() -> missing("Hồ sơ ứng tuyển"));
        decisions.requireManagementAccess(app);
        var rounds = interviews.findRounds(appId);
        var current = latest(rounds).get(appId);
        return new Detail(mapper.application(app, current), current == null ? null : mapper.interview(current),
                rounds.stream().map(mapper::interview).toList());
    }

    public Detail detail(UUID appId, UUID stageId) {
        Application a = applications.findById(appId).orElseThrow(() -> missing("Hồ sơ ứng tuyển"));
        InterviewProcess current = find(a.getAppId(), stageId);
        CustomUserDetails user = currentUser();
        boolean isInterviewerOnly = user != null && user.getAppRole() == AppRole.INTERVIEWER;
        if (isInterviewerOnly
                && (current.getInterviewer() == null || !current.getInterviewer().getAccId().equals(user.getAccId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Bạn chỉ được xem buổi phỏng vấn được phân công.");
        }
        var rounds = interviews.findRounds(a.getAppId()).stream()
                .filter(r -> !isInterviewerOnly
                        || (r.getInterviewer() != null && r.getInterviewer().getAccId().equals(user.getAccId())))
                .map(mapper::interview)
                .toList();
        return new Detail(mapper.application(a, current), mapper.interview(current), rounds);
    }

    @Transactional
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER')")
    public InterviewView move(UUID appId, MoveStage request) {
        Application a = lockedApplication(appId);
        decisions.requireManagementAccess(a);
        if (a.getAppStatus() == ApplicationStatus.ACCEPTED || a.getAppStatus() == ApplicationStatus.REJECTED) {
            throw conflict("Hồ sơ đã có quyết định cuối cùng.");
        }
        InterviewStage stage = stages.findLockedById(request.stageId()).orElseThrow(() -> missing("Vòng phỏng vấn"));
        if (LegacyOutcomeStages.isOutcome(stage))
            throw conflict("Đây là kết quả tuyển dụng, không phải vòng phỏng vấn.");
        if (stage.getIsOrder() == null)
            throw conflict("Vòng phỏng vấn chưa có thứ tự.");
        var rounds = interviews.findRounds(a.getAppId()).stream()
                .filter(i -> !LegacyOutcomeStages.isOutcome(i.getInterviewStage())).toList();
        if (rounds.stream().anyMatch(i -> i.getInterviewStage().getIsOrder() == null)) {
            throw conflict("Quy trình chứa vòng chưa có thứ tự.");
        }
        if (rounds.stream().anyMatch(i -> i.getInterviewStage().getIsOrder() > stage.getIsOrder())) {
            throw conflict("Không thể lùi vòng phỏng vấn về trước các vòng đã diễn ra.");
        }
        if (rounds.stream().anyMatch(i -> !i.getInterviewStage().getIsId().equals(stage.getIsId())
                && i.getInterviewStage().getIsOrder().equals(stage.getIsOrder()))) {
            throw conflict("Hai vòng phỏng vấn đang trùng thứ tự.");
        }
        var existing = rounds.stream().filter(i -> i.getInterviewStage().getIsId().equals(stage.getIsId())).findFirst();
        if (existing.isPresent())
            return mapper.interview(existing.get());

        InterviewMethod defaultMethod = methods.findAll().stream().findFirst()
                .orElseThrow(() -> missing("Hình thức phỏng vấn"));

        InterviewProcess ip = new InterviewProcess();
        ip.setIpId(new InterviewProcessId(a.getAppId(), stage.getIsId()));
        ip.setApplication(a);
        ip.setInterviewStage(stage);
        ip.setInterviewMethod(defaultMethod);
        ip.setIpStatus(InterviewProcessStatus.UNSCHEDULED);
        return mapper.interview(interviews.saveAndFlush(ip));
    }

    @Transactional
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER')")
    public InterviewView createSchedule(UUID appId, CreateSchedule request) {
        move(appId, new MoveStage(request.stageId()));
        return reschedule(appId, request.stageId(),
                new Schedule(request.scheduledAt(), request.interviewerId(), request.methodId()));
    }

    @Transactional
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER')")
    public InterviewView reschedule(UUID appId, UUID stageId, Schedule request) {
        Application a = lockedApplication(appId);
        decisions.requireManagementAccess(a);
        if (a.getAppStatus() == ApplicationStatus.ACCEPTED || a.getAppStatus() == ApplicationStatus.REJECTED) {
            throw conflict("Hồ sơ đã có quyết định cuối cùng.");
        }
        InterviewProcess ip = find(a.getAppId(), stageId);
        if (LegacyOutcomeStages.isOutcome(ip.getInterviewStage()))
            throw conflict("Bản ghi kết quả cũ chỉ dùng để xem lịch sử.");
        CustomUserDetails principal = currentUser();
        if (principal != null && principal.getAppRole() == AppRole.INTERVIEWER) {
            if (ip.getInterviewer() == null || !ip.getInterviewer().getAccId().equals(principal.getAccId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Bạn chỉ được chỉnh lịch buổi phỏng vấn được phân công.");
            }
            if (!request.interviewerId().equals(principal.getAccId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Người phỏng vấn không thể chuyển giao buổi phỏng vấn cho người khác.");
            }
        }
        if (ip.getIpStatus() == InterviewProcessStatus.COMPLETED
                || ip.getIpStatus() == InterviewProcessStatus.REJECTED) {
            throw conflict("Buổi phỏng vấn đã có kết quả.");
        }
        if (!request.scheduledAt().isAfter(LocalDateTime.now(clock))) {
            throw bad("Lịch hẹn phải ở tương lai.");
        }
        // Serialize schedules across this candidate's applications before checking
        // either participant.
        candidates.findLockedById(a.getCandidate().getCandId()).orElseThrow(() -> missing("Ứng viên"));
        Account interviewer = accounts.findLockedById(request.interviewerId())
                .orElseThrow(() -> missing("Người phỏng vấn"));
        if (candidates.existsByAccount_AccId(interviewer.getAccId())) {
            throw bad("Tài khoản ứng viên không thể làm người phỏng vấn.");
        }
        if (!eligibleInterviewer(interviewer, a.getJobDescription(), ip.getInterviewStage())) {
            throw bad(isTechnicalStage(ip.getInterviewStage())
                    ? "Vòng phỏng vấn kỹ thuật chỉ được phân công người phỏng vấn thuộc phòng ban của vị trí tuyển dụng."
                    : "Vòng này chỉ được phân công HR hoặc Trưởng phòng nhân sự.");
        }
        var method = methods.findById(request.methodId()).orElseThrow(() -> missing("Hình thức phỏng vấn"));
        boolean scheduleChanged = ip.getIpStatus() != InterviewProcessStatus.SCHEDULED
                || !Objects.equals(ip.getIpScheduledAt(), request.scheduledAt())
                || ip.getInterviewer() == null || !ip.getInterviewer().getAccId().equals(interviewer.getAccId())
                || ip.getInterviewMethod() == null || !ip.getInterviewMethod().getImId().equals(method.getImId());
        boolean overlaps = interviews
                .findConflicting(interviewer.getAccId(), request.scheduledAt().minusMinutes(duration),
                        request.scheduledAt().plusMinutes(duration))
                .stream().anyMatch(i -> !i.getIpId().equals(ip.getIpId()));
        if (overlaps)
            throw conflict("Người phỏng vấn đã có lịch trong khoảng thời gian này.");
        boolean candidateOverlaps = interviews.findCandidateConflicting(a.getCandidate().getCandId(),
                request.scheduledAt().minusMinutes(duration), request.scheduledAt().plusMinutes(duration))
                .stream().anyMatch(i -> !i.getIpId().equals(ip.getIpId()));
        if (candidateOverlaps)
            throw conflict(
                    "Ứng viên đã có lịch phỏng vấn trong khoảng thời gian này, có thể thuộc một tin tuyển dụng khác.");
        ip.setIpScheduledAt(request.scheduledAt());
        ip.setInterviewer(interviewer);
        ip.setInterviewMethod(method);
        ip.setIpStatus(InterviewProcessStatus.SCHEDULED);
        InterviewProcess saved = interviews.saveAndFlush(ip);
        if (scheduleChanged) {
            Account candidateAccount = a.getCandidate().getAccount();
            eventPublisher.publishEvent(new InterviewScheduledEvent(
                    candidateAccount.getAccEmail(),
                    candidateAccount.getAccName(),
                    a.getJobDescription().getJdTitle(),
                    ip.getInterviewStage().getIsName(),
                    ip.getIpScheduledAt(),
                    interviewer.getAccName(),
                    method.getImName()));
        }
        return mapper.interview(saved);
    }

    @Transactional
    public InterviewView feedback(UUID appId, UUID stageId, Feedback request) {
        Application a = lockedApplication(appId);
        if (a.getAppStatus() != ApplicationStatus.SUBMITTED)
            throw conflict("Hồ sơ đã chốt. Không thể sửa đánh giá.");
        if (request.status() != InterviewProcessStatus.COMPLETED
                && request.status() != InterviewProcessStatus.REJECTED) {
            throw bad("Kết quả phải là COMPLETED hoặc REJECTED.");
        }
        InterviewProcess ip = find(a.getAppId(), stageId);
        if (LegacyOutcomeStages.isOutcome(ip.getInterviewStage()))
            throw conflict("Bản ghi kết quả cũ chỉ dùng để xem lịch sử.");
        if (ip.getIpScheduledAt() == null)
            throw conflict("Cần lên lịch trước khi ghi nhận kết quả.");
        CustomUserDetails principal = currentUser();
        if (principal != null && principal.getAppRole() != AppRole.HR_MANAGER
                && (ip.getInterviewer() == null || !ip.getInterviewer().getAccId().equals(principal.getAccId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Bạn chỉ được đánh giá buổi phỏng vấn được phân công.");
        }
        if (ip.getIpScheduledAt().isAfter(LocalDateTime.now(clock)))
            throw conflict("Chưa đến giờ phỏng vấn. Chỉ được ghi nhận kết quả từ giờ hẹn trở đi.");
        ip.setIpStatus(request.status());
        ip.setIpFeedback(request.feedback().trim());
        InterviewProcess saved = interviews.saveAndFlush(ip);

        if (request.status() == InterviewProcessStatus.COMPLETED && a.getAppStatus() == ApplicationStatus.SUBMITTED) {
            advanceToNextStage(a, ip.getInterviewStage());
        }

        return mapper.interview(saved);
    }

    @Transactional
    public ApplicationView decide(UUID appId, Decision request) {
        Application a = decisions.decide(appId, request.status(), Boolean.TRUE.equals(request.offerAccepted()));
        return mapper.application(a, latest(interviews.findRounds(a.getAppId())).get(a.getAppId()));
    }

    public Dashboard dashboard(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(clock);
        if (from == null)
            from = today.minusDays(6);
        if (to == null)
            to = today;
        if (to.isBefore(from) || java.time.temporal.ChronoUnit.DAYS.between(from, to) > 365) {
            throw bad("Khoảng thống kê phải từ 1 đến 366 ngày.");
        }
        List<InterviewProcess> all = interviews.findAll().stream()
                .filter(i -> !LegacyOutcomeStages.isOutcome(i.getInterviewStage())).toList();
        Map<UUID, InterviewProcess> latest = latest(all);
        List<StageCount> stageCounts = new ArrayList<>(stages.findAllByOrderByIsOrderAscIsIdAsc().stream()
                .filter(s -> !LegacyOutcomeStages.isOutcome(s)).map(s -> new StageCount(
                        s.getIsId(),
                        s.getIsName(),
                        latest.values().stream()
                                .filter(i -> i.getApplication().getAppStatus() == ApplicationStatus.SUBMITTED
                                        && i.getIpId().getIsId().equals(s.getIsId()))
                                .count()))
                .toList());
        stageCounts.add(new StageCount(null, "Đã tuyển", applications.countByAppStatus(ApplicationStatus.ACCEPTED)));
        stageCounts.add(new StageCount(null, "Từ chối", applications.countByAppStatus(ApplicationStatus.REJECTED)));
        var fromDate = from;
        var toDate = to;
        List<DailyCount> days = fromDate.datesUntil(toDate.plusDays(1)).map(d -> new DailyCount(
                d,
                all.stream().filter(i -> i.getIpScheduledAt() != null && i.getIpScheduledAt().toLocalDate().equals(d))
                        .count()))
                .toList();
        return new Dashboard(
                jobs.countByJdStatus(JobStatus.PUBLISHED),
                applications.count(),
                candidates.count(),
                applications.countByAppStatus(ApplicationStatus.ACCEPTED),
                all.stream()
                        .filter(i -> i.getApplication().getAppStatus() == ApplicationStatus.SUBMITTED
                                && i.getIpStatus() == InterviewProcessStatus.SCHEDULED && i.getIpScheduledAt() != null
                                && i.getIpScheduledAt().toLocalDate().equals(today))
                        .count(),
                all.stream()
                        .filter(i -> i.getApplication().getAppStatus() == ApplicationStatus.SUBMITTED
                                && i.getIpStatus() == InterviewProcessStatus.SCHEDULED && i.getIpScheduledAt() != null
                                && !i.getIpScheduledAt().isBefore(LocalDateTime.now(clock)))
                        .count(),
                stageCounts,
                applications.countByAppStatus(ApplicationStatus.SUBMITTED) - latest.values().stream()
                        .filter(i -> i.getApplication().getAppStatus() == ApplicationStatus.SUBMITTED).count(),
                days);
    }

    private void advanceToNextStage(Application a, InterviewStage currentStage) {
        Integer currentOrder = currentStage.getIsOrder();
        if (currentOrder == null) {
            return;
        }
        Optional<InterviewStage> nextStageOpt = stages
                .findFirstByIsOrderGreaterThanOrderByIsOrderAscIsIdAsc(currentOrder);
        if (nextStageOpt.isEmpty()) {
            return;
        }
        InterviewStage nextStage = nextStageOpt.get();
        var existingRounds = interviews.findRounds(a.getAppId());
        boolean alreadyExists = existingRounds.stream()
                .anyMatch(r -> r.getInterviewStage().getIsId().equals(nextStage.getIsId()));
        if (alreadyExists) {
            return;
        }

        InterviewMethod defaultMethod = methods.findAll().stream().findFirst()
                .orElseThrow(() -> missing("Hình thức phỏng vấn"));

        InterviewProcess nextIp = new InterviewProcess();
        nextIp.setIpId(new InterviewProcessId(a.getAppId(), nextStage.getIsId()));
        nextIp.setApplication(a);
        nextIp.setInterviewStage(nextStage);
        nextIp.setInterviewMethod(defaultMethod);
        nextIp.setIpStatus(InterviewProcessStatus.UNSCHEDULED);
        interviews.saveAndFlush(nextIp);
    }

    private CustomUserDetails currentUser() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof CustomUserDetails principal) {
            return principal;
        }
        return null;
    }

    private Map<UUID, InterviewProcess> latest(List<InterviewProcess> rows) {
        Map<UUID, InterviewProcess> result = new HashMap<>();
        Comparator<InterviewProcess> order = Comparator.comparing(
                i -> i.getInterviewStage().getIsOrder(),
                Comparator.nullsFirst(Comparator.naturalOrder()));
        order = order.thenComparing(i -> i.getIpId().getIsId());
        final var comparison = order;
        for (var i : rows) {
            if (LegacyOutcomeStages.isOutcome(i.getInterviewStage()))
                continue;
            result.merge(i.getApplication().getAppId(), i,
                    (prev, curr) -> comparison.compare(prev, curr) >= 0 ? prev : curr);
        }
        return result;
    }

    private Application lockedApplication(UUID appId) {
        return applications.findLockedById(appId).orElseThrow(() -> missing("Hồ sơ ứng tuyển"));
    }

    private InterviewProcess find(UUID appId, UUID s) {
        return interviews.findById(new InterviewProcessId(appId, s)).orElseThrow(() -> missing("Buổi phỏng vấn"));
    }

    private ResponseStatusException missing(String name) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, name + " không tồn tại.");
    }

    private ResponseStatusException bad(String text) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, text);
    }

    private ResponseStatusException conflict(String text) {
        return new ResponseStatusException(HttpStatus.CONFLICT, text);
    }
}
