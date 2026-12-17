package com.eduplatform.order.domain.policy;

import com.eduplatform.order.domain.enums.OrderStatus;

import java.time.Instant;

/**
 * Pure input for refund eligibility evaluation (spec 9.8.2). Times are supplied by the caller.
 *
 * @param orderStatus       current order status
 * @param paidAt            payment instant, may be null only for unpaid orders
 * @param now               current instant supplied by the caller
 * @param completedLessons  completed lesson count, >= 0
 * @param totalLessons      total lesson count, >= 0
 */
public record RefundContext(
        OrderStatus orderStatus,
        Instant paidAt,
        Instant now,
        int completedLessons,
        int totalLessons) {
}
