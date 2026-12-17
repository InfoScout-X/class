package com.eduplatform.order.domain;

import com.eduplatform.order.domain.enums.OrderStatus;
import com.eduplatform.order.domain.policy.RefundContext;
import com.eduplatform.order.domain.policy.RefundDecision;
import com.eduplatform.order.domain.policy.RefundEligibilityPolicy;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RefundEligibilityPolicyTest {

    private static final Instant PAID_AT = Instant.parse("2026-12-17T02:35:00.000Z");
    private static final Instant DEADLINE = Instant.parse("2026-12-24T02:35:00.000Z");

    private static RefundContext ctx(OrderStatus status, Instant paidAt, Instant now, int done, int total) {
        return new RefundContext(status, paidAt, now, done, total);
    }

    private static void assertDenied(RefundContext ctx, String code) {
        RefundDecision d = RefundEligibilityPolicy.evaluate(ctx);
        assertFalse(d.eligible());
        assertEquals(code, d.reasonCode());
        assertEquals("FULL_PAID_AMOUNT", d.refundAmountType());
    }

    private static void assertAllowed(RefundContext ctx) {
        RefundDecision d = RefundEligibilityPolicy.evaluate(ctx);
        assertTrue(d.eligible());
        assertNull(d.reasonCode());
        assertEquals("FULL_PAID_AMOUNT", d.refundAmountType());
    }

    @Test
    void goldenSampleAllowed() {
        assertAllowed(ctx(OrderStatus.PAID, PAID_AT, Instant.parse("2026-12-18T03:00:00.000Z"), 3, 20));
    }

    @Test
    void deadlineMillisecondAllowedAndOneMsLaterRejected() {
        assertAllowed(ctx(OrderStatus.PAID, PAID_AT, DEADLINE, 3, 20));
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, DEADLINE.plusMillis(1), 3, 20), "REFUND_NOT_ALLOWED_WINDOW");
    }

    @Test
    void progressBoundary() {
        assertAllowed(ctx(OrderStatus.PAID, PAID_AT, DEADLINE, 3, 20));
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, DEADLINE, 4, 20), "REFUND_NOT_ALLOWED_PROGRESS");
    }

    @Test
    void nonPaidStateRejectedBeforeOtherChecks() {
        // Even with inconsistent data / out of window / high progress, state wins.
        assertDenied(ctx(OrderStatus.REFUNDED, null, DEADLINE.plusSeconds(1), 20, 20),
                "REFUND_NOT_ALLOWED_STATE");
        assertDenied(ctx(OrderStatus.PENDING_PAYMENT, PAID_AT, DEADLINE, 3, 20),
                "REFUND_NOT_ALLOWED_STATE");
        assertDenied(ctx(null, PAID_AT, DEADLINE, 3, 20), "REFUND_NOT_ALLOWED_STATE");
    }

    @Test
    void dataInconsistencyRejected() {
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, DEADLINE, 0, 0), "REFUND_DATA_INCONSISTENT");
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, DEADLINE, 0, -1), "REFUND_DATA_INCONSISTENT");
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, DEADLINE, 21, 20), "REFUND_DATA_INCONSISTENT");
    }

    @Test
    void dataConsistencyWinsOverWindow() {
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, DEADLINE.plus(1, ChronoUnit.DAYS), 21, 20),
                "REFUND_DATA_INCONSISTENT");
    }

    @Test
    void nullPaidAtRejectedAsWindow() {
        assertDenied(ctx(OrderStatus.PAID, null, DEADLINE, 3, 20), "REFUND_NOT_ALLOWED_WINDOW");
    }

    @Test
    void nullNowRejectedAsWindow() {
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, null, 3, 20), "REFUND_NOT_ALLOWED_WINDOW");
    }

    @Test
    void paidAtInstantAllowedAndBeforePaidAtRejected() {
        // Closed interval lower bound: now == paidAt is allowed; now < paidAt is outside the window.
        assertAllowed(ctx(OrderStatus.PAID, PAID_AT, PAID_AT, 3, 20));
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, PAID_AT.minusMillis(1), 3, 20),
                "REFUND_NOT_ALLOWED_WINDOW");
        // Window (before paidAt) wins over progress even when progress is also disqualifying.
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, PAID_AT.minusMillis(1), 4, 20),
                "REFUND_NOT_ALLOWED_WINDOW");
    }

    @Test
    void windowWinsOverProgress() {
        assertDenied(ctx(OrderStatus.PAID, PAID_AT, DEADLINE.plusMillis(1), 4, 20),
                "REFUND_NOT_ALLOWED_WINDOW");
    }

    @Test
    void leapYearUsesExactP7D() {
        Instant paid = Instant.parse("2028-02-22T10:00:00.000Z");
        Instant deadline = Instant.parse("2028-02-29T10:00:00.000Z");
        assertAllowed(ctx(OrderStatus.PAID, paid, deadline, 3, 20));
        assertDenied(ctx(OrderStatus.PAID, paid, deadline.plusMillis(1), 3, 20),
                "REFUND_NOT_ALLOWED_WINDOW");
    }

    @Test
    void nullContextIsDenied() {
        RefundDecision d = RefundEligibilityPolicy.evaluate(null);
        assertFalse(d.eligible());
        assertEquals("FULL_PAID_AMOUNT", d.refundAmountType());
    }
}
