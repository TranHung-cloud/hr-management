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


@Service @RequiredArgsConstructor
public class ApplicationDecisionService {
    private final ApplicationRepository applications;
    private final ApplicationEventPublisher events;

    @Transactional
    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER')")
    public Application decide(UUID id, ApplicationStatus status, boolean offerAccepted) {
        if (status != ApplicationStatus.ACCEPTED && status != ApplicationStatus.REJECTED)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chỉ chọn Đã tuyển hoặc Từ chối.");
        if (status == ApplicationStatus.ACCEPTED && !offerAccepted)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần xác nhận ứng viên đã chấp nhận đề nghị tuyển dụng.");
        Application app = locked(id);
        requireManagementAccess(app);
        if (app.getAppStatus() == status) return app; // Retried requests must not send the same email twice.
        if (app.getAppStatus() != ApplicationStatus.SUBMITTED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Hồ sơ đã chốt và không thể thay đổi kết quả tuyển dụng.");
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
