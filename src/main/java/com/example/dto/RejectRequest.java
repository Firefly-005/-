package com.example.dto;

import io.swagger.v3.oas.annotations.media.Schema;          // Swagger 示例（可选但建议留）
import jakarta.validation.constraints.NotBlank;              // 拒绝 null/空串/纯空白
import jakarta.validation.constraints.Size;                  // 限制长度


public record RejectRequest(
        @NotBlank @Size(max = 200)
        @Schema(example = "配件紧缺，暂无法维修")
        String note,
        @Size(max = 255)                                  // ← 可选，不加 @NotBlank
        String image) {}