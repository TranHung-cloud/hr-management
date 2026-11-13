package com.hrmanagement.backend.service;

import java.util.List;

import org.springframework.stereotype.Service;

import com.hrmanagement.backend.dto.DegreeTypeViewDTO;
import com.hrmanagement.backend.repository.DegreeTypeRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class DegreeTypeService {
    private final DegreeTypeRepository degreeTypeRepository;

    public List<DegreeTypeViewDTO> getAllDegreeTypes() {
        return degreeTypeRepository.findAll()
                .stream()
                .map(degreeType -> new DegreeTypeViewDTO(
                        degreeType.getDtId(),
                        degreeType.getDtName()))
                .toList();
    }
}
