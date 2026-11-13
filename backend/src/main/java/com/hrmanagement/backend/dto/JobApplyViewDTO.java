package com.hrmanagement.backend.dto;

import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.Getter;
import lombok.Setter;

@Data
@AllArgsConstructor
@Getter
@Setter
public class JobApplyViewDTO {
    private String jobTitle;
    private LocalDateTime applyDate;
}
