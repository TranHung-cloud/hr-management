package com.hrmanagement.backend.dto;

import java.time.LocalDate;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.Getter;
import lombok.Setter;

@Data
@AllArgsConstructor
@Getter
@Setter
public class CandidateViewDTO {
    private UUID candId;
    private String candName;
    private String candEmail;
    private LocalDate candDob;
    private String candMajor;
    private String dtName;
    private Integer appCount;
}
