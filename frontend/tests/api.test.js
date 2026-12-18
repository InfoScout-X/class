import { beforeEach, describe, expect, test, vi } from 'vitest'

// Stable mocked axios instance. Interceptors are captured (not replaced) when
// request.js registers them at import time; tests below call the exported
// interceptor handlers directly and never null out instance.interceptors.*.
vi.mock('axios', () => {
  const instance = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    request: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
  }
  const create = vi.fn(() => instance)
  return {
    default: { create },
    create,
  }
})

import axios from 'axios'
import request, {
  ApiError,
  authorizationHeader,
  configureAuth,
  createRequestInterceptor,
  createResponseInterceptor,
  OK_CODE,
  requestInterceptor,
  resetAuth,
  responseInterceptor,
  shouldRetry,
  toDomainError,
  unwrapEnvelope,
  withIdempotencyKey,
} from '../src/utils/request.js'
import { listCourses, getCourseDetail } from '../src/api/course.js'
import { createOrder, getOrderDetail, cancelOrder, createRefund } from '../src/api/order.js'
import { createPrepay } from '../src/api/payment.js'
import { getCourseProgress, saveLessonProgress, getLessonPlayback } from '../src/api/learning.js'
import {
  listAdminCourses,
  createCourse,
  updateCourse,
  publishCourse,
  offlineCourse,
} from '../src/api/admin-course.js'

const client = axios.create.mock.results[0].value
const KEY = '0b6f7b0e-7d5e-4e6f-9b6a-6f0a1f2b3c4d'
const CRS = 'crs_01j9a0b1c2d3e4f5g6h7i8j9k0'
const LSN = 'lsn_01j9a1b2c3d4e5f6g7h8i9j0k1'
const ORD = 'ord_01j9b2c3d4e5f6g7h8i9j0k1m2'

beforeEach(() => {
  client.get.mockReset()
  client.post.mockReset()
  client.put.mockReset()
  client.request.mockReset()
  resetAuth()
})

describe('axios instance & interceptor registration', () => {
  test('instance uses /api/v1 baseURL and 10s timeout', () => {
    expect(axios.create).toHaveBeenCalledWith({ baseURL: '/api/v1', timeout: 10000 })
  })

  test('request and response interceptors are registered once, not nulled', () => {
    expect(client.interceptors.request.use).toHaveBeenCalledTimes(1)
    expect(client.interceptors.response.use).toHaveBeenCalledTimes(1)
    expect(client.interceptors.request.use.mock.calls[0][0]).toBe(requestInterceptor)
    expect(client.interceptors.response.use.mock.calls[0][0]).toBe(responseInterceptor.fulfilled)
    expect(client.interceptors.response.use.mock.calls[0][1]).toBe(responseInterceptor.rejected)
    expect(typeof requestInterceptor).toBe('function')
    expect(typeof responseInterceptor.rejected).toBe('function')
  })

  test('default export is the shared instance', () => {
    expect(request).toBe(client)
  })
})

describe('configureAuth / request interceptor', () => {
  test('injects Bearer token from the configured provider', () => {
    configureAuth(() => 'jwt-token-abc')
    const config = requestInterceptor({ headers: {} })
    expect(config.headers.Authorization).toBe('Bearer jwt-token-abc')
    expect(authorizationHeader()).toBe('Bearer jwt-token-abc')
  })

  test('does not overwrite an explicit Authorization header', () => {
    configureAuth(() => 'jwt-token-abc')
    const config = requestInterceptor({ headers: { Authorization: 'Bearer explicit' } })
    expect(config.headers.Authorization).toBe('Bearer explicit')
  })

  test('no provider, non-function provider, or non-string token yields no header', () => {
    expect(authorizationHeader()).toBeNull()
    configureAuth('not-a-function')
    expect(authorizationHeader()).toBeNull()
    configureAuth(() => 123)
    expect(authorizationHeader()).toBeNull()
    configureAuth(() => '')
    expect(requestInterceptor({}).headers).toBeUndefined()
  })

  test('createRequestInterceptor factory matches the registered handler', () => {
    configureAuth(() => 'factory-token')
    expect(createRequestInterceptor()({ headers: {} }).headers.Authorization).toBe('Bearer factory-token')
  })
})

describe('withIdempotencyKey', () => {
  test('sets header only for a non-empty string key', () => {
    expect(withIdempotencyKey({}, KEY).headers['Idempotency-Key']).toBe(KEY)
    expect(withIdempotencyKey({ headers: { Accept: 'application/json' } }, KEY)).toEqual({
      headers: { Accept: 'application/json', 'Idempotency-Key': KEY },
    })
    expect(withIdempotencyKey({}, undefined).headers['Idempotency-Key']).toBeUndefined()
    expect(withIdempotencyKey({}, '').headers['Idempotency-Key']).toBeUndefined()
  })
})

describe('all API functions — method / url / params / body / header (spec §9.2)', () => {
  const cases = [
    {
      name: 'listCourses',
      call: () => listCourses({ page: 2, pageSize: 50 }),
      method: 'get',
      url: '/courses',
      extra: { params: { page: 2, pageSize: 50 } },
    },
    {
      name: 'getCourseDetail',
      call: () => getCourseDetail(CRS),
      method: 'get',
      url: `/courses/${CRS}`,
    },
    {
      name: 'createOrder',
      call: () => createOrder({ courseId: CRS }, KEY),
      method: 'post',
      url: '/orders',
      data: { courseId: CRS },
      idempotency: true,
    },
    {
      name: 'getOrderDetail',
      call: () => getOrderDetail(ORD),
      method: 'get',
      url: `/orders/${ORD}`,
    },
    {
      name: 'cancelOrder',
      call: () => cancelOrder(ORD),
      method: 'post',
      url: `/orders/${ORD}/cancel`,
    },
    {
      name: 'createPrepay',
      call: () => createPrepay({ orderNo: ORD, channel: 'MOCK' }, KEY),
      method: 'post',
      url: '/payments/prepay',
      data: { orderNo: ORD, channel: 'MOCK' },
      idempotency: true,
    },
    {
      name: 'createRefund',
      call: () => createRefund(ORD, { reason: '不想要了' }, KEY),
      method: 'post',
      url: `/orders/${ORD}/refunds`,
      data: { reason: '不想要了' },
      idempotency: true,
    },
    {
      name: 'getCourseProgress',
      call: () => getCourseProgress(CRS),
      method: 'get',
      url: `/learning/courses/${CRS}/progress`,
    },
    {
      name: 'saveLessonProgress',
      call: () => saveLessonProgress(LSN, { positionSeconds: 540, watchedSeconds: 540 }),
      method: 'put',
      url: `/learning/lessons/${LSN}/progress`,
      data: { positionSeconds: 540, watchedSeconds: 540 },
    },
    {
      name: 'getLessonPlayback',
      call: () => getLessonPlayback(LSN),
      method: 'get',
      url: `/learning/lessons/${LSN}/playback`,
    },
    {
      name: 'listAdminCourses',
      call: () => listAdminCourses({ status: 'DRAFT', page: 1, pageSize: 20 }),
      method: 'get',
      url: '/admin/courses',
      extra: { params: { status: 'DRAFT', page: 1, pageSize: 20 } },
    },
    {
      name: 'createCourse',
      call: () => createCourse({ title: 'Vue 3', categoryCode: 'FRONTEND' }, KEY),
      method: 'post',
      url: '/admin/courses',
      data: { title: 'Vue 3', categoryCode: 'FRONTEND' },
      idempotency: true,
    },
    {
      name: 'updateCourse',
      call: () => updateCourse(CRS, { version: 4, title: 'Vue 3' }),
      method: 'put',
      url: `/admin/courses/${CRS}`,
      data: { version: 4, title: 'Vue 3' },
    },
    {
      name: 'publishCourse',
      call: () => publishCourse(CRS, { version: 4 }),
      method: 'post',
      url: `/admin/courses/${CRS}/publish`,
      data: { version: 4 },
    },
    {
      name: 'offlineCourse',
      call: () => offlineCourse(CRS, { version: 6 }),
      method: 'post',
      url: `/admin/courses/${CRS}/offline`,
      data: { version: 6 },
    },
  ]

  for (const item of cases) {
    test(item.name, () => {
      item.call()
      const mock = client[item.method]
      expect(mock).toHaveBeenCalledTimes(1)
      const args = mock.mock.calls[0]
      expect(args[0]).toBe(item.url)
      if (item.method === 'get') {
        if (item.extra) {
          expect(args[1]).toEqual(item.extra)
        } else {
          expect(args[1]).toBeUndefined()
        }
      } else if (item.method === 'put') {
        expect(args[1]).toEqual(item.data)
        expect(args[2]).toBeUndefined()
      } else {
        expect(args[1]).toEqual(item.data)
        if (item.idempotency) {
          expect(args[2].headers['Idempotency-Key']).toBe(KEY)
        } else {
          expect(args[2]).toBeUndefined()
        }
      }
    })
  }

  test('URL path parameters are percent-encoded', () => {
    getCourseDetail('crs_a/b')
    expect(client.get.mock.calls[0][0]).toBe('/courses/crs_a%2Fb')
  })
})

describe('envelope unwrap & Idempotent-Replayed header', () => {
  test('unwraps OK envelope data', () => {
    const data = { items: [], page: 1, pageSize: 20, total: 0, hasNext: false }
    expect(unwrapEnvelope({ code: 'OK', message: 'success', data, traceId: 't1', timestamp: 'ts1' })).toBe(data)
    expect(OK_CODE).toBe('OK')
  })

  test('non-envelope payload is returned unchanged', () => {
    const raw = { anything: true }
    expect(unwrapEnvelope(raw)).toBe(raw)
  })

  test('fulfilled interceptor exposes Idempotent-Replayed via non-enumerable __headers', () => {
    const payload = { orderNo: ORD }
    const result = responseInterceptor.fulfilled({
      data: { code: 'OK', message: 'success', data: payload },
      headers: { 'Idempotent-Replayed': 'true', 'X-Trace-Id': 't-1' },
    })
    expect(result).toBe(payload)
    expect(result.__headers['Idempotent-Replayed']).toBe('true')
    expect(Object.keys(result)).toEqual(['orderNo'])
  })

  test('createResponseInterceptor factory unwraps too', () => {
    const data = { orderNo: ORD }
    expect(createResponseInterceptor(client).fulfilled({ data: { code: 'OK', data } })).toBe(data)
  })
})

describe('error mapping to domain errors', () => {
  test('non-OK envelope maps code and fallback prompt, preserving trace data', () => {
    let thrown
    try {
      unwrapEnvelope({
        code: 'AUTH_FORBIDDEN',
        message: '',
        data: null,
        traceId: 'trace-403',
        timestamp: '2026-12-17T02:30:00.000Z',
      })
    } catch (error) {
      thrown = error
    }
    expect(thrown).toBeInstanceOf(ApiError)
    expect(thrown.code).toBe('AUTH_FORBIDDEN')
    expect(thrown.prompt).toBe('无权执行该操作')
    expect(thrown.traceId).toBe('trace-403')
    expect(thrown.timestamp).toBe('2026-12-17T02:30:00.000Z')
    expect(thrown.data).toBeNull()
  })

  test('ORDER_PENDING_EXISTS keeps existingOrderNo and expireAt in data', () => {
    const data = { existingOrderNo: ORD, expireAt: '2026-12-17T03:00:00.000Z' }
    let thrown
    try {
      unwrapEnvelope({ code: 'ORDER_PENDING_EXISTS', data })
    } catch (error) {
      thrown = error
    }
    expect(thrown.code).toBe('ORDER_PENDING_EXISTS')
    expect(thrown.prompt).toBe('你有一笔待支付订单，请先完成或取消')
    expect(thrown.data).toEqual(data)
    expect(thrown.data.existingOrderNo).toBe(ORD)
  })

  test('toDomainError maps 404 ORDER_NOT_FOUND, 409 conflicts and 422 refund codes', () => {
    const cases = [
      [404, 'ORDER_NOT_FOUND', '订单不存在'],
      [409, 'IDEMPOTENCY_CONFLICT', '请求内容与首次不一致，请刷新后重试'],
      [409, 'VERSION_CONFLICT', '数据已被修改，请刷新后重试'],
      [422, 'REFUND_NOT_ALLOWED_WINDOW', '已超过 7 天退款期限'],
      [422, 'REFUND_NOT_ALLOWED_PROGRESS', '学习进度已达到 20%，不满足退款条件'],
      [403, 'AUTH_FORBIDDEN', '无权执行该操作'],
    ]
    for (const [status, code, prompt] of cases) {
      const err = toDomainError({
        response: { status, data: { code, message: '', data: null } },
      })
      expect(err).toBeInstanceOf(ApiError)
      expect(err.code).toBe(code)
      expect(err.prompt).toBe(prompt)
      expect(err.status).toBe(status)
    }
  })

  test('toDomainError falls back for transport and bare status errors', () => {
    expect(toDomainError(new Error('offline')).code).toBe('SERVICE_UNAVAILABLE')
    expect(toDomainError({ response: { status: 500 } }).code).toBe('INTERNAL_ERROR')
    expect(toDomainError({ response: { status: 404 } }).code).toBe('RESOURCE_NOT_FOUND')
    const already = new ApiError({ code: 'X' })
    expect(toDomainError(already)).toBe(already)
  })
})

describe('retry strategy', () => {
  const getConfig = (overrides = {}) => ({
    method: 'get',
    url: '/courses',
    headers: {},
    ...overrides,
  })
  const httpError = (config, status, code) => ({
    config,
    response: { status, data: { code, message: '', data: null } },
  })

  test('GET 5xx is retryable, 401 / 409 / 4xx are not', () => {
    expect(shouldRetry(getConfig(), httpError(getConfig(), 500, 'INTERNAL_ERROR'))).toBe(true)
    expect(shouldRetry(getConfig(), httpError(getConfig(), 503, 'SERVICE_UNAVAILABLE'))).toBe(true)
    expect(shouldRetry(getConfig(), httpError(getConfig(), 401, 'AUTH_UNAUTHORIZED'))).toBe(false)
    expect(shouldRetry(getConfig(), httpError(getConfig(), 409, 'IDEMPOTENCY_CONFLICT'))).toBe(false)
    expect(shouldRetry(getConfig(), httpError(getConfig(), 404, 'COURSE_NOT_FOUND'))).toBe(false)
  })

  test('POST retries only with a non-empty Idempotency-Key; PUT never retries', () => {
    const withKey = { method: 'post', url: '/orders', headers: { 'Idempotency-Key': KEY }, data: { courseId: CRS } }
    const noKey = { method: 'post', url: '/orders', headers: {}, data: { courseId: CRS } }
    expect(shouldRetry(withKey, httpError(withKey, 500, 'INTERNAL_ERROR'))).toBe(true)
    expect(shouldRetry(noKey, httpError(noKey, 500, 'INTERNAL_ERROR'))).toBe(false)
    expect(shouldRetry({ method: 'put', url: '/x', headers: {} }, httpError({}, 500, 'INTERNAL_ERROR'))).toBe(false)
  })

  test('GET 5xx retries exactly once with the same config', async () => {
    const config = getConfig()
    client.request.mockResolvedValueOnce({ items: [] })
    const result = await responseInterceptor.rejected(httpError(config, 500, 'INTERNAL_ERROR'))
    expect(result).toEqual({ items: [] })
    expect(client.request).toHaveBeenCalledTimes(1)
    expect(client.request.mock.calls[0][0]).toBe(config)
    expect(config.__retryCount).toBe(1)
  })

  test('POST with same key/body retries exactly once and preserves the request', async () => {
    const config = getConfig({ method: 'post', url: '/orders', headers: { 'Idempotency-Key': KEY }, data: { courseId: CRS } })
    client.request.mockResolvedValueOnce({ orderNo: ORD })
    const result = await responseInterceptor.rejected(httpError(config, 500, 'INTERNAL_ERROR'))
    expect(result).toEqual({ orderNo: ORD })
    expect(client.request).toHaveBeenCalledTimes(1)
    expect(client.request.mock.calls[0][0]).toBe(config)
    expect(client.request.mock.calls[0][0].data).toEqual({ courseId: CRS })
    expect(config.__retryCount).toBe(1)

    // Second failure on the retried request must not trigger another retry.
    await expect(responseInterceptor.rejected(httpError(config, 500, 'INTERNAL_ERROR'))).rejects.toBeInstanceOf(ApiError)
    expect(client.request).toHaveBeenCalledTimes(1)
  })

  test('401 results in zero retries', async () => {
    const config = getConfig()
    await expect(
      responseInterceptor.rejected(httpError(config, 401, 'AUTH_UNAUTHORIZED')),
    ).rejects.toMatchObject({ code: 'AUTH_UNAUTHORIZED', prompt: '请先登录' })
    expect(client.request).not.toHaveBeenCalled()
    expect(config.__retryCount).toBeUndefined()
  })

  test('network error on GET retries once', async () => {
    const config = getConfig()
    client.request.mockResolvedValueOnce({ items: [] })
    const result = await responseInterceptor.rejected({ config, message: 'Network Error' })
    expect(result).toEqual({ items: [] })
    expect(client.request).toHaveBeenCalledTimes(1)
  })
})
