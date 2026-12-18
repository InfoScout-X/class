package com.eduplatform.learning.domain.policy;

import com.eduplatform.learning.domain.enums.AccessDecisionType;
import com.eduplatform.learning.domain.enums.CourseStatus;
import com.eduplatform.learning.domain.enums.EnrollmentStatus;

/**
 * Pure learning access evaluation per spec 9.8.3 / table 10.7.
 * Decision order is strict: lesson exists -> ACTIVE enrollment (regardless of course status)
 * -> free preview (PUBLISHED only) -> deny. No IO, no Spring, no system clock.
 */
public final class LearningAccessPolicy {

    private LearningAccessPolicy() {
    }

    public static AccessDecision decide(AccessContext ctx) {
        // A missing context cannot prove lesson existence, so it is treated as not found.
        if (ctx == null || !ctx.lessonExists()) {
            return AccessDecision.deny(AccessDecisionType.DENY_LESSON_NOT_FOUND,
                    AccessDecision.LESSON_NOT_FOUND);
        }

        // Active enrollment wins even for OFFLINE courses (spec 10.7).
        if (ctx.enrollmentStatus() == EnrollmentStatus.ACTIVE) {
            return AccessDecision.allow(AccessDecisionType.ALLOW_ENROLLED);
        }

        // Free preview requires both the flag and a PUBLISHED course.
        if (ctx.lessonFreePreview() && ctx.courseStatus() == CourseStatus.PUBLISHED) {
            return AccessDecision.allow(AccessDecisionType.ALLOW_FREE_PREVIEW);
        }

        return AccessDecision.deny(AccessDecisionType.DENY_NOT_ENROLLED,
                AccessDecision.LEARNING_NOT_ENROLLED);
    }
}
