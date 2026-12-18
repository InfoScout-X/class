package com.eduplatform.learning.domain.policy;

import com.eduplatform.learning.domain.enums.CourseStatus;
import com.eduplatform.learning.domain.enums.EnrollmentStatus;

/**
 * Pure input for learning access evaluation (spec 9.8.3).
 * The caller resolves lesson existence, including lessons that do not belong to the target course.
 *
 * @param lessonExists     whether the lesson exists in the target course
 * @param enrollmentStatus current authorization, null when the user never enrolled
 * @param lessonFreePreview whether the lesson is marked as free preview
 * @param courseStatus     current course lifecycle status
 */
public record AccessContext(
        boolean lessonExists,
        EnrollmentStatus enrollmentStatus,
        boolean lessonFreePreview,
        CourseStatus courseStatus) {
}
