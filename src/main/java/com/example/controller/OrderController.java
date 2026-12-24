package com.example.controller;


import com.baomidou.mybatisplus.core.metadata.IPage;
import com.example.dto.RejectRequest;
import com.example.security.DemoIdentity;
import com.example.dto.CreateOrderRequest;
import com.example.dto.ProgressRequest;
import com.example.entity.WorkOrder;
import com.example.entity.OrderEvent;
import com.example.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/orders")
@SecurityRequirement(name = "classroom")
public class OrderController {
    private final OrderService service;
    private final DemoIdentity identity;

    public OrderController(OrderService service, DemoIdentity identity) {
        this.service = service;
        this.identity = identity;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "学生提交报修并生成工单")
    WorkOrder create(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                     @Valid @RequestBody CreateOrderRequest input) {
        return service.create(identity.resolve(key), input);
    }

    @GetMapping("/mine")
    @Operation(summary = "学生查看本人报修")
    IPage<WorkOrder> mine(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                          @RequestParam(defaultValue = "1") int pageNum,
                          @RequestParam(defaultValue = "10") int pageSize) {
        return service.mine(identity.resolve(key), pageNum, pageSize);
    }

    @GetMapping("/available")
    @Operation(summary = "维修员查看待接工单")
    IPage<WorkOrder> available(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                               @RequestParam(defaultValue = "1") int pageNum,
                               @RequestParam(defaultValue = "10") int pageSize) {
        return service.available(identity.resolve(key), pageNum, pageSize);
    }

    @GetMapping("/tasks")
    @Operation(summary = "维修员查看本人任务")
    IPage<WorkOrder> tasks(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                           @RequestParam(defaultValue = "1") int pageNum,
                           @RequestParam(defaultValue = "10") int pageSize) {
        return service.tasks(identity.resolve(key), pageNum, pageSize);
    }

    @PostMapping("/{id}/claim")
    @Operation(summary = "维修员抢领工单")
    WorkOrder claim(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                    @PathVariable long id) {
        return service.claim(identity.resolve(key), id);
    }
    @PostMapping("/{id}/start")
    @Operation(summary = "负责人开始维修")
    WorkOrder start(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                    @PathVariable long id, @Valid @RequestBody ProgressRequest input) {
        return service.progress(identity.resolve(key), id, WorkOrder.Status.IN_PROGRESS, input.note(),input.image());
    }

    @PostMapping("/{id}/finish")
    @Operation(summary = "负责人完成维修")
    WorkOrder finish(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                     @PathVariable long id, @Valid @RequestBody ProgressRequest input) {
        return service.progress(identity.resolve(key), id, WorkOrder.Status.DONE, input.note(),input.image());
    }

    @GetMapping("/{id}/history")
    @Operation(summary = "查看工单处理历史")
    List<OrderEvent> history(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                             @PathVariable long id) {
        return service.history(identity.resolve(key), id);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "学生取消报修(仅待接单)")
    WorkOrder cancel(@Parameter(hidden = true)@RequestHeader(name="X-Demo-Key",required = false)String key,

                     @PathVariable long id){
        return service.cancel(identity.resolve(key),id);

    }


    @PostMapping("/{id}/reject")
    @Operation(summary = "维修员驳回工单（退回待接池）")
    WorkOrder reject(@Parameter(hidden = true) @RequestHeader(name = "X-Demo-Key", required = false) String key,
                     @PathVariable long id, @Valid @RequestBody RejectRequest input) {
        return service.reject(identity.resolve(key), id, input);
    }

}