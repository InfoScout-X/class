package com.eduplatform.learning.domain.enums;

/** Learning access decision outcomes (spec 9.8.3). */
public enum AccessDecisionType {
    ALLOW_ENROLLED,
    ALLOW_FREE_PREVIEW,
    DENY_LESSON_NOT_FOUND,
    DENY_NOT_ENROLLED
}
