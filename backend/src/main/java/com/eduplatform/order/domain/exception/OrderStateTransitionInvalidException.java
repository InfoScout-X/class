package com.eduplatform.order.domain.exception;

import com.eduplatform.order.domain.enums.OrderEvent;
import com.eduplatform.order.domain.enums.OrderStatus;

/** Thrown when a state × event pair is not statically legal (maps to 409 ORDER_STATE_TRANSITION_INVALID). */
public class OrderStateTransitionInvalidException extends RuntimeException {
    private final OrderStatus current;
    private final OrderEvent event;

    public OrderStateTransitionInvalidException(OrderStatus current, OrderEvent event) {
        super("Invalid order state transition: current=" + current + ", event=" + event);
        this.current = current;
        this.event = event;
    }

    public OrderStatus current() {
        return current;
    }

    public OrderEvent event() {
        return event;
    }
}
