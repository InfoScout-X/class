/** Admin course APIs (spec §9.2 #12–16, §9.7). */
import request, { withIdempotencyKey } from '../utils/request.js'

/** GET /api/v1/admin/courses — paginated admin course list. */
export function listAdminCourses(params = {}) {
  return request.get('/admin/courses', { params })
}

/** POST /api/v1/admin/courses — create a course (Idempotency-Key required). */
export function createCourse(body, idempotencyKey) {
  return request.post('/admin/courses', body, withIdempotencyKey({}, idempotencyKey))
}

/** PUT /api/v1/admin/courses/{courseId} — full update with optimistic version. */
export function updateCourse(courseId, body) {
  return request.put(`/admin/courses/${encodeURIComponent(courseId)}`, body)
}

/** POST /api/v1/admin/courses/{courseId}/publish — publish a course. */
export function publishCourse(courseId, body) {
  return request.post(`/admin/courses/${encodeURIComponent(courseId)}/publish`, body)
}

/** POST /api/v1/admin/courses/{courseId}/offline — take a course offline. */
export function offlineCourse(courseId, body) {
  return request.post(`/admin/courses/${encodeURIComponent(courseId)}/offline`, body)
}
