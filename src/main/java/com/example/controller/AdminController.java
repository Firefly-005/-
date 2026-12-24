package com.example.controller;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.example.dto.RejectRequest;
import com.example.dto.AssignRequest;
import com.example.security.DemoIdentity;
import com.example.dto.CreateOrderRequest;
import com.example.dto.ProgressRequest;
import com.example.entity.WorkOrder;
import com.example.entity.OrderEvent;
import com.example.service.AdminService;
import com.example.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;




@RestController
@RequestMapping("/api/admin")          // ← 注意前缀！和 OrderController 的 /api/orders 不同
@SecurityRequirement(name = "classroom")
public class AdminController {
    private final AdminService service;
    private final DemoIdentity identity;

    public AdminController(AdminService service, DemoIdentity identity) {
        this.service = service;
        this.identity = identity;
    }

    @GetMapping("/orders")
    @Operation(summary = "管理员查看全部工单")
    IPage<WorkOrder> list(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                          @RequestParam(defaultValue = "1") int pageNum,
                          @RequestParam(defaultValue = "10") int pageSize) {
        return service.listAll(identity.resolve(key), pageNum, pageSize);
    }

    @PostMapping("/orders/{id}/assign")
    @Operation(summary = "管理员强制指派工单")
    WorkOrder assign(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                     @PathVariable long id, @Valid @RequestBody AssignRequest input) {
        return service.assign(identity.resolve(key), id, input);
    }

    @PostMapping("/orders/{id}/close")
    @Operation(summary = "管理员强制关闭工单")
    WorkOrder close(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                    @PathVariable long id) {
        return service.close(identity.resolve(key), id);
    }

    
}
