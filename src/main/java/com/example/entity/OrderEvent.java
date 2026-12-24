package com.example.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDateTime;

@TableName("order_event")
public class OrderEvent {

    @TableId(type = IdType.AUTO)
    public Long id;              // 事件编号，自增

    @JsonIgnore                  // 工单编号已在 URL 里，可不返回给前端（可选）
    public Long orderId;         // 关联工单

    public long actorId;         // 操作人编号
    public String action;        // 动作：CREATE/CLAIM/START/FINISH（String 即可）
    public WorkOrder.Status status;  // 操作成功后的状态
    public String note;
    @JsonProperty("image")       // 响应键名对齐合同 §5.2（Java 字段名 imagePath ↔ JSON 字段名 image）
    public String imagePath;     // 图片路径，可空
    public LocalDateTime createdAt;  // 数据库生成
}