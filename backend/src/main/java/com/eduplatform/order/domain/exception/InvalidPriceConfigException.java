package com.eduplatform.order.domain.exception;

/** Invalid price configuration: bad ranges, sale window, or VIP rate (maps to 422 COURSE_INVALID_CONFIG). */
public class InvalidPriceConfigException extends RuntimeException {
    public InvalidPriceConfigException(String message) {
        super(message);
    }
}
