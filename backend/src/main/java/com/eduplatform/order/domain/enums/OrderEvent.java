package com.eduplatform.order.domain.enums;

/** Events accepted by the order state machine (spec 9.8.4, table 11.2). */
public enum OrderEvent {
    CREATE_PAYMENT,
    CANCEL,
    EXPIRE,
    PAY_SUCCESS,
    REFUND_REQUEST,
    REFUND_SUCCESS,
    REFUND_FAIL
}
