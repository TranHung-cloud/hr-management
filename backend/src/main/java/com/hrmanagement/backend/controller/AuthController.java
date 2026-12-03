package com.hrmanagement.backend.controller;

import com.hrmanagement.backend.dto.CandidateRegisterDTO;
import com.hrmanagement.backend.security.CustomUserDetails;
import com.hrmanagement.backend.security.JwtTokenProvider;
import com.hrmanagement.backend.service.AccountService;
import com.hrmanagement.backend.service.PasswordResetService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final AccountService accounts;
    private final PasswordResetService passwordResetService;

    public record LoginRequest(@NotBlank String email, @NotBlank String password) {
    }

    public record Identity(UUID accountId, String username, String displayName, String roleName, Set<String> roles) {
    }

    public record AuthResponse(String token, Identity user) {
    }

    public record PasswordResetRequest(@NotBlank @Email @Size(max = 255) String email) {}
    public record PasswordResetConfirm(@NotBlank String token, @NotBlank @Size(min = 8, max = 72) String newPassword) {}

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest request) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.email().trim(), request.password()));
            String token = jwtTokenProvider.generateToken(authentication);
            CustomUserDetails principal = (CustomUserDetails) authentication.getPrincipal();
            Identity identity = new Identity(
                    principal.getAccId(),
                    principal.getUsername(),
                    principal.getAccName(),
                    principal.getRoleName(),
                    Set.of(principal.getAppRole().name()));
            return ResponseEntity.ok(new AuthResponse(token, identity));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không chính xác.");
        }
    }

    @GetMapping("/me")
    public ResponseEntity<Identity> me(@AuthenticationPrincipal CustomUserDetails user) {
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa xác thực.");
        }
        return ResponseEntity.ok(new Identity(
                user.getAccId(),
                user.getUsername(),
                user.getAccName(),
                user.getRoleName(),
                Set.of(user.getAppRole().name())));
    }
    @PostMapping("/register") @ResponseStatus(HttpStatus.CREATED)
    public void register(@RequestBody @Valid CandidateRegisterDTO input) { accounts.createCandidateAccount(input); }

    @PostMapping("/password-reset/request")
    public ResponseEntity<Void> requestPasswordReset(@RequestBody @Valid PasswordResetRequest request) {
        passwordResetService.requestReset(request.email());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/password-reset/confirm")
    public ResponseEntity<Void> confirmPasswordReset(@RequestBody @Valid PasswordResetConfirm request) {
        try {
            passwordResetService.resetPassword(request.token(), request.newPassword());
            return ResponseEntity.noContent().build();
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
        }
    }
}
