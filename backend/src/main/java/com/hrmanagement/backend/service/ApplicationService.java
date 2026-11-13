package com.hrmanagement.backend.service;

import com.hrmanagement.backend.notification.event.ApplicationAcceptedEvent;
import com.hrmanagement.backend.notification.event.ApplicationRejectedEvent;
import com.hrmanagement.backend.repository.ApplicationRepository;
import java.util.List;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import com.hrmanagement.backend.entity.Account;
import com.hrmanagement.backend.entity.Application;
import com.hrmanagement.backend.entity.JobDescription;
import com.hrmanagement.backend.entity.enums.ApplicationStatus;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ApplicationService {

        private final ApplicationRepository applicationRepository;
        private final AccountService accountService;
        private final ApplicationEventPublisher eventPublisher;

        @Transactional
        public void acceptApplications(List<UUID> appIds) {
                if (appIds == null || appIds.isEmpty())
                        return;
                Account currentAccount = accountService.getCurrentAccount();
                for (UUID appId : appIds) {
                        Application application = applicationRepository.findById(appId)
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Không tìm thấy đơn ứng tuyển với id: " + appId));
                        if (application.getAppStatus() != ApplicationStatus.SUBMITTED) {
                                throw new IllegalStateException(
                                                "Đơn ứng tuyển này đã được xử lý và không thể chấp nhận nữa.");
                        }
                        JobDescription jd = application.getJobDescription();
                        if (jd == null || jd.getRecruiter() == null) {
                                throw new IllegalStateException(
                                                "Đơn ứng tuyển chưa được liên kết với tin tuyển dụng hoặc người phụ trách");
                        }

                        if (!jd.getRecruiter().getAccId().equals(currentAccount.getAccId())) {
                                throw new AccessDeniedException(
                                                "Bạn không có quyền duyệt đơn ứng tuyển này vì không phải là người được phân công tuyển dụng cho vị trí: "
                                                                + jd.getJdTitle());
                        }

                        application.setAppStatus(ApplicationStatus.ACCEPTED);
                        applicationRepository.save(application);
                        eventPublisher.publishEvent(new ApplicationAcceptedEvent(
                                        application.getCandidate().getAccount().getAccEmail(),
                                        application.getCandidate().getAccount().getAccName(),
                                        application.getJobDescription().getJdTitle()));
                }
        }

        @Transactional
        public void rejectApplications(List<UUID> appIds) {
                if (appIds == null || appIds.isEmpty())
                        return;
                Account currentAccount = accountService.getCurrentAccount();
                for (UUID appId : appIds) {
                        Application application = applicationRepository.findById(appId)
                                        .orElseThrow(() -> new IllegalArgumentException(
                                                        "Không tìm thấy đơn ứng tuyển với id: " + appId));
                        if (application.getAppStatus() != ApplicationStatus.SUBMITTED) {
                                throw new IllegalStateException(
                                                "Đơn ứng tuyển này đã được xử lý và không thể từ chối nữa.");
                        }
                        JobDescription jd = application.getJobDescription();
                        if (jd == null || jd.getRecruiter() == null) {
                                throw new IllegalStateException(
                                                "Đơn ứng tuyển chưa được liên kết với tin tuyển dụng hoặc người phụ trách");
                        }

                        if (!jd.getRecruiter().getAccId().equals(currentAccount.getAccId())) {
                                throw new AccessDeniedException(
                                                "Bạn không có quyền từ chối đơn ứng tuyển này vì không phải là người được phân công tuyển dụng cho vị trí: "
                                                                + jd.getJdTitle());
                        }

                        application.setAppStatus(ApplicationStatus.REJECTED);
                        applicationRepository.save(application);
                        eventPublisher.publishEvent(new ApplicationRejectedEvent(
                                        application.getCandidate().getAccount().getAccEmail(),
                                        application.getCandidate().getAccount().getAccName(),
                                        application.getJobDescription().getJdTitle()));
                }
        }
}
