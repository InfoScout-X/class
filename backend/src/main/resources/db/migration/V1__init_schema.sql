-- V1 initial schema: all tables, indexes and checks from spec 8.9 / 8.10.
-- Forward-only migration: no DML, no down script.

CREATE TABLE edu_user (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nickname VARCHAR(64) NOT NULL,
  role_code VARCHAR(32) NOT NULL,
  vip_level VARCHAR(32) NOT NULL,
  last_login_time DATETIME(3) NULL,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_user_no (user_no),
  CONSTRAINT ck_edu_user_role_code CHECK (role_code IN ('LEARNER', 'ADMIN')),
  CONSTRAINT ck_edu_user_vip_level CHECK (vip_level IN ('NORMAL', 'PRO'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_course (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  course_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title VARCHAR(128) NOT NULL,
  description TEXT NULL,
  category_code VARCHAR(32) NOT NULL,
  cover_url VARCHAR(512) NULL,
  list_price BIGINT NOT NULL,
  sale_price BIGINT NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'CNY',
  sale_start_time DATETIME(3) NULL,
  sale_end_time DATETIME(3) NULL,
  status VARCHAR(32) NOT NULL,
  sort_weight INT NOT NULL DEFAULT 0,
  lesson_count INT NOT NULL DEFAULT 0,
  total_duration_seconds INT NOT NULL DEFAULT 0,
  published_time DATETIME(3) NULL,
  version INT NOT NULL DEFAULT 1,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_course_no (course_no),
  KEY idx_status_sort (status, sort_weight, published_time),
  CONSTRAINT ck_edu_course_list_price CHECK (list_price BETWEEN 100 AND 10000000),
  CONSTRAINT ck_edu_course_sale_price CHECK (sale_price BETWEEN 100 AND list_price),
  CONSTRAINT ck_edu_course_sale_window CHECK ((sale_start_time IS NULL AND sale_end_time IS NULL) OR (sale_start_time IS NOT NULL AND sale_end_time IS NOT NULL AND sale_start_time < sale_end_time)),
  CONSTRAINT ck_edu_course_lesson_count CHECK (lesson_count >= 0),
  CONSTRAINT ck_edu_course_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'OFFLINE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_chapter (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  chapter_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  course_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(128) NOT NULL,
  sort_order INT NOT NULL,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_chapter_no (chapter_no),
  KEY idx_course_sort (course_id, sort_order),
  CONSTRAINT ck_edu_chapter_sort_order CHECK (sort_order >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_lesson (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  lesson_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  course_id BIGINT UNSIGNED NOT NULL,
  chapter_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(128) NOT NULL,
  duration_seconds INT NOT NULL,
  video_object_key VARCHAR(512) NOT NULL,
  is_free_preview TINYINT UNSIGNED NOT NULL DEFAULT 0,
  sort_order INT NOT NULL,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_lesson_no (lesson_no),
  KEY idx_course_chapter_sort (course_id, chapter_id, sort_order),
  CONSTRAINT ck_edu_lesson_duration CHECK (duration_seconds BETWEEN 1 AND 86400),
  CONSTRAINT ck_edu_lesson_free_preview CHECK (is_free_preview IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_order (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  course_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(32) NOT NULL,
  price_rule VARCHAR(32) NOT NULL,
  list_price BIGINT NOT NULL,
  sale_price BIGINT NOT NULL,
  vip_rate_bps INT NOT NULL,
  base_price BIGINT NOT NULL,
  discount_amount BIGINT NOT NULL,
  payable_amount BIGINT NOT NULL,
  paid_amount BIGINT NOT NULL DEFAULT 0,
  currency VARCHAR(8) NOT NULL DEFAULT 'CNY',
  expire_time DATETIME(3) NULL,
  paid_time DATETIME(3) NULL,
  cancelled_time DATETIME(3) NULL,
  closed_time DATETIME(3) NULL,
  version INT NOT NULL DEFAULT 1,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_order_no (order_no),
  KEY idx_user_status (user_id, status),
  KEY idx_course_status (course_id, status),
  KEY idx_status_expire (status, expire_time),
  CONSTRAINT ck_edu_order_status CHECK (status IN ('PENDING_PAYMENT', 'PAID', 'CANCELLED', 'CLOSED', 'REFUNDING', 'REFUNDED')),
  CONSTRAINT ck_edu_order_price_rule CHECK (price_rule IN ('LIST', 'SALE')),
  CONSTRAINT ck_edu_order_payable_amount CHECK (payable_amount BETWEEN 1 AND 10000000),
  CONSTRAINT ck_edu_order_discount_amount CHECK (discount_amount = base_price - payable_amount),
  CONSTRAINT ck_edu_order_vip_rate_bps CHECK (vip_rate_bps BETWEEN 5000 AND 10000),
  CONSTRAINT ck_edu_order_paid_amount CHECK (paid_amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_payment (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  payment_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  order_id BIGINT UNSIGNED NOT NULL,
  channel VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  amount BIGINT NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'CNY',
  channel_trade_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NULL,
  pay_params JSON NULL,
  pay_params_expire_time DATETIME(3) NULL,
  prepay_time DATETIME(3) NULL,
  paid_time DATETIME(3) NULL,
  closed_time DATETIME(3) NULL,
  fail_reason VARCHAR(512) NULL,
  version INT NOT NULL DEFAULT 1,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_payment_no (payment_no),
  UNIQUE KEY uk_channel_trade (channel, channel_trade_no),
  KEY idx_order_status (order_id, status),
  KEY idx_status_create (status, create_time),
  CONSTRAINT ck_edu_payment_channel CHECK (channel IN ('MOCK', 'ALIPAY', 'WECHAT')),
  CONSTRAINT ck_edu_payment_status CHECK (status IN ('INIT', 'PAYING', 'SUCCESS', 'SUCCESS_LATE', 'FAILED', 'CLOSED')),
  CONSTRAINT ck_edu_payment_amount CHECK (amount >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_refund (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  refund_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  order_id BIGINT UNSIGNED NOT NULL,
  payment_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(32) NOT NULL,
  refund_amount BIGINT NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'CNY',
  reason VARCHAR(512) NULL,
  idempotency_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  channel_refund_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NULL,
  retry_count INT NOT NULL DEFAULT 0,
  next_retry_time DATETIME(3) NULL,
  fail_reason VARCHAR(512) NULL,
  completed_time DATETIME(3) NULL,
  version INT NOT NULL DEFAULT 1,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_refund_no (refund_no),
  UNIQUE KEY uk_order_idem (order_id, idempotency_key),
  KEY idx_status_retry (status, next_retry_time),
  KEY idx_order (order_id),
  CONSTRAINT ck_edu_refund_status CHECK (status IN ('INIT', 'PROCESSING', 'SUCCESS', 'FAILED')),
  CONSTRAINT ck_edu_refund_amount CHECK (refund_amount >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_enrollment (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  enrollment_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  course_id BIGINT UNSIGNED NOT NULL,
  order_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(32) NOT NULL,
  enrolled_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  revoked_time DATETIME(3) NULL,
  version INT NOT NULL DEFAULT 1,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_enrollment_no (enrollment_no),
  UNIQUE KEY uk_user_course (user_id, course_id),
  KEY idx_course_status (course_id, status),
  CONSTRAINT ck_edu_enrollment_status CHECK (status IN ('ACTIVE', 'REVOKED')),
  CONSTRAINT ck_edu_enrollment_revoke CHECK ((status = 'ACTIVE' AND revoked_time IS NULL) OR (status = 'REVOKED' AND revoked_time IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_learning_progress (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  course_id BIGINT UNSIGNED NOT NULL,
  lesson_id BIGINT UNSIGNED NOT NULL,
  position_seconds INT NOT NULL DEFAULT 0,
  watched_seconds INT NOT NULL DEFAULT 0,
  is_completed TINYINT UNSIGNED NOT NULL DEFAULT 0,
  last_report_time DATETIME(3) NULL,
  version INT NOT NULL DEFAULT 1,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_user_lesson (user_id, lesson_id),
  KEY idx_user_course (user_id, course_id),
  CONSTRAINT ck_edu_learning_progress_nonnegative CHECK (position_seconds >= 0 AND watched_seconds >= 0),
  CONSTRAINT ck_edu_learning_progress_is_completed CHECK (is_completed IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_idempotency_record (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NULL,
  scope VARCHAR(32) NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL,
  request_hash CHAR(64) NOT NULL,
  status VARCHAR(32) NOT NULL,
  response_status INT NULL,
  response_body JSON NOT NULL,
  expire_time DATETIME(3) NOT NULL,
  lock_expire_time DATETIME(3) NULL,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_idem (user_id, scope, idempotency_key),
  KEY idx_expire (expire_time),
  CONSTRAINT ck_edu_idem_status CHECK (status IN ('IN_PROGRESS', 'COMPLETED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_outbox_event (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  aggregate_type VARCHAR(32) NOT NULL,
  aggregate_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  event_type VARCHAR(64) NOT NULL,
  dedupe_key VARCHAR(128) NOT NULL,
  payload JSON NOT NULL,
  status VARCHAR(32) NOT NULL,
  retry_count INT NOT NULL DEFAULT 0,
  next_retry_time DATETIME(3) NULL,
  last_error VARCHAR(1000) NULL,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_event_no (event_no),
  UNIQUE KEY uk_aggregate_event (aggregate_no, event_type, dedupe_key),
  KEY idx_dispatch (status, next_retry_time),
  KEY idx_create_time (create_time),
  CONSTRAINT ck_edu_outbox_status CHECK (status IN ('NEW', 'PROCESSING', 'DONE', 'FAILED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE edu_audit_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  action VARCHAR(64) NOT NULL,
  resource_type VARCHAR(32) NOT NULL,
  resource_no CHAR(30) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  detail JSON NOT NULL,
  trace_id VARCHAR(64) NULL,
  create_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  update_time DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_resource (resource_type, resource_no, create_time),
  KEY idx_actor (actor_no, create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE shedlock (
  name VARCHAR(64) NOT NULL PRIMARY KEY,
  lock_until DATETIME(3) NOT NULL,
  locked_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  locked_by VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
