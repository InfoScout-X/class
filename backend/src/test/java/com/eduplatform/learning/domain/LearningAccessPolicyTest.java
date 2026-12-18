package com.eduplatform.learning.domain;

import com.eduplatform.learning.domain.enums.AccessDecisionType;
import com.eduplatform.learning.domain.enums.CourseStatus;
import com.eduplatform.learning.domain.enums.EnrollmentStatus;
import com.eduplatform.learning.domain.policy.AccessContext;
import com.eduplatform.learning.domain.policy.AccessDecision;
import com.eduplatform.learning.domain.policy.LearningAccessPolicy;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LearningAccessPolicyTest {

    private static Arguments c(boolean lessonExists, EnrollmentStatus enrollment,
                               boolean freePreview, CourseStatus courseStatus,
                               AccessDecisionType decision, String reasonCode) {
        return Arguments.of(new AccessContext(lessonExists, enrollment, freePreview, courseStatus),
                decision, reasonCode);
    }

    static Stream<Arguments> specCases() {
        return Stream.of(
                // 9.8.3 success examples / 10.7 ALLOW_ENROLLED, including OFFLINE course.
                c(true, EnrollmentStatus.ACTIVE, false, CourseStatus.OFFLINE,
                        AccessDecisionType.ALLOW_ENROLLED, null),
                c(true, EnrollmentStatus.ACTIVE, false, CourseStatus.PUBLISHED,
                        AccessDecisionType.ALLOW_ENROLLED, null),
                c(true, EnrollmentStatus.ACTIVE, true, CourseStatus.OFFLINE,
                        AccessDecisionType.ALLOW_ENROLLED, null),

                // 10.7 free preview allowed only while the course is PUBLISHED.
                c(true, null, true, CourseStatus.PUBLISHED,
                        AccessDecisionType.ALLOW_FREE_PREVIEW, null),
                c(true, EnrollmentStatus.REVOKED, true, CourseStatus.PUBLISHED,
                        AccessDecisionType.ALLOW_FREE_PREVIEW, null),

                // 10.7 free preview denied after the course goes OFFLINE.
                c(true, null, true, CourseStatus.OFFLINE,
                        AccessDecisionType.DENY_NOT_ENROLLED, AccessDecision.LEARNING_NOT_ENROLLED),
                c(true, EnrollmentStatus.REVOKED, true, CourseStatus.OFFLINE,
                        AccessDecisionType.DENY_NOT_ENROLLED, AccessDecision.LEARNING_NOT_ENROLLED),

                // 10.7 not enrolled and not free preview.
                c(true, null, false, CourseStatus.PUBLISHED,
                        AccessDecisionType.DENY_NOT_ENROLLED, AccessDecision.LEARNING_NOT_ENROLLED),
                c(true, EnrollmentStatus.REVOKED, false, CourseStatus.PUBLISHED,
                        AccessDecisionType.DENY_NOT_ENROLLED, AccessDecision.LEARNING_NOT_ENROLLED),
                c(true, null, false, CourseStatus.OFFLINE,
                        AccessDecisionType.DENY_NOT_ENROLLED, AccessDecision.LEARNING_NOT_ENROLLED),
                c(true, null, false, CourseStatus.DRAFT,
                        AccessDecisionType.DENY_NOT_ENROLLED, AccessDecision.LEARNING_NOT_ENROLLED),
                c(true, null, true, CourseStatus.DRAFT,
                        AccessDecisionType.DENY_NOT_ENROLLED, AccessDecision.LEARNING_NOT_ENROLLED),

                // 10.7 lesson missing wins over every authorization/preview combination.
                c(false, EnrollmentStatus.ACTIVE, false, CourseStatus.PUBLISHED,
                        AccessDecisionType.DENY_LESSON_NOT_FOUND, AccessDecision.LESSON_NOT_FOUND),
                c(false, EnrollmentStatus.ACTIVE, true, CourseStatus.PUBLISHED,
                        AccessDecisionType.DENY_LESSON_NOT_FOUND, AccessDecision.LESSON_NOT_FOUND),
                c(false, null, true, CourseStatus.PUBLISHED,
                        AccessDecisionType.DENY_LESSON_NOT_FOUND, AccessDecision.LESSON_NOT_FOUND),
                c(false, null, false, CourseStatus.OFFLINE,
                        AccessDecisionType.DENY_LESSON_NOT_FOUND, AccessDecision.LESSON_NOT_FOUND)
        );
    }

    @ParameterizedTest
    @MethodSource("specCases")
    void decidesPerSpecification(AccessContext ctx, AccessDecisionType decision, String reasonCode) {
        AccessDecision result = LearningAccessPolicy.decide(ctx);
        assertEquals(decision, result.decision());
        assertEquals(reasonCode, result.reasonCode());
        assertEquals(reasonCode == null, result.allowed());
    }

    @Test
    void reasonCodeIsNonNullExactlyWhenDenied() {
        for (Arguments args : specCases().toList()) {
            AccessContext ctx = (AccessContext) args.get()[0];
            AccessDecision result = LearningAccessPolicy.decide(ctx);
            if (result.allowed()) {
                assertNull(result.reasonCode());
            } else {
                assertTrue(AccessDecision.LESSON_NOT_FOUND.equals(result.reasonCode())
                                || AccessDecision.LEARNING_NOT_ENROLLED.equals(result.reasonCode()),
                        "unexpected reasonCode " + result.reasonCode());
            }
        }
    }

    @Test
    void lessonNotBelongingToTargetCourseIsTreatedAsMissing() {
        // The caller resolves lessonExists against the target course; a foreign lesson is absent.
        AccessDecision result = LearningAccessPolicy.decide(
                new AccessContext(false, EnrollmentStatus.ACTIVE, true, CourseStatus.PUBLISHED));
        assertFalse(result.allowed());
        assertEquals(AccessDecisionType.DENY_LESSON_NOT_FOUND, result.decision());
        assertEquals("LESSON_NOT_FOUND", result.reasonCode());
    }

    @Test
    void nullContextIsTreatedAsLessonNotFound() {
        AccessDecision result = LearningAccessPolicy.decide(null);
        assertFalse(result.allowed());
        assertEquals(AccessDecisionType.DENY_LESSON_NOT_FOUND, result.decision());
        assertEquals("LESSON_NOT_FOUND", result.reasonCode());
    }

    @Test
    void factoryRejectsNullDecisionAndReason() {
        assertThrows(IllegalArgumentException.class, () -> AccessDecision.allow(null));
        assertThrows(IllegalArgumentException.class, () -> AccessDecision.deny(null, "LESSON_NOT_FOUND"));
        assertThrows(IllegalArgumentException.class,
                () -> AccessDecision.deny(AccessDecisionType.DENY_NOT_ENROLLED, null));
    }
}
