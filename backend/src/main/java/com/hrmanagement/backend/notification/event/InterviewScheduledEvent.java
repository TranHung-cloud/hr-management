package com.hrmanagement.backend.notification.event;

import java.time.LocalDateTime;

public record InterviewScheduledEvent(
        String email,
        String candidateName,
        String jobTitle,
        String stageName,
        LocalDateTime scheduledAt,
        String interviewerName,
        String methodName) {
}
