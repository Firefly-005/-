package com.example.service;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.example.security.DemoIdentity;
import com.example.dto.CreateOrderRequest;
import com.example.entity.WorkOrder;
import com.example.mapper.OrderMapper;
import java.util.List;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static com.example.security.DemoIdentity.Role.*;
import static org.springframework.http.HttpStatus.*;
import com.example.entity.OrderEvent;
import com.example.mapper.OrderEventMapper;
import static com.example.entity.WorkOrder.Status.*;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.example.dto.RejectRequest;
@Service
public class OrderService {
    private final OrderMapper mapper;
    private final OrderEventMapper eventMapper;
    private final DemoIdentity identity;


    public OrderService(OrderMapper mapper,OrderEventMapper eventMapper, DemoIdentity identity) {
        this.mapper = mapper;
        this.eventMapper = eventMapper;
        this.identity = identity;
    }

    @Transactional
    public WorkOrder claim(DemoIdentity.Actor actor, long id) {
        identity.require(actor, WORKER);                 // 学生来抢 → 403
        find(id);                                        // 工单不存在 → 404

        // 条件更新：只有"这张单且仍是 OPEN"才允许改，数据库原子执行
        int rows = mapper.update(null, new UpdateWrapper<WorkOrder>()
                .eq("id", id)                                // 条件1：是这张单
                .eq("status", OPEN)                          // 条件2：现在还是 OPEN
                .set("worker_id", actor.id())                // 改：负责人 = 我
                .set("status", ASSIGNED)                     // 改：状态 → ASSIGNED
                .setSql("updated_at = CURRENT_TIMESTAMP"));  // 改：数据库当前时间
        if (rows != 1) {
            throw new ResponseStatusException(CONFLICT, "工单状态已变化");   // 409
        }

        log(id, actor.id(), "CLAIM", ASSIGNED, "维修员 " + actor.id(),null);     // 记历史
        return find(id);                                 // 查回完整工单
    }
    @Transactional
    public WorkOrder progress(DemoIdentity.Actor actor, long id, WorkOrder.Status to, String note,String image) {
        identity.require(actor, WORKER);                                  // ① 非维修员 → 403
        WorkOrder order = find(id);                                       // ② 工单不存在 → 404
        if (order.workerId == null || order.workerId != actor.id()) {     // ③ 不是当前负责人 → 403
            throw new ResponseStatusException(FORBIDDEN, "只能更新本人负责的工单");
        }

        // ④ 从目标状态反推"合法前置状态"：开工要求原状态是 ASSIGNED，完工要求原状态是 IN_PROGRESS
        WorkOrder.Status from = to == IN_PROGRESS ? ASSIGNED : IN_PROGRESS;

        // ⑤ 条件更新：ID + 负责人 + 原状态 三个条件同时满足才改
        int rows = mapper.update(null, new UpdateWrapper<WorkOrder>()
                .eq("id", id)
                .eq("worker_id", actor.id())
                .eq("status", from)
                .set("status", to)
                .setSql("updated_at = CURRENT_TIMESTAMP"));
        if (rows != 1) {                                                 // ⑥ 前置状态不对 → 409
            throw new ResponseStatusException(CONFLICT, "工单状态已变化");
        }

        log(id, actor.id(), to == IN_PROGRESS ? "START" : "FINISH", to, note,image);   // ⑦ 记历史
        return find(id);
    }

    @Transactional
    public WorkOrder create(DemoIdentity.Actor actor, CreateOrderRequest input) {
        identity.require(actor, STUDENT);
        WorkOrder order = new WorkOrder();
        order.studentId = actor.id();
        order.category = input.category();
        order.room = input.room().strip();
        order.description = input.description().strip();
        mapper.insert(order);
        log(order.id, actor.id(), "CREATE", WorkOrder.Status.OPEN, "提交报修", input.image());
        return find(order.id);
    }

    // 改后：
    public IPage<WorkOrder> mine(DemoIdentity.Actor actor, int pageNum, int pageSize) {
        identity.require(actor, STUDENT);
        if (pageNum < 1) pageNum = 1;
        if (pageSize > 100) pageSize = 100;
        Page<WorkOrder> page = new Page<>(pageNum, pageSize);
        return mapper.selectPage(page, new QueryWrapper<WorkOrder>()
                .eq("student_id", actor.id())
                .orderByDesc("id"));
    }
    // 改后：
    public IPage<WorkOrder> available(DemoIdentity.Actor actor, int pageNum, int pageSize) {
        identity.require(actor, WORKER);
        if (pageNum < 1) pageNum = 1;
        if (pageSize > 100) pageSize = 100;
        Page<WorkOrder> page = new Page<>(pageNum, pageSize);
        return mapper.selectPage(page, new QueryWrapper<WorkOrder>()
                .eq("status", OPEN)
                .orderByAsc("id"));
    }

    // 本人任务：负责人是自己的工单，按 id 降序（最新的排前面）
    // 改后：
    public IPage<WorkOrder> tasks(DemoIdentity.Actor actor, int pageNum, int pageSize) {
        identity.require(actor, WORKER);
        if (pageNum < 1) pageNum = 1;
        if (pageSize > 100) pageSize = 100;
        Page<WorkOrder> page = new Page<>(pageNum, pageSize);
        return mapper.selectPage(page, new QueryWrapper<WorkOrder>()
                .eq("worker_id", actor.id())
                .orderByDesc("id"));
    }

    // 查看工单处理历史：报修学生本人或当前负责人可见，其他人403
    public List<OrderEvent> history(DemoIdentity.Actor actor, long id) {
        WorkOrder order = find(id);                                   // 工单不存在 → 404
        boolean allowed = switch (actor.role()) {
            case STUDENT -> order.studentId == actor.id();            // 学生：必须是报修人本人
            case WORKER -> order.workerId != null && order.workerId == actor.id();  // 维修员：必须是当前负责人
            case ADMIN -> false;                                      // 管理员暂不开通
        };
        if (!allowed) throw new ResponseStatusException(FORBIDDEN, "无权查看该工单的记录");
        return eventMapper.selectList(new QueryWrapper<OrderEvent>()  // 按 order_id 筛选、事件 id 升序
                .eq("order_id", id)
                .orderByAsc("id"));
    }

    @Transactional
    public WorkOrder cancel(DemoIdentity.Actor actor, long id) {
        identity.require(actor, STUDENT);                    // 门1 角色：不是学生 → 403
        WorkOrder order = find(id);                          // 查单：不存在 → 404
        if (order.studentId != actor.id()) {                 // 门2 归属：不是本人的单 → 403
            throw new ResponseStatusException(FORBIDDEN, "只能取消本人提交的工单");
        }
        int rows = mapper.update(null, new UpdateWrapper<WorkOrder>()   // 门3 状态：条件更新
                .eq("id", id)
                .eq("status", OPEN)                          // 只认 OPEN（防并发抢单）
                .set("status", CANCELLED)
                .setSql("updated_at = CURRENT_TIMESTAMP"));
        if (rows != 1) {                                     // 没更新到 = 状态已不是 OPEN
            throw new ResponseStatusException(CONFLICT, "仅待接单的工单可以取消");
        }
        log(id, actor.id(), "CANCEL", CANCELLED, "学生取消报修",null);   // 写历史
        return find(id);                                     // 查回完整工单返回
    }


    @Transactional
    public WorkOrder reject(DemoIdentity.Actor actor, long id, RejectRequest input) {
        identity.require(actor, WORKER);
        WorkOrder order = find(id);

        if (order.workerId == null || order.workerId != actor.id())
            throw new ResponseStatusException(FORBIDDEN, "只能驳回本人负责的工单");

        int rows = mapper.update(null, new UpdateWrapper<WorkOrder>()
                .eq("id", id)
                .eq("worker_id", actor.id())
                .eq("status", ASSIGNED)
                .set("status", OPEN)
                .set("worker_id", null)
                .setSql("updated_at = CURRENT_TIMESTAMP"));

        if (rows != 1) {
            throw new ResponseStatusException(CONFLICT, "仅已接单的工单可以驳回");
        }

        log(id, actor.id(), "REJECT", OPEN, input.note().strip(),input.image());

        return find(id);
    }

    @Transactional
    public boolean autoAssignTimeout(long id, long dutyWorkerId) {
        int rows = mapper.update(null, new UpdateWrapper<WorkOrder>()
                .eq("id", id)
                .eq("status", OPEN)                         // 与人工抢单互斥的命门条件
                .set("worker_id", dutyWorkerId)
                .set("status", ASSIGNED)
                .setSql("updated_at = CURRENT_TIMESTAMP"));
        if (rows != 1) {
            return false;                                   // 被抢/已取消：跳过，不写事件（幂等）
        }
        log(id, 0, "AUTO_ASSIGN", ASSIGNED, "超时自动派单给值班维修员 " + dutyWorkerId,null);
        return true;
    }



    private WorkOrder find(long id) {
        WorkOrder order = mapper.selectById(id);
        if (order == null) throw new ResponseStatusException(NOT_FOUND, "工单不存在");
        return order;
    }

    private void log(long orderId, long actorId, String action, WorkOrder.Status status, String note,String image) {
        OrderEvent event = new OrderEvent();
        event.orderId = orderId;
        event.actorId = actorId;
        event.action = action;
        event.status = status;
        event.note = note;
        event.imagePath = image;
        eventMapper.insert(event);
    }

}
