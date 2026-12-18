package com.eduplatform.order.domain.statemachine;

import com.eduplatform.order.domain.enums.OrderEvent;
import com.eduplatform.order.domain.enums.OrderStatus;
import com.eduplatform.order.domain.exception.OrderStateTransitionInvalidException;

import java.util.EnumMap;
import java.util.Map;

/**
 * Static order state × event legality per spec table 11.2.
 * Pure: business guards (time, amount, progress, idempotency) are the caller's responsibility.
 * No IO, no Spring, no system clock, no side effects.
 */
public final class OrderStateMachine {

    private static final Map<OrderStatus, Map<OrderEvent, OrderStatus>> TRANSITIONS = buildTransitions();

    private OrderStateMachine() {
    }

    /**
     * @return the statically legal target status
     * @throws OrderStateTransitionInvalidException if the pair is not in table 11.2
     */
    public static OrderStatus transit(OrderStatus current, OrderEvent event) {
        if (current == null || event == null) {
            throw new OrderStateTransitionInvalidException(current, event);
        }
        OrderStatus next = TRANSITIONS.getOrDefault(current, Map.of()).get(event);
        if (next == null) {
            throw new OrderStateTransitionInvalidException(current, event);
        }
        return next;
    }

    private static Map<OrderStatus, Map<OrderEvent, OrderStatus>> buildTransitions() {
        Map<OrderStatus, Map<OrderEvent, OrderStatus>> table = new EnumMap<>(OrderStatus.class);

        // PENDING_PAYMENT
        put(table, OrderStatus.PENDING_PAYMENT, OrderEvent.CREATE_PAYMENT, OrderStatus.PENDING_PAYMENT);
        put(table, OrderStatus.PENDING_PAYMENT, OrderEvent.CANCEL, OrderStatus.CANCELLED);
        put(table, OrderStatus.PENDING_PAYMENT, OrderEvent.EXPIRE, OrderStatus.CLOSED);
        put(table, OrderStatus.PENDING_PAYMENT, OrderEvent.PAY_SUCCESS, OrderStatus.PAID);

        // CLOSED: valid late payment compensation; explicit no-op cancel (spec 10.4).
        put(table, OrderStatus.CLOSED, OrderEvent.PAY_SUCCESS, OrderStatus.PAID);
        put(table, OrderStatus.CLOSED, OrderEvent.CANCEL, OrderStatus.CLOSED);

        // CANCELLED: late successful payment is not illegal, order stays CANCELLED (spec 11.2, 10.4).
        put(table, OrderStatus.CANCELLED, OrderEvent.PAY_SUCCESS, OrderStatus.CANCELLED);
        put(table, OrderStatus.CANCELLED, OrderEvent.CANCEL, OrderStatus.CANCELLED);

        // PAID: duplicate successful payment keeps PAID (spec 10.4).
        put(table, OrderStatus.PAID, OrderEvent.PAY_SUCCESS, OrderStatus.PAID);
        put(table, OrderStatus.PAID, OrderEvent.REFUND_REQUEST, OrderStatus.REFUNDING);

        // REFUNDING
        put(table, OrderStatus.REFUNDING, OrderEvent.REFUND_SUCCESS, OrderStatus.REFUNDED);
        put(table, OrderStatus.REFUNDING, OrderEvent.REFUND_FAIL, OrderStatus.PAID);

        // REFUNDED, CANCELLED (other events), CLOSED (other events) have no legal transitions.

        Map<OrderStatus, Map<OrderEvent, OrderStatus>> frozen = new EnumMap<>(OrderStatus.class);
        for (Map.Entry<OrderStatus, Map<OrderEvent, OrderStatus>> e : table.entrySet()) {
            frozen.put(e.getKey(), Map.copyOf(e.getValue()));
        }
        return Map.copyOf(frozen);
    }

    private static void put(Map<OrderStatus, Map<OrderEvent, OrderStatus>> table,
                            OrderStatus status, OrderEvent event, OrderStatus next) {
        table.computeIfAbsent(status, s -> new EnumMap<>(OrderEvent.class)).put(event, next);
    }
}
