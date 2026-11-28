package com.hrmanagement.backend.service;

import com.hrmanagement.backend.entity.Application;
import com.hrmanagement.backend.entity.enums.ApplicationStatus;
import com.hrmanagement.backend.repository.ApplicationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;

@Service @RequiredArgsConstructor
@Transactional(readOnly = true)
@PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER')")
public class ApplicationSalaryService {
    private final ApplicationRepository applications;
    private final ApplicationDecisionService decisions;

    public record SalaryView(UUID applicationId, Integer expectedSalary, Integer proposedSalary,
                             Integer salaryMin, Integer salaryMax, ApplicationStatus applicationStatus) {}

    public SalaryView get(UUID id) {
        var app = applications.findById(id).orElseThrow(() -> missing());
        decisions.requireManagementAccess(app);
        return view(app);
    }

    @Transactional
    public SalaryView update(UUID id, int proposedSalary) {
        if (proposedSalary <= 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mức lương đề xuất phải lớn hơn 0.");
        var app = applications.findLockedById(id).orElseThrow(() -> missing());
        decisions.requireManagementAccess(app);
        if (app.getAppStatus() != ApplicationStatus.SUBMITTED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Hồ sơ đã chốt. Trưởng phòng nhân sự cần mở lại trước khi sửa lương.");
        app.setAppProposalSal(proposedSalary);
        return view(applications.saveAndFlush(app));
    }

    private SalaryView view(Application app) {
        var job = app.getJobDescription();
        return new SalaryView(app.getAppId(), app.getAppExpctedSal(), app.getAppProposalSal(),
                job.getJdSalMin(), job.getJdSalMax(), app.getAppStatus());
    }

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Hồ sơ ứng tuyển không tồn tại.");
    }
}
