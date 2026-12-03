package com.hrmanagement.backend.service;

import java.util.Locale;
import java.nio.charset.StandardCharsets;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.hrmanagement.backend.entity.Account;
import com.hrmanagement.backend.notification.service.EmailService;
import com.hrmanagement.backend.repository.AccountRepository;
import com.hrmanagement.backend.security.JwtTokenProvider;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class PasswordResetService {

    private final AccountRepository accounts;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokens;
    private final EmailService emailService;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    public void requestReset(String email) {
        accounts.findByAccEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT)).stream().findFirst().ifPresent(account -> {
            String token = tokens.generatePasswordResetToken(account.getAccEmail(), account.getAccPassword());
            String baseUrl = frontendUrl.replaceAll("/+$", "");
            emailService.sendPasswordResetEmail(account.getAccEmail(), baseUrl + "/reset-password?token=" + token);
        });
    }

    @Transactional
    public void resetPassword(String token, String newPassword) {
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Password exceeds BCrypt's maximum input length");
        }
        String email = tokens.getEmailFromPasswordResetToken(token);
        Account account = accounts.findByAccEmailIgnoreCase(email).stream().findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Invalid password reset token"));
        tokens.validatePasswordResetToken(token, account.getAccPassword());
        account.setAccPassword(passwordEncoder.encode(newPassword));
        accounts.save(account);
    }
}
