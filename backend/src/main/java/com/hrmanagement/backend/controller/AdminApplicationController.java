package com.hrmanagement.backend.controller;

import com.hrmanagement.backend.service.ApplicationService;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import lombok.RequiredArgsConstructor;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@RestController
@RequestMapping("/api/admin/applications")
@RequiredArgsConstructor
public class AdminApplicationController {
    private final ApplicationService applicationService;

    public record AcceptApplications(
            @jakarta.validation.constraints.NotEmpty List<@jakarta.validation.constraints.NotNull UUID> applicationIds,
            @jakarta.validation.constraints.AssertTrue boolean offerAccepted) {
    }

    @PostMapping("/accept")
    public ResponseEntity<Void> acceptApplications(
            @RequestBody @jakarta.validation.Valid AcceptApplications input) {
        applicationService.acceptApplications(input.applicationIds(), input.offerAccepted());
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }

}