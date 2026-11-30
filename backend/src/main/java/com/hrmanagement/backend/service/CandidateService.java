package com.hrmanagement.backend.service;

import com.hrmanagement.backend.repository.ApplicationRepository;
import com.hrmanagement.backend.repository.CandidateRepository;
import com.hrmanagement.backend.repository.InterviewProcessRepository;
import com.hrmanagement.backend.security.AppRole;
import com.hrmanagement.backend.security.CustomUserDetails;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.hrmanagement.backend.dto.CandidateDetailViewDTO;
import com.hrmanagement.backend.dto.CandidateViewDTO;
import com.hrmanagement.backend.dto.JobApplyViewDTO;
import com.hrmanagement.backend.entity.Application;
import com.hrmanagement.backend.entity.Candidate;

import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class CandidateService {

    private final CandidateRepository candidateRepository;
    private final ApplicationRepository applicationRepository;
    private final InterviewProcessRepository interviews;
    private final CandidateCvStorage cvStorage;

    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER', 'INTERVIEWER')")
    public Resource downloadCv(UUID candidateId) {
        Candidate candidate = candidateRepository.findById(candidateId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy ứng viên."));
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof CustomUserDetails user))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Không có quyền xem CV.");
        if (user.getAppRole() == AppRole.INTERVIEWER
                && !interviews.existsByApplication_Candidate_CandIdAndInterviewer_AccId(candidateId, user.getAccId()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn chỉ được xem CV của ứng viên được phân công phỏng vấn.");
        return cvStorage.resource(candidate.getAccount().getAccId(), candidate.getCandCvPath());
    }

    @Transactional(readOnly = true)
    public Page<CandidateViewDTO> getCandidatePage(
            UUID dtId,
            String keyword, // candidate name, email, or applied job title
            Pageable pageable) {
        // Xử lý pageable mặc định size 10 và sort theo candName
        if (pageable == null || pageable.isUnpaged()) {
            pageable = PageRequest.of(0, 10, Sort.by("account.accName").descending());
        } else if (pageable.getSort().isUnsorted()) {
            pageable = PageRequest.of(
                    pageable.getPageNumber(),
                    pageable.getPageSize() > 0 ? pageable.getPageSize() : 10,
                    Sort.by("account.accName").descending());
        }

        Specification<Candidate> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (dtId != null) {
                predicates.add(cb.equal(root.get("dt").get("dtId"), dtId));
            }

            if (keyword != null && !keyword.trim().isEmpty()) {
                String searchPattern = "%" + keyword.trim().toLowerCase() + "%";
                Predicate nameMatch = cb.like(
                        cb.lower(root.get("account").get("accName")),
                        searchPattern);
                Predicate emailMatch = cb.like(
                        cb.lower(root.get("account").get("accEmail")),
                        searchPattern);
                Subquery<UUID> applicationsForJob = query.subquery(UUID.class);
                var application = applicationsForJob.from(Application.class);
                applicationsForJob.select(application.get("candidate").get("candId"))
                        .where(cb.like(cb.lower(application.get("jobDescription").get("jdTitle")), searchPattern));

                predicates.add(cb.or(nameMatch, emailMatch, root.get("candId").in(applicationsForJob)));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return candidateRepository.findAll(spec, pageable).map(candidate -> {
            Integer appCount = applicationRepository
                    .countByCandidate_CandId(candidate.getCandId());
            return new CandidateViewDTO(
                    candidate.getCandId(),
                    candidate.getAccount().getAccName(),
                    candidate.getAccount().getAccEmail(),
                    candidate.getAccount().getAccDob(),
                    candidate.getCandMajor(),
                    candidate.getDt() != null ? candidate.getDt().getDtName() : null,
                    appCount);
        });
    }

    @Transactional
    public CandidateDetailViewDTO getCandidateDetail(UUID candId) {
        Candidate candidate = candidateRepository.findById(candId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Không tìm thấy ứng viên với id: " + candId));

        String degreeType = candidate.getDt() != null
                ? candidate.getDt().getDtName()
                : null;
        List<String> skills = candidate.getSkills() != null
                ? candidate.getSkills().stream().map(skill -> skill.getSkillName())
                        .toList()
                : List.of();

        List<Application> applications = applicationRepository.findByCandidate_CandId(candId);
        List<JobApplyViewDTO> jobApplyList = applications.stream()
                .map(application -> new JobApplyViewDTO(
                        application.getJobDescription().getJdTitle(),
                        application.getAppCreatedAt()))
                .toList();
        return new CandidateDetailViewDTO(
                candidate.getAccount().getAccName(),
                candidate.getAccount().getAccEmail(),
                candidate.getAccount().getAccPhone(),
                candidate.getAccount().getAccIsMale(),
                candidate.getAccount().getAccDob(),
                degreeType,
                skills,
                candidate.getCandCvPath(),
                jobApplyList);
    }

}
