package com.hrmanagement.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.Getter;
import lombok.Setter;

@Data
@AllArgsConstructor
@Getter
@Setter
public class ChangePassworDTO {
    private String oldPassword;
    private String newPassword;
}
