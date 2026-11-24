package com.hrmanagement.backend.controller;

import com.hrmanagement.backend.service.ApplicationSalaryService;
import com.hrmanagement.backend.service.ApplicationSalaryService.SalaryView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController @RequiredArgsConstructor
@RequestMapping("/api/admin/applications/{appId}/salary")
public class ApplicationSalaryController {
    private final ApplicationSalaryService service;
    public record SalaryInput(@NotNull @Min(1) Integer proposedSalary) {}
    @GetMapping public SalaryView get(@PathVariable UUID appId) { return service.get(appId); }
    @PutMapping public SalaryView update(@PathVariable UUID appId, @Valid @RequestBody SalaryInput input) {
        return service.update(appId, input.proposedSalary());
    }
}
