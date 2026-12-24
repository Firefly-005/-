package com.example.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.example.dto.AssignRequest;
import com.example.entity.OrderEvent;
import com.example.entity.WorkOrder;
import com.example.mapper.OrderEventMapper;
import com.example.mapper.OrderMapper;

import com.example.security.DemoIdentity;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static com.example.entity.WorkOrder.Status.*;
import static com.example.security.DemoIdentity.Role.*;
import static org.springframework.http.HttpStatus.*;

@Service
public class AdminService {
    private final OrderMapper mapper;
    private final OrderEventMapper eventMapper;
    private final DemoIdentity identity;

    public AdminService(OrderMapper mapper, OrderEventMapper eventMapper, DemoIdentity identity) {
        this.mapper = mapper;
        this.eventMapper = eventMapper;
        this.identity = identity;
    }

    // ↓↓↓ 两个私有工具方法：打开 OrderService.java 原样复制 find() 和 log() 过来 ↓↓↓
    //    （它们在那边是 private，跨类调不了；复制一份 = 两个 Service 零耦合）

    // ↓↓↓ 三个业务方法写在下面 ↓↓↓

    public IPage<WorkOrder> listAll(DemoIdentity.Actor actor, int pageNum, int pageSize){
        identity.require(actor, ADMIN);
        if (pageNum < 1) pageNum = 1;
        if (pageSize > 100) pageSize = 100;
        Page<WorkOrder> page = new Page<>(pageNum, pageSize);
        return mapper.selectPage(page, new QueryWrapper<WorkOrder>()
                .orderByDesc("id"));
    }

    @Transactional
    public WorkOrder assign(DemoIdentity.Actor actor,long id,AssignRequest input){
        identity.require(actor,ADMIN);
        find(id);   //404

        if(!identity.validWorker(input.workerId())){
            throw new ResponseStatusException(BAD_REQUEST,"目标维修员不存在");

        }
        int rows=mapper.update(null,new UpdateWrapper<WorkOrder>()
                .eq("id", id)
                .eq("status", OPEN)                              // 只接 OPEN 单
                .set("worker_id", input.workerId())              // ← DTO 取值：workerId() 访问器
                .set("status", ASSIGNED)
                .setSql("updated_at = CURRENT_TIMESTAMP"));
        if(rows!=1){
            throw new ResponseStatusException(CONFLICT,"仅待接单的工单可以指派");

        }
        log(id, actor.id(), "FORCE_ASSIGN", ASSIGNED, "管理员指派给维修员 " + input.workerId());
        return find(id);


    }

    @Transactional
    public WorkOrder close(DemoIdentity.Actor actor, long id) {
        identity.require(actor, ADMIN);
        find(id);                                                // 404
        int rows = mapper.update(null, new UpdateWrapper<WorkOrder>()
                .eq("id", id)
                .in("status", ASSIGNED, IN_PROGRESS)             // ★ 新方法：白名单两个状态
                .set("status", DONE)
                .setSql("updated_at = CURRENT_TIMESTAMP"));
        if (rows != 1) {
            throw new ResponseStatusException(CONFLICT, "仅已接单或维修中的工单可以强制关闭");   // 409（含 D7：OPEN 单走这里）
        }
        log(id, actor.id(), "FORCE_CLOSE", DONE, "管理员强制关闭");
        return find(id);
    }


    private WorkOrder find(long id) {
        WorkOrder order = mapper.selectById(id);
        if (order == null) throw new ResponseStatusException(NOT_FOUND, "工单不存在");
        return order;
    }

    private void log(long orderId, long actorId, String action, WorkOrder.Status status, String note) {
        OrderEvent event = new OrderEvent();
        event.orderId = orderId;
        event.actorId = actorId;
        event.action = action;
        event.status = status;
        event.note = note;
        eventMapper.insert(event);
    }
}
