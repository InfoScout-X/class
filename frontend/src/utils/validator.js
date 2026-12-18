import { ERROR_MESSAGES, PAGINATION } from '../constants/index.js'

/** Shared business-number shape: prefix + 26 lowercase Crockford-Base32 chars (spec §8.7). */
const BUSINESS_ID = /^[0-9a-z]{26}$/

function hasBusinessIdShape(value, prefix) {
  return typeof value === 'string' && value.startsWith(prefix) && BUSINESS_ID.test(value.slice(prefix.length))
}

export function isCourseId(value) {
  return hasBusinessIdShape(value, 'crs_')
}

export function isLessonId(value) {
  return hasBusinessIdShape(value, 'lsn_')
}

export function isOrderNo(value) {
  return hasBusinessIdShape(value, 'ord_')
}

/**
 * Idempotency key: 16-128 *visible* ASCII characters (0x21-0x7E), no control
 * characters and no spaces (space 0x20 is not visible) (spec §8.7 / §9.1).
 */
export function isValidIdempotencyKey(value) {
  return (
    typeof value === 'string' &&
    value.length >= 16 &&
    value.length <= 128 &&
    /^[\x21-\x7E]+$/.test(value)
  )
}

/**
 * Parse and validate pagination input. Returns a normalized {page, pageSize}.
 * Throws an Error carrying the agreed business error code:
 *   VALIDATION_FAILED    - page < 1, pageSize out of [1,100], or malformed input
 *   PAGINATION_DEEP_LIMIT - page * pageSize > 10000 (spec §8.5)
 *
 * @param {{page?: number|string, pageSize?: number|string}} input
 * @returns {{page: number, pageSize: number}}
 */
export function parsePagination(input = {}) {
  const page = toPositiveInt(input.page, PAGINATION.DEFAULT_PAGE)
  const pageSize = toPositiveInt(input.pageSize, PAGINATION.DEFAULT_PAGE_SIZE)

  if (page < 1 || pageSize < PAGINATION.MIN_PAGE_SIZE || pageSize > PAGINATION.MAX_PAGE_SIZE) {
    throw validationError('VALIDATION_FAILED', 'page/pageSize out of range')
  }
  if (page * pageSize > PAGINATION.MAX_RESULT_WINDOW) {
    throw validationError('PAGINATION_DEEP_LIMIT', ERROR_MESSAGES.PAGINATION_DEEP_LIMIT)
  }
  return { page, pageSize }
}

function toPositiveInt(value, fallback) {
  if (value === undefined || value === null || value === '') {
    return fallback
  }
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw validationError('VALIDATION_FAILED', 'page/pageSize must be integers')
  }
  return value
}

function validationError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}
