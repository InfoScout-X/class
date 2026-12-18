package com.eduplatform.order.domain.exception;

/** Arithmetic overflow during price calculation (maps to 500 INTERNAL_ERROR). */
public class AmountOverflowException extends RuntimeException {
    public AmountOverflowException(String message) {
        super(message);
    }

    public AmountOverflowException(String message, Throwable cause) {
        super(message, cause);
    }
}
