package com.eduplatform.order.domain;

import com.eduplatform.order.domain.enums.OrderEvent;
import com.eduplatform.order.domain.enums.OrderStatus;
import com.eduplatform.order.domain.exception.OrderStateTransitionInvalidException;
import com.eduplatform.order.domain.statemachine.OrderStateMachine;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class OrderStateMachineTest {

    @ParameterizedTest(name = "{0} + {1} -> {2}")
    @CsvSource({
            "PENDING_PAYMENT, CREATE_PAYMENT, PENDING_PAYMENT",
            "PENDING_PAYMENT, CANCEL, CANCELLED",
            "PENDING_PAYMENT, EXPIRE, CLOSED",
            "PENDING_PAYMENT, PAY_SUCCESS, PAID",
            "CLOSED, PAY_SUCCESS, PAID",
            "CLOSED, CANCEL, CLOSED",
            "CANCELLED, PAY_SUCCESS, CANCELLED",
            "CANCELLED, CANCEL, CANCELLED",
            "PAID, PAY_SUCCESS, PAID",
            "PAID, REFUND_REQUEST, REFUNDING",
            "REFUNDING, REFUND_SUCCESS, REFUNDED",
            "REFUNDING, REFUND_FAIL, PAID"
    })
    void legalTransitions(OrderStatus current, OrderEvent event, OrderStatus expected) {
        assertEquals(expected, OrderStateMachine.transit(current, event));
    }

    @ParameterizedTest(name = "{0} + {1} is illegal")
    @CsvSource({
            "PENDING_PAYMENT, REFUND_REQUEST",
            "PENDING_PAYMENT, REFUND_SUCCESS",
            "PENDING_PAYMENT, REFUND_FAIL",
            "PAID, CANCEL",
            "PAID, EXPIRE",
            "PAID, CREATE_PAYMENT",
            "PAID, REFUND_SUCCESS",
            "PAID, REFUND_FAIL",
            "CANCELLED, EXPIRE",
            "CANCELLED, REFUND_REQUEST",
            "CANCELLED, REFUND_SUCCESS",
            "CANCELLED, CREATE_PAYMENT",
            "CLOSED, EXPIRE",
            "CLOSED, REFUND_REQUEST",
            "CLOSED, REFUND_SUCCESS",
            "CLOSED, CREATE_PAYMENT",
            "REFUNDING, PAY_SUCCESS",
            "REFUNDING, CANCEL",
            "REFUNDING, EXPIRE",
            "REFUNDING, CREATE_PAYMENT",
            "REFUNDING, REFUND_REQUEST",
            "REFUNDED, REFUND_REQUEST",
            "REFUNDED, PAY_SUCCESS",
            "REFUNDED, CANCEL",
            "REFUNDED, EXPIRE",
            "REFUNDED, REFUND_SUCCESS",
            "REFUNDED, REFUND_FAIL",
            "REFUNDED, CREATE_PAYMENT"
    })
    void illegalTransitionsThrow(OrderStatus current, OrderEvent event) {
        OrderStateTransitionInvalidException ex = assertThrows(OrderStateTransitionInvalidException.class,
                () -> OrderStateMachine.transit(current, event));
        assertEquals(current, ex.current());
        assertEquals(event, ex.event());
    }

    @Test
    void nullArgumentsThrow() {
        assertThrows(OrderStateTransitionInvalidException.class,
                () -> OrderStateMachine.transit(null, OrderEvent.CANCEL));
        assertThrows(OrderStateTransitionInvalidException.class,
                () -> OrderStateMachine.transit(OrderStatus.PAID, null));
    }

    @Test
    void everyStatusHasDeterministicOutcomeForEveryEvent() {
        // Guard against unhandled combinations: any (status, event) either returns a status or throws
        // the typed exception; nothing else (e.g. NPE) is acceptable.
        for (OrderStatus status : OrderStatus.values()) {
            for (OrderEvent event : OrderEvent.values()) {
                try {
                    OrderStatus next = OrderStateMachine.transit(status, event);
                    assertEquals(true, next != null);
                } catch (OrderStateTransitionInvalidException expected) {
                    assertEquals(status, expected.current());
                    assertEquals(event, expected.event());
                }
            }
        }
    }
}
