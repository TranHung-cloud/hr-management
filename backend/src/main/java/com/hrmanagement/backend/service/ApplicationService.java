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
        public void acceptApplications(List<UUID> appIds, boolean offerAccepted) {
                if (appIds == null)
                        return;
                appIds.stream().distinct().sorted()
                                .forEach(id -> decisions.decide(id, ApplicationStatus.ACCEPTED, offerAccepted));
        }

        @Transactional
        public void rejectApplications(List<UUID> appIds) {
                if (appIds == null)
                        return;
                appIds.stream().distinct().sorted()
                                .forEach(id -> decisions.decide(id, ApplicationStatus.REJECTED, false));
        }
}
