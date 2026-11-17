package com.hrmanagement.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public final class CatalogDTO {
    private CatalogDTO() {}

    public record DepartmentRequest(
            @NotBlank(message = "Tên phòng ban không được để trống")
            @Size(max = 255, message = "Tên phòng ban tối đa 255 ký tự")
            String depName
    ) {}

    public record SkillViewDTO(UUID skillId, String skillName) {}

    public record SkillRequest(
            @NotBlank(message = "Tên kỹ năng không được để trống")
            @Size(max = 255, message = "Tên kỹ năng tối đa 255 ký tự")
            String skillName
    ) {}

    public record CampaignViewDTO(UUID cpId, String cpSource, String cpMedium) {}

    public record CampaignRequest(
            @NotBlank(message = "Nguồn chiến dịch không được để trống")
            @Size(max = 255, message = "Nguồn chiến dịch tối đa 255 ký tự")
            String cpSource,
            @NotBlank(message = "Kênh triển khai không được để trống")
            @Size(max = 255, message = "Kênh triển khai tối đa 255 ký tự")
            String cpMedium
    ) {}
}