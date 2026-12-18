/** Course catalog APIs (spec §9.2 #1–2, §9.3). */
import request from '../utils/request.js'

/** GET /api/v1/courses — public list of PUBLISHED courses. */
export function listCourses(params = {}) {
  return request.get('/courses', { params })
}

/** GET /api/v1/courses/{courseId} — public or admin course detail. */
export function getCourseDetail(courseId) {
  return request.get(`/courses/${encodeURIComponent(courseId)}`)
}
