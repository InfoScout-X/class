/** Order, payment and refund APIs (spec §9.2 #3–6, #8, §9.4–§9.5). */
import request, { withIdempotencyKey } from '../utils/request.js'

/** POST /api/v1/orders — create an order (Idempotency-Key required). */
export function createOrder(body, idempotencyKey) {
  return request.post('/orders', body, withIdempotencyKey({}, idempotencyKey))
}

/** GET /api/v1/orders/{orderNo} — order detail. */
export function getOrderDetail(orderNo) {
  return request.get(`/orders/${encodeURIComponent(orderNo)}`)
}

/** POST /api/v1/orders/{orderNo}/cancel — cancel an order (state idempotent). */
export function cancelOrder(orderNo) {
  return request.post(`/orders/${encodeURIComponent(orderNo)}/cancel`)
}

/** POST /api/v1/orders/{orderNo}/refunds — request a refund (Idempotency-Key required). */
export function createRefund(orderNo, body, idempotencyKey) {
  return request.post(
    `/orders/${encodeURIComponent(orderNo)}/refunds`,
    body,
    withIdempotencyKey({}, idempotencyKey),
  )
}
