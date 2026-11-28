package com.hrmanagement.backend.controller;

import com.hrmanagement.backend.dto.CatalogDTO.*;
import com.hrmanagement.backend.dto.DepartmentViewDTO;
import com.hrmanagement.backend.service.CatalogService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminCatalogController {

    private final CatalogService catalogService;

    // --- PHÒNG BAN ---
    @GetMapping("/departments")
    public ResponseEntity<List<DepartmentViewDTO>> getDepartments() {
        return ResponseEntity.ok(catalogService.getAllDepartments());
    }

    @PostMapping("/departments")
    public ResponseEntity<DepartmentViewDTO> createDepartment(@RequestBody @Valid DepartmentRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalogService.createDepartment(req));
    }

    @PutMapping("/departments/{id}")
    public ResponseEntity<DepartmentViewDTO> updateDepartment(
            @PathVariable UUID id,
            @RequestBody @Valid DepartmentRequest req) {
        return ResponseEntity.ok(catalogService.updateDepartment(id, req));
    }

    @DeleteMapping("/departments/{id}")
    public ResponseEntity<Void> deleteDepartment(@PathVariable UUID id) {
        catalogService.deleteDepartment(id);
        return ResponseEntity.noContent().build();
    }

    // --- KỸ NĂNG ---
    @GetMapping("/skills")
    public ResponseEntity<List<SkillViewDTO>> getSkills() {
        return ResponseEntity.ok(catalogService.getAllSkills());
    }

    @PostMapping("/skills")
    public ResponseEntity<SkillViewDTO> createSkill(@RequestBody @Valid SkillRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalogService.createSkill(req));
    }

    @PutMapping("/skills/{id}")
    public ResponseEntity<SkillViewDTO> updateSkill(
            @PathVariable UUID id,
            @RequestBody @Valid SkillRequest req) {
        return ResponseEntity.ok(catalogService.updateSkill(id, req));
    }

    @DeleteMapping("/skills/{id}")
    public ResponseEntity<Void> deleteSkill(@PathVariable UUID id) {
        catalogService.deleteSkill(id);
        return ResponseEntity.noContent().build();
    }

    // --- CHIẾN DỊCH ---
    @GetMapping("/campaigns")
    public ResponseEntity<List<CampaignViewDTO>> getCampaigns() {
        return ResponseEntity.ok(catalogService.getAllCampaigns());
    }

    @PostMapping("/campaigns")
    public ResponseEntity<CampaignViewDTO> createCampaign(@RequestBody @Valid CampaignRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(catalogService.createCampaign(req));
    }

    @PutMapping("/campaigns/{id}")
    public ResponseEntity<CampaignViewDTO> updateCampaign(
            @PathVariable UUID id,
            @RequestBody @Valid CampaignRequest req) {
        return ResponseEntity.ok(catalogService.updateCampaign(id, req));
    }

    @DeleteMapping("/campaigns/{id}")
    public ResponseEntity<Void> deleteCampaign(@PathVariable UUID id) {
        catalogService.deleteCampaign(id);
        return ResponseEntity.noContent().build();
    }
}