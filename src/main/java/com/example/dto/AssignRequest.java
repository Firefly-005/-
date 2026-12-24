package com.example.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

public record AssignRequest(@NotNull @Schema(example = "202") Long workerId) {}