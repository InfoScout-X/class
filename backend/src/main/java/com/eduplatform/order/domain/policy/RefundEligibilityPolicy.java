package com.eduplatform.order.domain.policy;

import com.eduplatform.order.domain.enums.OrderStatus;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Pure refund eligibility evaluation per spec table 10-5 / 10-6.
 * Decision order is strict: state -> data consistency -> time window -> progress.
 * The window is the closed interval [paidAt, paidAt + P7D] (exact 168 hours, leap-year safe).
 * No IO, no Spring, no system clock.
 */
public final class RefundEligibilityPolicy {

    private static final long REFUND_WINDOW_DAYS = 7L;

    private RefundEligibilityPolicy() {
    }

    public static RefundDecision evaluate(RefundContext ctx) {
        if (ctx == null) return RefundDecision.deny("REFUND_DATA_INCONSISTENT");

        // 1. State check (highest priority).
        if (ctx.orderStatus() != OrderStatus.PAID) {
            return RefundDecision.deny("REFUND_NOT_ALLOWED_STATE");
        }

        // 2. Data consistency.
        if (ctx.totalLessons() <= 0 || ctx.completedLessons() > ctx.totalLessons()) {
            return RefundDecision.deny("REFUND_DATA_INCONSISTENT");
        }

        // 3. Window check: closed interval [paidAt, paidAt + P7D].
        //    A null bound cannot be inside it; now < paidAt is outside it.
        RefundDecision windowDecision = checkWindow(ctx.paidAt(), ctx.now());
        if (windowDecision != null) return windowDecision;

        // 4. Progress check (>= 20% disallowed), integer arithmetic only.
        if ((long) ctx.completedLessons() * 5L >= (long) ctx.totalLessons()) {
            return RefundDecision.deny("REFUND_NOT_ALLOWED_PROGRESS");
        }

        return RefundDecision.allow();
    }

    /** Returns a denial when now lies outside [paidAt, deadline], otherwise null. */
    private static RefundDecision checkWindow(Instant paidAt, Instant now) {
        if (paidAt == null || now == null) return RefundDecision.deny("REFUND_NOT_ALLOWED_WINDOW");
        Instant deadline = paidAt.plus(REFUND_WINDOW_DAYS, ChronoUnit.DAYS);
        if (now.isBefore(paidAt) || now.isAfter(deadline)) {
            return RefundDecision.deny("REFUND_NOT_ALLOWED_WINDOW");
        }
        return null;
    }
}
