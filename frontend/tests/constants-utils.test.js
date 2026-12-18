import { describe, expect, test } from 'vitest'
import {
  CategoryCode,
  CourseStatus,
  ERROR_MESSAGES,
  EnrollmentStatus,
  IDEMPOTENCY_SCOPE,
  OrderStatus,
  PAGINATION,
  PaymentChannel,
  PaymentStatus,
  PriceRule,
  ProgressStatus,
  ROLE_AUTHORITY,
  ROUTE_NAME,
  RefundStatus,
  UserRole,
  VIP_RATE_BPS,
  VipLevel,
} from '../src/constants/index.js'
import { formatCents } from '../src/utils/money.js'
import { formatShanghai } from '../src/utils/datetime.js'
import {
  isCourseId,
  isLessonId,
  isOrderNo,
  isValidIdempotencyKey,
  parsePagination,
} from '../src/utils/validator.js'

describe('constants (spec §8.2 / §8.5 / §8.8 / §9.1)', () => {
  test('enum codes match the frozen contract', () => {
    expect(OrderStatus).toEqual({
      PENDING_PAYMENT: 'PENDING_PAYMENT', PAID: 'PAID', CANCELLED: 'CANCELLED',
      CLOSED: 'CLOSED', REFUNDING: 'REFUNDING', REFUNDED: 'REFUNDED',
    })
    expect(PaymentStatus).toEqual({
      INIT: 'INIT', PAYING: 'PAYING', SUCCESS: 'SUCCESS', SUCCESS_LATE: 'SUCCESS_LATE',
      FAILED: 'FAILED', CLOSED: 'CLOSED',
    })
    expect(RefundStatus).toEqual({ INIT: 'INIT', PROCESSING: 'PROCESSING', SUCCESS: 'SUCCESS', FAILED: 'FAILED' })
    expect(CourseStatus).toEqual({ DRAFT: 'DRAFT', PUBLISHED: 'PUBLISHED', OFFLINE: 'OFFLINE' })
    expect(EnrollmentStatus).toEqual({ ACTIVE: 'ACTIVE', REVOKED: 'REVOKED' })
    expect(VipLevel).toEqual({ NORMAL: 'NORMAL', PRO: 'PRO' })
    expect(VIP_RATE_BPS).toEqual({ NORMAL: 10000, PRO: 9000 })
    expect(PriceRule).toEqual({ LIST: 'LIST', SALE: 'SALE' })
    expect(PaymentChannel).toEqual({ MOCK: 'MOCK', ALIPAY: 'ALIPAY', WECHAT: 'WECHAT' })
    expect(CategoryCode).toEqual({
      BACKEND: 'BACKEND', FRONTEND: 'FRONTEND', DATA: 'DATA', DESIGN: 'DESIGN', OTHER: 'OTHER',
    })
    expect(UserRole).toEqual({ LEARNER: 'LEARNER', ADMIN: 'ADMIN' })
    expect(ROLE_AUTHORITY).toEqual({ LEARNER: 'ROLE_LEARNER', ADMIN: 'ROLE_ADMIN' })
    expect(ProgressStatus).toEqual({ NOT_STARTED: 'NOT_STARTED', IN_PROGRESS: 'IN_PROGRESS', COMPLETED: 'COMPLETED' })
    expect(Object.isFrozen(OrderStatus)).toBe(true)
  })

  test('idempotency scopes, route names and pagination constants', () => {
    expect(IDEMPOTENCY_SCOPE).toEqual({
      ORDER_CREATE: 'ORDER_CREATE', PAYMENT_PREPAY: 'PAYMENT_PREPAY',
      REFUND_CREATE: 'REFUND_CREATE', ADMIN_COURSE_CREATE: 'ADMIN_COURSE_CREATE',
    })
    expect(ROUTE_NAME.CourseDetailPage).toBe('CourseDetailPage')
    expect(ROUTE_NAME.CourseListPage).toBe('CourseListPage')
    expect(PAGINATION).toEqual({
      DEFAULT_PAGE: 1, DEFAULT_PAGE_SIZE: 20, MIN_PAGE_SIZE: 1,
      MAX_PAGE_SIZE: 100, MAX_RESULT_WINDOW: 10000,
    })
  })

  test('error code -> user prompt mapping', () => {
    expect(ERROR_MESSAGES.VALIDATION_FAILED).toBe('参数错误：{field}')
    expect(ERROR_MESSAGES.PAGINATION_DEEP_LIMIT).toBe('请缩小筛选范围后重试')
    expect(ERROR_MESSAGES.ORDER_PENDING_EXISTS).toBe('你有一笔待支付订单，请先完成或取消')
    expect(ERROR_MESSAGES.IDEMPOTENCY_CONFLICT).toBe('请求内容与首次不一致，请刷新后重试')
    expect(ERROR_MESSAGES.PLAYBACK_URL_SIGN_FAILED).toBe('播放地址生成失败，请稍后重试')
  })
})

describe('formatCents (spec §8.4)', () => {
  test('golden and boundary amounts', () => {
    expect(formatCents(17910)).toBe('¥179.10')
    expect(formatCents(1005)).toBe('¥10.05')
    expect(formatCents(1004)).toBe('¥10.04')
    expect(formatCents(0)).toBe('¥0.00')
    expect(formatCents(5)).toBe('¥0.05')
    expect(formatCents(100)).toBe('¥1.00')
    expect(formatCents(10000000)).toBe('¥100000.00')
  })

  test('rejects floating, non-integer, negative and non-finite input', () => {
    for (const bad of [179.1, 10.05, -1, NaN, Infinity, -Infinity, 1.5, '17910', null, undefined]) {
      expect(() => formatCents(bad)).toThrow()
    }
  })
})

describe('formatShanghai (spec §8.3)', () => {
  test('UTC instants render as Shanghai wall-clock time', () => {
    expect(formatShanghai('2026-12-17T02:30:00.000Z')).toBe('2026-12-17 10:30:00 北京时间')
    expect(formatShanghai('2026-12-17T00:00:00.000Z')).toBe('2026-12-17 08:00:00 北京时间')
    expect(formatShanghai('2026-12-17T16:00:00.000Z')).toBe('2026-12-18 00:00:00 北京时间')
  })

  test('leap day and midnight boundaries', () => {
    expect(formatShanghai('2028-02-29T10:00:00.000Z')).toBe('2028-02-29 18:00:00 北京时间')
    expect(formatShanghai('2026-12-31T16:00:00.000Z')).toBe('2027-01-01 00:00:00 北京时间')
  })

  test('rejects invalid dates', () => {
    expect(() => formatShanghai('not-a-date')).toThrow()
    expect(() => formatShanghai(undefined)).toThrow()
  })
})

describe('business ID validators (spec §8.7)', () => {
  const suffix = '01j9b2c3d4e5f6g7h8i9j0k1m2'

  test('accepts correctly prefixed 26-char lowercase IDs', () => {
    expect(isCourseId(`crs_${suffix}`)).toBe(true)
    expect(isLessonId(`lsn_${suffix}`)).toBe(true)
    expect(isOrderNo(`ord_${suffix}`)).toBe(true)
  })

  test('rejects wrong prefix, uppercase, bad length and non-string', () => {
    expect(isCourseId(`lsn_${suffix}`)).toBe(false)
    expect(isLessonId(`crs_${suffix}`)).toBe(false)
    expect(isOrderNo(`pay_${suffix}`)).toBe(false)
    expect(isOrderNo(`ord_${suffix.toUpperCase()}`)).toBe(false)
    expect(isCourseId(`crs_${suffix.slice(1)}`)).toBe(false)
    expect(isCourseId(`crs_${suffix}0`)).toBe(false)
    expect(isCourseId(null)).toBe(false)
    expect(isOrderNo(123)).toBe(false)
    expect(isOrderNo(suffix)).toBe(false)
  })
})

describe('isValidIdempotencyKey (spec §8.7)', () => {
  test('accepts 16-128 printable ASCII keys', () => {
    expect(isValidIdempotencyKey('0b6f7b0e-7d5e-4e6f-9b6a-6f0a1f2b3c4d')).toBe(true)
    expect(isValidIdempotencyKey('a'.repeat(16))).toBe(true)
    expect(isValidIdempotencyKey('a'.repeat(128))).toBe(true)
  })

  test('rejects out-of-range length, control chars, unicode and wrong type', () => {
    expect(isValidIdempotencyKey('a'.repeat(15))).toBe(false)
    expect(isValidIdempotencyKey('a'.repeat(129))).toBe(false)
    expect(isValidIdempotencyKey('')).toBe(false)
    expect(isValidIdempotencyKey('abc\u0001defghijklmnop')).toBe(false)
    expect(isValidIdempotencyKey('中文中文中文中文中文中文中文中文')).toBe(false)
    expect(isValidIdempotencyKey('  abcdefghijklmnop  ')).toBe(false)
    expect(isValidIdempotencyKey(123)).toBe(false)
  })

  test('rejects internal spaces: space is not visible ASCII', () => {
    expect(isValidIdempotencyKey('abcdefg ijklmnop')).toBe(false)
    expect(isValidIdempotencyKey('abcd efghijklmnop')).toBe(false)
    expect(isValidIdempotencyKey('abcdefghijklmno ')).toBe(false)
  })
})

function expectErrorCode(fn, code) {
  let thrown
  try {
    fn()
  } catch (error) {
    thrown = error
  }
  expect(thrown).toBeInstanceOf(Error)
  expect(thrown.code).toBe(code)
}

describe('parsePagination (spec §8.5)', () => {
  test('returns normalized pagination with defaults', () => {
    expect(parsePagination({})).toEqual({ page: 1, pageSize: 20 })
    expect(parsePagination({ page: 2, pageSize: 50 })).toEqual({ page: 2, pageSize: 50 })
    expect(parsePagination({ page: 100, pageSize: 100 })).toEqual({ page: 100, pageSize: 100 })
  })

  test('accepts boundary values page=1, pageSize=1 and 100', () => {
    expect(parsePagination({ page: 1, pageSize: 1 })).toEqual({ page: 1, pageSize: 1 })
    expect(parsePagination({ page: 1, pageSize: 100 })).toEqual({ page: 1, pageSize: 100 })
  })

  test('rejects page<1 and pageSize out of [1,100] as VALIDATION_FAILED', () => {
    for (const input of [
      { page: 0, pageSize: 20 },
      { page: -1, pageSize: 20 },
      { page: 1, pageSize: 0 },
      { page: 1, pageSize: 101 },
      { page: 1.5, pageSize: 20 },
      { page: '2', pageSize: 20 },
    ]) {
      expectErrorCode(() => parsePagination(input), 'VALIDATION_FAILED')
    }
  })

  test('rejects deep pagination page*pageSize>10000 as PAGINATION_DEEP_LIMIT', () => {
    expectErrorCode(() => parsePagination({ page: 101, pageSize: 100 }), 'PAGINATION_DEEP_LIMIT')
    expectErrorCode(() => parsePagination({ page: 2, pageSize: 5001 }), 'VALIDATION_FAILED')
  })

  test('10000 is allowed, first over-10000 page is rejected', () => {
    expect(parsePagination({ page: 200, pageSize: 50 })).toEqual({ page: 200, pageSize: 50 })
    expectErrorCode(() => parsePagination({ page: 201, pageSize: 50 }), 'PAGINATION_DEEP_LIMIT')
  })
})
