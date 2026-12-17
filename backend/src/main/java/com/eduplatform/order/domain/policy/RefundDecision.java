package com.eduplatform.order.domain.policy;

/**
 * Immutable refund eligibility decision (spec 9.8.2).
 *
 * @param eligible          whether a full refund is allowed
 * @param reasonCode        null when eligible, otherwise a spec 8.2 error code
 * @param refundAmountType  always FULL_PAID_AMOUNT
 */
public record RefundDecision(boolean eligible, String reasonCode, String refundAmountType) {

    public static final String FULL_PAID_AMOUNT = "FULL_PAID_AMOUNT";

    public static RefundDecision allow() {
        return new RefundDecision(true, null, FULL_PAID_AMOUNT);
    }

    public static RefundDecision deny(String reasonCode) {
        if (reasonCode == null) throw new IllegalArgumentException("reasonCode must not be null");
        return new RefundDecision(false, reasonCode, FULL_PAID_AMOUNT);
    }
}
