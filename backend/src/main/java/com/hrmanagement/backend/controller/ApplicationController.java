// package com.hrmanagement.backend.controller;

// import java.util.UUID;

// import org.springframework.data.domain.Page;
// import org.springframework.data.domain.Pageable;
// import org.springframework.http.ResponseEntity;
// import org.springframework.web.bind.annotation.RequestMapping;
// import org.springframework.web.bind.annotation.RequestParam;
// import org.springframework.web.bind.annotation.RestController;

// import com.hrmanagement.backend.dto.CandidateViewDTO;
// import com.hrmanagement.backend.entity.enums.InterviewProcessStatus;
// import com.hrmanagement.backend.service.ApplicationService;

// import lombok.RequiredArgsConstructor;

// @RestController
// @RequestMapping("/api/applications")
// @RequiredArgsConstructor
// public class ApplicationController {
// private final ApplicationService applicationService;

// public ResponseEntity<Page<CandidateViewDTO>> getApplicationsPage(
// @RequestParam(required = false) InterviewProcessStatus ipStatus,
// @RequestParam(required = false) UUID depId,
// @RequestParam(required = false) String keyword,
// Pageable pageable) {
// return ResponseEntity.ok(applicationService.getApplicationsPage(depId,
// ipStatus, keyword, pageable));
// }
// }
