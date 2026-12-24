package com.example.job;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.example.entity.WorkOrder;
import com.example.mapper.OrderMapper;
import com.example.service.OrderService;
import java.time.LocalDateTime;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class OrderTimeoutJob {

    private static final Logger log = LoggerFactory.getLogger(OrderTimeoutJob.class);

    private final OrderMapper mapper;
    private final OrderService service;

    public OrderTimeoutJob(OrderMapper mapper, OrderService service) {
        this.mapper = mapper;
        this.service = service;
    }

    /** 超时阈值：下单超过多久没人接 → 自动派单（默认 24 小时 = 86400000 毫秒） */
    @Value("${repair.timeout.threshold-ms:86400000}")
    private long thresholdMs;

    /** 值班维修员：超时单兜底给谁（默认 201） */
    @Value("${repair.duty-worker-id:201}")
    private long dutyWorkerId;

    /** 每 60 秒扫描一次（fixedDelay = 上次跑完再计时） */
    @Scheduled(fixedDelayString = "${repair.timeout.scan-interval-ms:60000}")
    public void autoAssignTimeoutOrders() {
        // 1. 算超时分界线：现在 - 阈值
        LocalDateTime cutoff = LocalDateTime.now().minusNanos(thresholdMs * 1_000_000L);

        // 2. 找候选：状态还是 OPEN 且下单时间早于分界线
        List<WorkOrder> candidates = mapper.selectList(new QueryWrapper<WorkOrder>()
                .eq("status", WorkOrder.Status.OPEN)
                .lt("created_at", cutoff));

        // 3. 逐单处理（每单走 service 方法 = 独立事务，单张失败不影响其他单）
        int success = 0;
        for (WorkOrder order : candidates) {
            if (service.autoAssignTimeout(order.id, dutyWorkerId)) {
                success++;
            }
        }

        // 4. 可观测：每次扫描留一行日志
        log.info("超时扫描：发现 {} 张超时单，成功派单 {} 张", candidates.size(), success);
    }
}