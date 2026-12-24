package com.example.controller;

import com.example.security.DemoIdentity;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;

@RestController
@SecurityRequirement(name = "classroom")
public class UploadController {

    /** 扩展名白名单（D9） */
    private static final Set<String> ALLOWED = Set.of("jpg", "jpeg", "png", "webp");
    /** 业务级大小上限 2MB（D9） */
    private static final long MAX_SIZE = 2 * 1024 * 1024;

    private final DemoIdentity identity;

    public UploadController(DemoIdentity identity) {
        this.identity = identity;
    }

    @PostMapping("/api/upload")
    @Operation(summary = "上传图片（发单/驳回/完工附图）")
    public Map<String, String> upload(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                                      @RequestParam("file") MultipartFile file) throws IOException {
        identity.resolve(key);                                  // 任意已认证角色；无效/缺失 → 401

        if (file == null || file.isEmpty()) {                    // 校验① 空文件
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请选择要上传的图片");
        }

        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        String ext = original.contains(".")
                ? original.substring(original.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
        if (!ALLOWED.contains(ext)) {                            // 校验② 格式白名单
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "仅支持 jpg/png/webp 格式");
        }

        if (file.getSize() > MAX_SIZE) {                         // 校验③ 大小 ≤2MB
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "图片不能超过 2MB");
        }

        String name = UUID.randomUUID() + "." + ext;             // ★UUID 随机名：防路径穿越、防覆盖
        Path dir = Paths.get("uploads");
        Files.createDirectories(dir);                            // 首次运行自动建目录
        file.transferTo(dir.resolve(name));                      // 落盘到项目根 uploads/

        return Map.of("url", "/uploads/" + name);                // 返回相对 URL
    }
}