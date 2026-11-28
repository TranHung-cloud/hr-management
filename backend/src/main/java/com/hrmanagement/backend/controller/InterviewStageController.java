package com.hrmanagement.backend.controller;

import com.hrmanagement.backend.service.InterviewStageService;
import com.hrmanagement.backend.service.InterviewStageService.StageView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/interview-stages")
@PreAuthorize("hasRole('HR_MANAGER')")
@RequiredArgsConstructor
public class InterviewStageController {
    private final InterviewStageService service;

    public record StageInput(@NotBlank @Size(max = 255) String name, @NotNull @Min(1) Integer order) {}

    @GetMapping
    public List<StageView> list() { return service.list(); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StageView create(@Valid @RequestBody StageInput input) {
        return service.create(input.name(), input.order());
    }

    @PutMapping("/{id}")
    public StageView update(@PathVariable UUID id, @Valid @RequestBody StageInput input) {
        return service.update(id, input.name(), input.order());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) { service.delete(id); }
}
