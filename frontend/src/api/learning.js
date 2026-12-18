/** Learning APIs (spec §9.2 #9–11, §9.6). */
import request from '../utils/request.js'

/** GET /api/v1/learning/courses/{courseId}/progress — course progress. */
export function getCourseProgress(courseId) {
  return request.get(`/learning/courses/${encodeURIComponent(courseId)}/progress`)
}

/** PUT /api/v1/learning/lessons/{lessonId}/progress — report lesson progress. */
export function saveLessonProgress(lessonId, body) {
  return request.put(`/learning/lessons/${encodeURIComponent(lessonId)}/progress`, body)
}

/** GET /api/v1/learning/lessons/{lessonId}/playback — signed playback URL. */
export function getLessonPlayback(lessonId) {
  return request.get(`/learning/lessons/${encodeURIComponent(lessonId)}/playback`)
}
