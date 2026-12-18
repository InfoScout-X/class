/** Payment APIs (spec §9.2 #6, §9.4.4). */
import request, { withIdempotencyKey } from '../utils/request.js'

/** POST /api/v1/payments/prepay — create a prepayment (Idempotency-Key required). */
export function createPrepay(body, idempotencyKey) {
  return request.post('/payments/prepay', body, withIdempotencyKey({}, idempotencyKey))
}
