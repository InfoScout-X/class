## 开发顺序与验收

V1 已合入，禁止重写。实现支付回调前先补齐数据库幂等约束。若尚无 V2，首批仅处理 schema 模块的这一个前置缺口，独立验收后再推进业务。V2 已合入时按原说明书重新评估其余需求，按实际依赖选取一个能独立验证的业务切片，并带上对应自动测试。

仅新增 V2__*.sql，MySQL 8。edu_idempotency_record 的 user_id 允许 NULL。现有 uk_idem 不会拦截同 scope、同 idempotency_key 的重复匿名回调。要求数据库原子拒绝这种重复，保留 uk_idem，仍允许不同用户（含 0）、不同 scope 或不同键独立使用，NULL 不与任何真实用户冲突。不得删除或改写历史数据，存在重复时迁移应显式失败。真实数据库行为由 MigrationIT 在 CI 验证。

### 8.9 数据表与约束

所有业务表必备三字段：`id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY`、`create_time DATETIME(3) NOT NULL`、`update_time DATETIME(3) NOT NULL`（由应用显式写 UTC 时间，默认值 `CURRENT_TIMESTAMP(3)` 仅作兜底）；需要并发控制的表带 `version INT NOT NULL DEFAULT 1`。布尔字段统一 `is_xxx TINYINT UNSIGNED NOT NULL DEFAULT 0` + `CHECK (is_xxx IN (0,1))`，Java 属性不带 `is` 前缀（如 `is_free_preview` ↔ `freePreview`），由 MyBatis `resultMap` 映射。表统一 `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`。

| 表名 | 作用 | 关键字段 | 唯一约束、索引、检查 |
| --- | --- | --- | --- |
| `edu_user` | 平台用户档案（按 JWT `sub` 懒同步） | `user_no`、`nickname`、`role_code`、`vip_level`、`last_login_time` | `uk_user_no(user_no)`；`role_code IN ('LEARNER','ADMIN')`；`vip_level IN ('NORMAL','PRO')` |
| `edu_course` | 课程主体与价格配置 | `course_no`、`title`、`description`、`category_code`、`cover_url`、`list_price`、`sale_price`、`currency`、`sale_start_time`、`sale_end_time`、`status`、`sort_weight`、`lesson_count`、`total_duration_seconds`、`published_time`、`version` | `uk_course_no`；`idx_status_sort(status, sort_weight, published_time)`；`CHECK(list_price BETWEEN 100 AND 10000000)`；`CHECK(sale_price BETWEEN 100 AND list_price)`；`CHECK((sale_start_time IS NULL AND sale_end_time IS NULL) OR (sale_start_time IS NOT NULL AND sale_end_time IS NOT NULL AND sale_start_time < sale_end_time))`；`CHECK(lesson_count >= 0)`；`status IN ('DRAFT','PUBLISHED','OFFLINE')` |
| `edu_chapter` | 课程章节 | `chapter_no`、`course_id`、`title`、`sort_order` | `uk_chapter_no`；`idx_course_sort(course_id, sort_order)`；`CHECK(sort_order >= 1)` |
| `edu_lesson` | 课时与视频引用 | `lesson_no`、`course_id`、`chapter_id`、`title`、`duration_seconds`、`video_object_key`、`is_free_preview`、`sort_order` | `uk_lesson_no`；`idx_course_chapter_sort(course_id, chapter_id, sort_order)`；`CHECK(duration_seconds BETWEEN 1 AND 86400)`；`CHECK(is_free_preview IN (0,1))`；`video_object_key` 非空 |
| `edu_order` | 订单与价格快照 | `order_no`、`user_id`、`course_id`、`status`、`price_rule`、`list_price`、`sale_price`、`vip_rate_bps`、`base_price`、`discount_amount`、`payable_amount`、`paid_amount`、`currency`、`expire_time`、`paid_time`、`cancelled_time`、`closed_time`、`version` | `uk_order_no`；`idx_user_status(user_id, status)`；`idx_course_status(course_id, status)`；`idx_status_expire(status, expire_time)`；`CHECK(payable_amount BETWEEN 1 AND 10000000)`；`CHECK(discount_amount = base_price - payable_amount)`；`CHECK(vip_rate_bps BETWEEN 5000 AND 10000)`；`CHECK(paid_amount >= 0)`；`status` 在枚举内 |
| `edu_payment` | 支付尝试与渠道流水 | `payment_no`、`order_id`、`channel`、`status`、`amount`、`currency`、`channel_trade_no`、`pay_params`（JSON，可空）、`pay_params_expire_time`、`prepay_time`、`paid_time`、`closed_time`、`fail_reason`、`version` | `uk_payment_no`；`uk_channel_trade(channel, channel_trade_no)`（NULL 不冲突）；`idx_order_status(order_id, status)`；`idx_status_create(status, create_time)`；`CHECK(amount >= 1)`；`channel IN ('MOCK','ALIPAY','WECHAT')`；`status` 在枚举内 |
| `edu_refund` | 退款单与重试状态 | `refund_no`、`order_id`、`payment_id`、`user_id`、`status`、`refund_amount`、`currency`、`reason`、`idempotency_key`、`channel_refund_no`、`retry_count`、`next_retry_time`、`fail_reason`、`completed_time`、`version` | `uk_refund_no`；`uk_order_idem(order_id, idempotency_key)`；`idx_status_retry(status, next_retry_time)`；`idx_order(order_id)`；`CHECK(refund_amount >= 1)`；`status IN ('INIT','PROCESSING','SUCCESS','FAILED')` |
| `edu_enrollment` | 学习授权 | `enrollment_no`、`user_id`、`course_id`、`order_id`、`status`、`enrolled_time`、`revoked_time`、`version` | `uk_enrollment_no`；`uk_user_course(user_id, course_id)`；`idx_course_status(course_id, status)`；`status IN ('ACTIVE','REVOKED')`；`CHECK((status = 'ACTIVE' AND revoked_time IS NULL) OR (status = 'REVOKED' AND revoked_time IS NOT NULL))` |
| `edu_learning_progress` | 单课时学习进度 | `user_id`、`course_id`、`lesson_id`、`position_seconds`、`watched_seconds`、`is_completed`、`last_report_time`、`version` | `uk_user_lesson(user_id, lesson_id)`；`idx_user_course(user_id, course_id)`；`CHECK(position_seconds >= 0 AND watched_seconds >= 0)`；`CHECK(is_completed IN (0,1))` |
| `edu_idempotency_record` | 写接口幂等结果缓存 | `user_id`（系统回调可空）、`scope`、`idempotency_key`、`request_hash`、`status`、`response_status`、`response_body`（JSON）、`expire_time`、`lock_expire_time` | `uk_idem(user_id, scope, idempotency_key)`；`idx_expire(expire_time)`；`status IN ('IN_PROGRESS','COMPLETED')`；`response_body` 上限 64KB，超限只存摘要与业务单号 |
| `edu_outbox_event` | 事务性事件表 | `event_no`、`aggregate_type`、`aggregate_no`、`event_type`、`dedupe_key`、`payload`（JSON）、`status`、`retry_count`、`next_retry_time`、`last_error` | `uk_event_no`；`uk_aggregate_event(aggregate_no, event_type, dedupe_key)`；`idx_dispatch(status, next_retry_time)`；`idx_create_time(create_time)`；`status IN ('NEW','PROCESSING','DONE','FAILED')` |
| `edu_audit_log` | 管理操作与敏感读取审计 | `actor_no`、`action`、`resource_type`、`resource_no`、`detail`（JSON）、`trace_id` | `idx_resource(resource_type, resource_no, create_time)`；`idx_actor(actor_no, create_time)`；只追加不更新业务字段（`update_time` 仅满足通用列约定） |
| `shedlock` | ShedLock 定时任务互斥表（基础设施表） | `name`、`lock_until`、`locked_at`、`locked_by` | `PRIMARY KEY(name)`；仅框架读写，业务代码禁止修改 |

**额外业务约束（应用层 + 测试双重保证）：**
- 同一用户对同一课程最多一条 `edu_enrollment`；重新购买时复用该行，`status` 改回 `ACTIVE`，`revoked_time=NULL`，并在同一事务删除该用户在该课程的旧进度。
- 同一用户对同一课程同一时刻最多一个 `PENDING_PAYMENT` 订单：创建订单事务先对 `edu_user` 行 `SELECT ... FOR UPDATE`，再检查未过期待支付订单；过期订单先懒迁移为 `CLOSED`。
- 同一订单同一时刻最多一个活跃支付单（`INIT/PAYING`）：在订单行锁内检查；`FAILED/CLOSED` 的支付单不会被改回，需要新支付时插入新支付单。
- 同一订单最多一个 `REFUNDING/REFUNDED` 退款流程：由订单行锁与订单状态共同保证；失败退款单为终态，再次申请生成新退款单。

### 8.10 迁移脚本与兼容策略

- 迁移目录 `backend/src/main/resources/db/migration/`，命名 `V{序号}__{小写下划线描述}.sql`；首个脚本 `V1__init_schema.sql` 创建 8.9 全部表、索引、检查约束与 `shedlock` 表。
- **只前进不回滚**：已合入并应用的迁移禁止修改，修复用新版本脚本；不写 `down` 脚本。破坏性变更采用扩展—迁移—收缩：先加新列/新表并双写，再回填与切读，观察一个发布周期后再删旧列。
- 线上 DDL 优先 `ALGORITHM=INSTANT`（MySQL 8 支持时），大表回填分批执行并限速；迁移前备份并评估元数据锁。
- 自动化验证：Testcontainers MySQL 8 在空库执行全部迁移，并断言关键唯一索引/检查约束存在；CI 执行 `flyway validate` 等价校验。黄金测试数据放在 `src/test/resources/fixtures/golden-data.sql`，仅测试/本地加载，不写入生产迁移。

