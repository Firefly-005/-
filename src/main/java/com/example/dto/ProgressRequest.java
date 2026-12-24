package com.example.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ProgressRequest(@NotBlank @Size(max = 200) @Schema(example = "到场检查，定位漏点") String note,
                              @Size(max = 255) String image) {}