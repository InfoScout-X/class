// Frozen contract constants from spec §8.2, §8.5, §8.8, §9.1 and the frontend
// layout in §1.4. Enum codes are UPPER_SNAKE_CASE strings, always camelCase keys.

export const OrderStatus = Object.freeze({
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
  CLOSED: 'CLOSED',
  REFUNDING: 'REFUNDING',
  REFUNDED: 'REFUNDED',
})

export const PaymentStatus = Object.freeze({
  INIT: 'INIT',
  PAYING: 'PAYING',
  SUCCESS: 'SUCCESS',
  SUCCESS_LATE: 'SUCCESS_LATE',
  FAILED: 'FAILED',
  CLOSED: 'CLOSED',
})

export const RefundStatus = Object.freeze({
  INIT: 'INIT',
  PROCESSING: 'PROCESSING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
})

export const CourseStatus = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  OFFLINE: 'OFFLINE',
})

export const EnrollmentStatus = Object.freeze({
  ACTIVE: 'ACTIVE',
  REVOKED: 'REVOKED',
})

export const VipLevel = Object.freeze({
  NORMAL: 'NORMAL',
  PRO: 'PRO',
})

/** Basis-point discount rate per VIP level (spec §8.2 / table 10-2). */
export const VIP_RATE_BPS = Object.freeze({
  [VipLevel.NORMAL]: 10000,
  [VipLevel.PRO]: 9000,
})

export const PriceRule = Object.freeze({
  LIST: 'LIST',
  SALE: 'SALE',
})

export const PaymentChannel = Object.freeze({
  MOCK: 'MOCK',
  ALIPAY: 'ALIPAY',
  WECHAT: 'WECHAT',
})

export const CategoryCode = Object.freeze({
  BACKEND: 'BACKEND',
  FRONTEND: 'FRONTEND',
  DATA: 'DATA',
  DESIGN: 'DESIGN',
  OTHER: 'OTHER',
})

export const UserRole = Object.freeze({
  LEARNER: 'LEARNER',
  ADMIN: 'ADMIN',
})

/** JWT authority names mapped from UserRole (spec §8.2). */
export const ROLE_AUTHORITY = Object.freeze({
  [UserRole.LEARNER]: 'ROLE_LEARNER',
  [UserRole.ADMIN]: 'ROLE_ADMIN',
})

/** Derived per-lesson progress; never persisted (spec §8.2). */
export const ProgressStatus = Object.freeze({
  NOT_STARTED: 'NOT_STARTED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
})

/** Business error code -> fallback user prompt (spec §9.1). */
export const ERROR_MESSAGES = Object.freeze({
  AUTH_UNAUTHORIZED: '请先登录',
  AUTH_TOKEN_EXPIRED: '登录已过期，请重新登录',
  AUTH_FORBIDDEN: '无权执行该操作',
  AUTH_PROVIDER_UNAVAILABLE: '登录校验暂不可用，请稍后重试',
  VALIDATION_FAILED: '参数错误：{field}',
  PAGINATION_DEEP_LIMIT: '请缩小筛选范围后重试',
  RESOURCE_NOT_FOUND: '资源不存在',
  IDEMPOTENCY_CONFLICT: '请求内容与首次不一致，请刷新后重试',
  IDEMPOTENCY_IN_PROGRESS: '请求处理中，请稍后重试',
  VERSION_CONFLICT: '数据已被修改，请刷新后重试',
  INTERNAL_ERROR: '系统繁忙，请稍后重试',
  SERVICE_UNAVAILABLE: '服务暂不可用，请稍后重试',
  COURSE_NOT_FOUND: '课程不存在或已下架',
  COURSE_NOT_PUBLISHED: '课程暂不可购买',
  COURSE_ALREADY_ENROLLED: '你已拥有该课程，无需重复购买',
  COURSE_HAS_NO_LESSON: '发布前至少配置 1 个有效课时',
  COURSE_INVALID_CONFIG: '课程配置不完整或价格/售卖时间不合法',
  COURSE_STATE_INVALID: '当前课程状态不允许该操作',
  COURSE_STRUCTURE_FROZEN: '课程已首次发布，章节课结构已冻结',
  ORDER_NOT_FOUND: '订单不存在',
  ORDER_PENDING_EXISTS: '你有一笔待支付订单，请先完成或取消',
  ORDER_ALREADY_PAID: '订单已支付，无需重复支付',
  ORDER_EXPIRED: '订单已超时关闭，请重新下单',
  ORDER_CANNOT_CANCEL: '当前订单状态不可取消',
  ORDER_STATE_TRANSITION_INVALID: '订单状态已变化，请刷新后重试',
  PAYMENT_CHANNEL_UNSUPPORTED: '当前支付方式不可用',
  PAYMENT_IN_PROGRESS: '存在进行中的支付，请先完成或取消订单',
  PAYMENT_CREATE_FAILED: '支付渠道暂时不可用，请稍后重试',
  PAYMENT_CALLBACK_INVALID_SIGNATURE: '签名校验失败',
  PAYMENT_CALLBACK_EXPIRED: '回调已过期',
  PAYMENT_CALLBACK_AMOUNT_MISMATCH: '支付金额不一致',
  PAYMENT_CALLBACK_ORDER_MISMATCH: '支付单与订单不匹配',
  REFUND_NOT_ALLOWED_STATE: '当前订单状态不支持退款',
  REFUND_NOT_ALLOWED_WINDOW: '已超过 7 天退款期限',
  REFUND_NOT_ALLOWED_PROGRESS: '学习进度已达到 20%，不满足退款条件',
  REFUND_IN_PROGRESS: '退款正在处理中，请勿重复提交',
  REFUND_DATA_INCONSISTENT: '退款暂时无法办理，请联系客服',
  LEARNING_NOT_ENROLLED: '购买课程后可学习该课时',
  LESSON_NOT_FOUND: '课时不存在',
  PROGRESS_OUT_OF_RANGE: '学习进度超出课时时长',
  PLAYBACK_URL_SIGN_FAILED: '播放地址生成失败，请稍后重试',
})

/**
 * Idempotency scope prefixes (spec §8.8). PAYMENT_PREPAY and REFUND_CREATE are
 * stored as '<prefix>:<orderNo>'; ORDER_CREATE and ADMIN_COURSE_CREATE are used
 * verbatim. The unique key is always (user_id, scope, idempotency_key).
 */
export const IDEMPOTENCY_SCOPE = Object.freeze({
  ORDER_CREATE: 'ORDER_CREATE',
  PAYMENT_PREPAY: 'PAYMENT_PREPAY',
  REFUND_CREATE: 'REFUND_CREATE',
  ADMIN_COURSE_CREATE: 'ADMIN_COURSE_CREATE',
})

/** Route names must equal the lazy-loaded page component names (spec §1.4). */
export const ROUTE_NAME = Object.freeze({
  CourseListPage: 'CourseListPage',
  CourseDetailPage: 'CourseDetailPage',
  OrderConfirmPage: 'OrderConfirmPage',
  OrderDetailPage: 'OrderDetailPage',
  CourseLearningPage: 'CourseLearningPage',
  CourseManagePage: 'CourseManagePage',
  CourseEditPage: 'CourseEditPage',
})

/** Pagination defaults and bounds (spec §8.5). */
export const PAGINATION = Object.freeze({
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 20,
  MIN_PAGE_SIZE: 1,
  MAX_PAGE_SIZE: 100,
  MAX_RESULT_WINDOW: 10000,
})
