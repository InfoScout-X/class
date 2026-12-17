package com.eduplatform.order.domain.enums;

/** Order lifecycle status (spec 8.2). */
public enum OrderStatus {
    PENDING_PAYMENT,
    PAID,
    CANCELLED,
    CLOSED,
    REFUNDING,
    REFUNDED
}
