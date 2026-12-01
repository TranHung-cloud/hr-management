package com.hrmanagement.backend.controller;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.hrmanagement.backend.dto.CandidateDetailViewDTO;
import com.hrmanagement.backend.dto.CandidateViewDTO;
import com.hrmanagement.backend.service.CandidateService;

import lombok.RequiredArgsConstructor;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.core.io.Resource;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.GetMapping;

@RestController
@RequestMapping("/api/admin/candidates")
@RequiredArgsConstructor
public class CandidateController {

    private final CandidateService candidateService;

    @GetMapping()
    public ResponseEntity<Page<CandidateViewDTO>> getCandidatePage(
            @RequestParam(required = false) UUID dtId,
            @RequestParam(required = false) String keyword,
            Pageable pageable) {
        return ResponseEntity.ok(candidateService.getCandidatePage(dtId, keyword, pageable));
    }

    @GetMapping("/{candId}/cv")
    public ResponseEntity<Resource> cv(@PathVariable UUID candId) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"candidate-cv.pdf\"")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .header("X-Content-Type-Options", "nosniff")
                .body(candidateService.downloadCv(candId));
    }

    @GetMapping("/{candId}")
    public ResponseEntity<CandidateDetailViewDTO> getCandidate(
            @PathVariable UUID candId) {
        return ResponseEntity.ok(candidateService.getCandidateDetail(candId));
    }

}
