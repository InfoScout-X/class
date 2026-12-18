package com.eduplatform.order.domain.policy;

import com.eduplatform.order.domain.enums.PriceRule;

/**
 * Immutable price snapshot (spec 9.8.1). Written to the order at creation and never recomputed.
 *
 * @param priceRule       LIST or SALE
 * @param basePrice       selected base price in cents
 * @param vipRateBps      VIP rate applied
 * @param discountAmount  basePrice - payableAmount, always >= 0
 * @param payableAmount   final payable in cents, clamped to [1, basePrice]
 * @param currency        ISO-4217 code, always CNY
 */
public record PriceSnapshot(
        PriceRule priceRule,
        long basePrice,
        int vipRateBps,
        long discountAmount,
        long payableAmount,
        String currency) {

    public static final String CNY = "CNY";

    public PriceSnapshot {
        if (priceRule == null) throw new IllegalArgumentException("priceRule must not be null");
        if (basePrice < 1) throw new IllegalArgumentException("basePrice must be >= 1");
        if (vipRateBps < 5000 || vipRateBps > 10000) throw new IllegalArgumentException("vipRateBps out of range");
        if (payableAmount < 1 || payableAmount > basePrice) {
            throw new IllegalArgumentException("payableAmount must be within [1, basePrice]");
        }
        if (discountAmount != basePrice - payableAmount) {
            throw new IllegalArgumentException("discountAmount must equal basePrice - payableAmount");
        }
    }
}
