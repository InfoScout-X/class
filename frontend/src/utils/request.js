/**
 * Shared HTTP client for the API layer (spec §9.1).
 *
 * Responsibilities:
 *  - one axios instance with baseURL '/api/v1' and a 10s timeout;
 *  - request interceptor injecting Authorization via configureAuth(getToken)
 *    and an optional Idempotency-Key header;
 *  - response interceptor unwrapping the success envelope and throwing a
 *    domain error (with `code`) for non-OK envelopes;
 *  - client retry policy: 401 never retries; GET retries once on network
 *    error / 5xx with a 500ms backoff; writes retry once only when the same
 *    Idempotency-Key and the same body are present.
 *
 * Authentication tokens are supplied by the caller — this module never
 * implements login and never reads/writes storage itself.
 */
import axios from 'axios'
import { ERROR_MESSAGES } from '../constants/index.js'

export const API_BASE_URL = '/api/v1'
export const REQUEST_TIMEOUT_MS = 10000
export const RETRY_BACKOFF_MS = 500
export const OK_CODE = 'OK'

// ---------------------------------------------------------------------------
// Auth provider
// ---------------------------------------------------------------------------

let getToken = null

/** Configure the token provider used by the request interceptor. */
export function configureAuth(tokenProvider) {
  getToken = typeof tokenProvider === 'function' ? tokenProvider : null
}

/** @returns {string|null} the current Authorization header value */
export function authorizationHeader() {
  if (!getToken) return null
  const token = getToken()
  if (typeof token !== 'string' || token.length === 0) return null
  return `Bearer ${token}`
}

/** Reset the provider (used by tests and by explicit logout flows). */
export function resetAuth() {
  getToken = null
}

// ---------------------------------------------------------------------------
// Domain error
// ---------------------------------------------------------------------------

/**
 * Domain error carrying the agreed business code, server message, fallback
 * prompt, traceId and timestamp from the envelope.
 */
export class ApiError extends Error {
  constructor({ code, message, data = null, traceId = '', timestamp = '', status = null, prompt } = {}) {
    const fallback = ERROR_MESSAGES[code]
    const text = message || (fallback ? fallback.replace('{field}', code) : String(code || 'UNKNOWN_ERROR'))
    super(text)
    this.name = 'ApiError'
    this.code = code
    this.message = text
    this.prompt = prompt !== undefined ? prompt : (fallback ? fallback.replace('{field}', code) : text)
    this.data = data
    this.traceId = traceId
    this.timestamp = timestamp
    this.status = status
  }
}

// ---------------------------------------------------------------------------
// Envelope helpers
// ---------------------------------------------------------------------------

function isEnvelope(value) {
  return !!value && typeof value === 'object' && 'code' in value
}

/**
 * Unwrap a successful envelope. Returns the raw value untouched when the
 * payload is not an envelope (defensive: non-conforming responses are not
 * silently discarded).
 */
export function unwrapEnvelope(payload) {
  if (!isEnvelope(payload)) return payload
  if (payload.code === OK_CODE) return payload.data
  throw new ApiError({
    code: payload.code,
    message: payload.message,
    data: payload.data,
    traceId: payload.traceId,
    timestamp: payload.timestamp,
  })
}

// ---------------------------------------------------------------------------
// Retry helpers
// ---------------------------------------------------------------------------

const IDEMPOTENCY_HEADER = 'Idempotency-Key'

function headerValue(config, name) {
  if (!config || !config.headers) return undefined
  const headers = config.headers
  if (typeof headers.get === 'function') return headers.get(name)
  return headers[name] ?? headers[name.toLowerCase()] ?? headers[name.toUpperCase()]
}

function parseBody(body) {
  if (body === undefined || body === null || body === '') return null
  if (typeof body !== 'string') return body
  try {
    return JSON.parse(body)
  } catch {
    return body
  }
}

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`
}

function methodOf(config) {
  return String(config?.method || 'get').toLowerCase()
}

export function isGet(config) {
  return methodOf(config) === 'get'
}

function isUnauthorized(error) {
  const status = error?.response?.status ?? error?.status
  if (status === 401) return true
  const code = error?.code ?? error?.response?.data?.code
  return code === 'AUTH_UNAUTHORIZED' || code === 'AUTH_TOKEN_EXPIRED'
}

/**
 * Decide whether a failed request may be retried once.
 *
 * @param {object} config axios config of the failed request
 * @param {Error} error the failure
 * @returns {boolean}
 */
export function shouldRetry(config, error) {
  if (isUnauthorized(error)) return false
  // 409 conflicts are never blindly retried (spec §9.1).
  const status = error?.response?.status
  if (status === 409) return false
  const transient = !status || status >= 500
  if (!transient) return false
  if (isGet(config)) return true
  const method = String(config?.method || 'get').toLowerCase()
  if (method !== 'post') return false
  // POST is retryable only with a non-empty, identical Idempotency-Key.
  const key = headerValue(config, IDEMPOTENCY_HEADER)
  return typeof key === 'string' && key.length > 0
}

/** Build a deterministic signature for a POST so the body is provably identical. */
export function requestSignature(config) {
  return stableStringify({
    method: methodOf(config),
    url: config?.url,
    params: config?.params ?? null,
    data: parseBody(config?.data),
    idempotencyKey: headerValue(config, IDEMPOTENCY_HEADER) ?? null,
  })
}

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// ---------------------------------------------------------------------------
// Interceptors (exported as factories so they can be tested in isolation)
// ---------------------------------------------------------------------------

export function createRequestInterceptor() {
  return (config = {}) => {
    const auth = authorizationHeader()
    if (auth && !headerValue(config, 'Authorization')) {
      config.headers = { ...(config.headers || {}), Authorization: auth }
    }
    return config
  }
}

export function createResponseInterceptor(client) {
  const http = client || instance
  return {
    fulfilled: (response) => {
      if (!response) return response
      // Preserve response headers on the payload so callers can read
      // Idempotent-Replayed without a second request.
      const payload = unwrapEnvelope(response.data)
      if (payload && typeof payload === 'object' && response.headers) {
        Object.defineProperty(payload, '__headers', {
          value: response.headers,
          enumerable: false,
          configurable: true,
        })
      }
      return payload
    },
    rejected: async (error) => {
      const config = error?.config
      if (!config || !shouldRetry(config, error) || config.__retryCount >= 1) {
        throw toDomainError(error)
      }
      config.__retryCount = (config.__retryCount || 0) + 1
      await delay(RETRY_BACKOFF_MS)
      try {
        // Re-issue through the same instance: its response interceptor unwraps
        // the envelope for us. __retryCount guards against a second retry.
        return await http.request(config)
      } catch (retryError) {
        throw toDomainError(retryError)
      }
    },
  }
}

/** Convert a transport/HTTP failure into an ApiError with the agreed code. */
export function toDomainError(error) {
  if (error instanceof ApiError) return error
  const status = error?.response?.status ?? error?.status
  const data = error?.response?.data ?? error?.data
  if (data && typeof data === 'object' && 'code' in data) {
    return new ApiError({
      code: data.code,
      message: data.message,
      data: data.data ?? null,
      traceId: data.traceId ?? error?.response?.headers?.['x-trace-id'] ?? '',
      timestamp: data.timestamp ?? '',
      status,
    })
  }
  const code = status ? (status >= 500 ? 'INTERNAL_ERROR' : 'RESOURCE_NOT_FOUND') : 'SERVICE_UNAVAILABLE'
  return new ApiError({ code, status, message: error?.message })
}

// ---------------------------------------------------------------------------
// axios instance
// ---------------------------------------------------------------------------

export const instance = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
})

const requestInterceptor = createRequestInterceptor()
const responseInterceptor = createResponseInterceptor(instance)

instance.interceptors.request.use(requestInterceptor)
instance.interceptors.response.use(responseInterceptor.fulfilled, responseInterceptor.rejected)

export { requestInterceptor, responseInterceptor }

/** request.body + optional Idempotency-Key, preserving all other config. */
export function withIdempotencyKey(options = {}, idempotencyKey) {
  const headers = { ...(options.headers || {}) }
  if (typeof idempotencyKey === 'string' && idempotencyKey.length > 0) {
    headers[IDEMPOTENCY_HEADER] = idempotencyKey
  }
  return { ...options, headers }
}

export default instance
