package com.hrmanagement.backend.service;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;

import com.hrmanagement.backend.entity.enums.ApplicationStatus;

import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class ApplicationService {

        private final ApplicationDecisionService decisions;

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
