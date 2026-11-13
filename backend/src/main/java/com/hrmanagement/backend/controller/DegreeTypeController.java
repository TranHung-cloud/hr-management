package com.hrmanagement.backend.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.GetMapping;

import com.hrmanagement.backend.dto.DegreeTypeViewDTO;
import com.hrmanagement.backend.service.DegreeTypeService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/degree-types")
@RequiredArgsConstructor
public class DegreeTypeController {
    private final DegreeTypeService degreeTypeService;

    @GetMapping
    public ResponseEntity<List<DegreeTypeViewDTO>> getDegreeTypes() {
        return ResponseEntity.ok(degreeTypeService.getAllDegreeTypes());
    }
}
