package com.example.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;

import java.time.LocalDateTime;

@TableName("work_order")
public class WorkOrder {

    @TableId(type = IdType.AUTO)
    public Long id;
    public long studentId;
    public Category category;
    public String room;
    public String description;
    public Status status;
    public Long workerId;
    public LocalDateTime createdAt;
    public LocalDateTime updatedAt;

    public enum Category { ELECTRICAL, PLUMBING, AC, OTHER }
    public enum Status { OPEN, ASSIGNED, IN_PROGRESS, DONE,CANCELLED }

}
