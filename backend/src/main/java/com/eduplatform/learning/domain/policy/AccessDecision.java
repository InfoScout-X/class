package com.eduplatform.learning.domain.policy;

import com.eduplatform.learning.domain.enums.AccessDecisionType;

/**
 * Immutable learning access decision (spec 9.8.3).
 *
 * @param allowed    whether the lesson may be played
 * @param decision   decision outcome
 * @param reasonCode null when allowed, otherwise LESSON_NOT_FOUND or LEARNING_NOT_ENROLLED
 */
public record AccessDecision(boolean allowed, AccessDecisionType decision, String reasonCode) {

    public static final String LESSON_NOT_FOUND = "LESSON_NOT_FOUND";
    public static final String LEARNING_NOT_ENROLLED = "LEARNING_NOT_ENROLLED";

    public static AccessDecision allow(AccessDecisionType decision) {
        if (decision == null) throw new IllegalArgumentException("decision must not be null");
        return new AccessDecision(true, decision, null);
    }

    public static AccessDecision deny(AccessDecisionType decision, String reasonCode) {
        if (decision == null) throw new IllegalArgumentException("decision must not be null");
        if (reasonCode == null) throw new IllegalArgumentException("reasonCode must not be null");
        return new AccessDecision(false, decision, reasonCode);
    }
}
