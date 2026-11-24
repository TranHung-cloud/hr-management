package com.hrmanagement.backend.dto;

import java.util.List;
import java.time.LocalDate;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.Getter;
import lombok.Setter;

@Data
@AllArgsConstructor
@Getter
@Setter
public class AccountViewDetailDTO {
    private String accName;
    private String accEmail;
    private Boolean accIsMale;
    private LocalDate accDob;
    private String accPhone;
    // admin
    private OptionViewDTO department;
    // candidate
    private Integer candExpYear;
    private String candCvPath;
    private String candMajor;
    private List<OptionViewDTO> candSkills;
    private OptionViewDTO dt;
}
