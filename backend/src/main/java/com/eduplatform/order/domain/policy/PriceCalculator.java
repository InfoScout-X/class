package com.eduplatform.order.domain.policy;

import com.eduplatform.order.domain.enums.PriceRule;
import com.eduplatform.order.domain.exception.AmountOverflowException;
import com.eduplatform.order.domain.exception.InvalidPriceConfigException;

/**
 * Pure price calculation per spec tables 10-1 / 10-2 / 10-3.
 * No IO, no Spring, no system clock, no floating point, no double rounding.
 */
public final class PriceCalculator {

    private static final long MIN_PRICE = 100L;
    private static final long MAX_PRICE = 10_000_000L;
    private static final int MIN_VIP_RATE_BPS = 5000;
    private static final int MAX_VIP_RATE_BPS = 10000;

    private PriceCalculator() {
    }

    /**
     * Selects the base price, applies the VIP basis-point discount with a single HALF_UP
     * rounding, clamps to [1, basePrice], and derives the discount.
     *
     * @param input caller-supplied prices, sale window, now, and VIP rate
     * @return immutable price snapshot
     * @throws InvalidPriceConfigException if any configuration value is out of range
     * @throws AmountOverflowException     if the basis-point multiplication overflows
     */
    public static PriceSnapshot calculate(PriceInput input) {
        if (input == null) throw new InvalidPriceConfigException("input must not be null");

        validateConfig(input);

        PriceRule rule = isSaleActive(input) ? PriceRule.SALE : PriceRule.LIST;
        long basePrice = rule == PriceRule.SALE ? input.salePrice() : input.listPrice();

        long payable = applyVipDiscount(basePrice, input.vipRateBps());

        long discount = basePrice - payable;
        return new PriceSnapshot(rule, basePrice, input.vipRateBps(), discount, payable, PriceSnapshot.CNY);
    }

    /**
     * Step 3 of spec 10-3: VIP multiply with overflow guard, one HALF_UP rounding,
     * then a single clamp to [1, basePrice]. Package-visible for focused overflow tests.
     */
    static long applyVipDiscount(long basePrice, int vipRateBps) {
        final long raw;
        try {
            raw = Math.multiplyExact(basePrice, vipRateBps);
        } catch (ArithmeticException e) {
            throw new AmountOverflowException("price calculation overflow", e);
        }
        long payable = (raw + 5000L) / 10000L;
        return Math.min(basePrice, Math.max(1L, payable));
    }

    /** Rejects dirty config before any calculation (spec 10-1 order 3, 10-3 step 1). */
    private static void validateConfig(PriceInput input) {
        if (input.listPrice() < MIN_PRICE || input.listPrice() > MAX_PRICE) {
            throw new InvalidPriceConfigException("listPrice out of range");
        }
        if (input.salePrice() < MIN_PRICE || input.salePrice() > input.listPrice()) {
            throw new InvalidPriceConfigException("salePrice must be <= listPrice");
        }
        boolean startNull = input.saleStartAt() == null;
        boolean endNull = input.saleEndAt() == null;
        if (startNull != endNull) {
            throw new InvalidPriceConfigException("sale window must be both null or both set");
        }
        if (!startNull && !input.saleStartAt().isBefore(input.saleEndAt())) {
            throw new InvalidPriceConfigException("saleStartAt must be < saleEndAt");
        }
        if (input.vipRateBps() < MIN_VIP_RATE_BPS || input.vipRateBps() > MAX_VIP_RATE_BPS) {
            throw new InvalidPriceConfigException("vipRateBps out of range");
        }
    }

    /** Left-closed, right-open sale window: start <= now < end (spec 8.3, 10-1). now is supplied by the caller. */
    private static boolean isSaleActive(PriceInput input) {
        return input.saleStartAt() != null
                && !input.saleStartAt().isAfter(input.now())
                && input.now().isBefore(input.saleEndAt());
    }
}
