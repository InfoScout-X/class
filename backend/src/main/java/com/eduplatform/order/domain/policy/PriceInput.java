package com.eduplatform.order.domain.policy;

import java.time.Instant;

/**
 * Pure input for price calculation (spec 9.8.1). All times are supplied by the caller;
 * no system clock is read.
 *
 * @param listPrice   original price in cents, [100, 10_000_000]
 * @param salePrice   sale price in cents, [100, listPrice]
 * @param saleStartAt sale window start (inclusive), or null when unset
 * @param saleEndAt   sale window end (exclusive), or null when unset
 * @param now         current instant supplied by the caller
 * @param vipRateBps  VIP discount in basis points, [5000, 10000]
 */
public record PriceInput(
        long listPrice,
        long salePrice,
        Instant saleStartAt,
        Instant saleEndAt,
        Instant now,
        int vipRateBps) {
}
