package com.hrmanagement.backend.notification.service;

import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import com.hrmanagement.backend.notification.dto.EmailMessageDTO;
import com.hrmanagement.backend.notification.template.EmailTemplate;

import jakarta.mail.internet.MimeMessage;
import java.time.LocalDateTime;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

        private final JavaMailSender mailSender;
        private final EmailTemplate emailTemplate;

        public void sendPasswordResetEmail(String recipientEmail, String resetUrl) {
                EmailMessageDTO message = EmailMessageDTO.builder()
                                .to(recipientEmail)
                                .subject("[RecruitHR] Đặt lại mật khẩu")
                                .body(emailTemplate.buildPasswordResetEmail(resetUrl))
                                .isHtml(true)
                                .build();
                sendEmail(message);
        }

        public void sendEmail(EmailMessageDTO message) {
                try {
                        MimeMessage mimeMessage = mailSender.createMimeMessage();
                        MimeMessageHelper helper = new MimeMessageHelper(
                                        mimeMessage, true, "UTF-8");

                        helper.setTo(message.getTo());
                        helper.setSubject(message.getSubject());
                        helper.setText(message.getBody(), message.isHtml());

                        mailSender.send(mimeMessage);

                        log.info("Email sent successfully to: {}", message.getTo());

                } catch (Exception ex) {
                        log.error("Failed to send email to {}. Error: {}",
                                        message.getTo(), ex.getMessage());
                }
        }

        @Async
        public void sendAdminAccountCredentials(
                        String recipientEmail,
                        String rawPassword,
                        String roleName) {
                String htmlBody = emailTemplate.buildAdminAccountCreatedEmail(
                                recipientEmail, rawPassword, roleName);

                EmailMessageDTO message = EmailMessageDTO.builder()
                                .to(recipientEmail)
                                .subject("[HR Management] Thông tin tài khoản quản trị hệ thống")
                                .body(htmlBody)
                                .isHtml(true)
                                .build();

                sendEmail(message);
        }

        public void sendAdminPasswordResetEmail(
                        String recipientEmail,
                        String rawPassword) {

                String htmlBody = emailTemplate.buildAdminPasswordResetEmail(
                                recipientEmail, rawPassword);

                EmailMessageDTO message = EmailMessageDTO.builder()
                                .to(recipientEmail)
                                .subject("[HR Management] Thông báo cấp lại mật khẩu tài khoản quản trị")
                                .body(htmlBody)
                                .isHtml(true)
                                .build();

                sendEmail(message);
        }

        @Async
        public void sendEmailForAcceptedApplications(
                        String recipientEmail,
                        String candidateName,
                        String jobTitle) {

                String htmlBody = emailTemplate.buildAcceptedApplicationEmail(
                                candidateName, jobTitle);

                EmailMessageDTO message = EmailMessageDTO.builder()
                                .to(recipientEmail)
                                .subject("[HR Management] Chúc mừng! Hồ sơ ứng tuyển của bạn đã được chấp nhận")
                                .body(htmlBody)
                                .isHtml(true)
                                .build();

                sendEmail(message);
        }

        @Async
        public void sendEmailForRejectedApplications(
                        String recipientEmail,
                        String candidateName,
                        String jobTitle) {

                String htmlBody = emailTemplate.buildRejectedApplicationEmail(
                                candidateName, jobTitle);

                EmailMessageDTO message = EmailMessageDTO.builder()
                                .to(recipientEmail)
                                .subject("[HR Management] Thông báo kết quả hồ sơ ứng tuyển")
                                .body(htmlBody)
                                .isHtml(true)
                                .build();

                sendEmail(message);
        }

        public void sendInterviewScheduledEmail(String recipientEmail, String candidateName, String jobTitle,
                        String stageName, LocalDateTime scheduledAt, String interviewerName, String methodName) {
                String htmlBody = emailTemplate.buildInterviewScheduledEmail(candidateName, jobTitle, stageName,
                                scheduledAt, interviewerName, methodName);
                EmailMessageDTO message = EmailMessageDTO.builder()
                                .to(recipientEmail)
                                .subject("[HR Management] Thông báo lịch phỏng vấn")
                                .body(htmlBody)
                                .isHtml(true)
                                .build();
                sendEmail(message);
        }
}
