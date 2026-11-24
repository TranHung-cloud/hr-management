package com.hrmanagement.backend.service;

import com.hrmanagement.backend.entity.Application;
import com.hrmanagement.backend.entity.enums.ApplicationStatus;
import com.hrmanagement.backend.notification.event.ApplicationAcceptedEvent;
import com.hrmanagement.backend.notification.event.ApplicationRejectedEvent;
import com.hrmanagement.backend.repository.ApplicationRepository;
import com.hrmanagement.backend.security.AppRole;
import com.hrmanagement.backend.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;

import java.time.Clock;
import java.time.LocalDateTime;
import org.springframework.beans.factory.annotation.Value;
import com.hrmanagement.backend.repository.InterviewProcessRepository;
import com.hrmanagement.backend.repository.AccountRepository;
import com.hrmanagement.backend.repository.CandidateRepository;
import com.hrmanagement.backend.entity.enums.InterviewProcessStatus;

@Service @RequiredArgsConstructor
public class ApplicationDecisionService {
    private final ApplicationRepository applications;
    private final ApplicationEventPublisher events;
    private final InterviewProcessRepository interviews;
    private final AccountRepository accounts;
    private final CandidateRepository candidates;
    private final Clock clock;
    @Value("${app.interview-duration-minutes:60}")
    private long interviewDuration;

    @Transactional
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER')")
    public Application decide(UUID id, ApplicationStatus status, boolean offerAccepted) {
        if (status != ApplicationStatus.ACCEPTED && status != ApplicationStatus.REJECTED)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ chọn Đã tuyển hoặc Từ chối. Dùng thao tác mở lại cho hồ sơ đã chốt.");
        if (status == ApplicationStatus.ACCEPTED && !offerAccepted)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần xác nhận ứng viên đã chấp nhận đề nghị tuyển dụng.");
        Application app = locked(id);
        requireManagementAccess(app);
        if (app.getAppStatus() == status) return app; // Retried requests must not send the same email twice.
        if (app.getAppStatus() != ApplicationStatus.SUBMITTED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Hồ sơ đã chốt. Trưởng phòng nhân sự cần mở lại trước khi thay đổi.");
        if (status == ApplicationStatus.ACCEPTED && (app.getAppProposalSal() == null || app.getAppProposalSal() <= 0))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cần lưu mức lương đề xuất đã thống nhất trước khi chốt tuyển.");
        app.setAppStatus(status);
        applications.saveAndFlush(app);
        var account = app.getCandidate().getAccount();
        if (status == ApplicationStatus.ACCEPTED)
            events.publishEvent(new ApplicationAcceptedEvent(account.getAccEmail(), account.getAccName(), app.getJobDescription().getJdTitle()));
        else
            events.publishEvent(new ApplicationRejectedEvent(account.getAccEmail(), account.getAccName(), app.getJobDescription().getJdTitle()));
        return app;
    }

    @Transactional
    @PreAuthorize("hasRole('HR_MANAGER')")
    public Application reopen(UUID id) {
        Application app = locked(id);
        if (app.getAppStatus() == ApplicationStatus.SUBMITTED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Hồ sơ đang được xét tuyển.");
        requireSchedulesAvailable(app);
        app.setAppStatus(ApplicationStatus.SUBMITTED);
        return applications.saveAndFlush(app);
    }

    private void requireSchedulesAvailable(Application app) {
        var now = LocalDateTime.now(clock);
        candidates.findLockedById(app.getCandidate().getCandId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ứng viên không tồn tại."));
        var pendingSchedules = interviews.findRounds(app.getAppId()).stream()
                .filter(i -> i.getIpStatus() == InterviewProcessStatus.SCHEDULED
                        && i.getIpScheduledAt() != null && i.getIpScheduledAt().isAfter(now.minusMinutes(interviewDuration))
                        && !LegacyOutcomeStages.isOutcome(i.getInterviewStage())).toList();
        // Keep candidate-before-interviewer lock order consistent with rescheduling.
        pendingSchedules.stream().filter(i -> i.getInterviewer() != null)
                .map(i -> i.getInterviewer().getAccId()).distinct().sorted().forEach(id ->
                accounts.findLockedById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Người phỏng vấn không tồn tại.")));
        for (var round : pendingSchedules) {
            var after = round.getIpScheduledAt().minusMinutes(interviewDuration);
            var before = round.getIpScheduledAt().plusMinutes(interviewDuration);
            if (round.getInterviewer() != null && interviews.findConflicting(round.getInterviewer().getAccId(), after, before)
                    .stream().anyMatch(i -> !i.getIpId().equals(round.getIpId())))
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Chưa thể mở lại: lịch cũ của hồ sơ trùng với lịch đang hoạt động của người phỏng vấn. Cần điều chỉnh lịch đang trùng trước.");
            boolean candidateOverlaps = interviews.findCandidateConflicting(app.getCandidate().getCandId(), after, before)
                    .stream().anyMatch(i -> !i.getIpId().equals(round.getIpId()));
            // Closed applications are excluded from the query; check their own retained rounds too.
            boolean ownRoundsOverlap = pendingSchedules.stream().anyMatch(i -> !i.getIpId().equals(round.getIpId())
                    && i.getIpScheduledAt().isAfter(after) && i.getIpScheduledAt().isBefore(before));
            if (candidateOverlaps || ownRoundsOverlap)
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Chưa thể mở lại: lịch cũ trùng với một lịch phỏng vấn khác của ứng viên. Cần xử lý lịch đang trùng trước.");
        }
    }

    public void requireManagementAccess(Application app) {
        var principal = principal();
        if (principal.getAppRole() == AppRole.HR_MANAGER) return;
        if (principal.getAppRole() != AppRole.RECRUITER
                || app.getJobDescription().getRecruiter() == null
                || !app.getJobDescription().getRecruiter().getAccId().equals(principal.getAccId()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chỉ được quản lý hồ sơ của tin tuyển dụng được phân công.");
    }

    private CustomUserDetails principal() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof CustomUserDetails principal))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản không hợp lệ.");
        return principal;
    }

    private Application locked(UUID id) {
        return applications.findLockedById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hồ sơ ứng tuyển không tồn tại."));
    }
}
