package com.eduplatform.order.domain;

import com.eduplatform.order.domain.enums.PriceRule;
import com.eduplatform.order.domain.exception.AmountOverflowException;
import com.eduplatform.order.domain.exception.InvalidPriceConfigException;
import com.eduplatform.order.domain.policy.PriceCalculator;
import com.eduplatform.order.domain.policy.PriceInput;
import com.eduplatform.order.domain.policy.PriceSnapshot;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PriceCalculatorTest {

    private static final Instant T0 = Instant.parse("2026-12-17T02:30:00.000Z");
    private static final Instant SALE_START = Instant.parse("2026-12-01T00:00:00.000Z");
    private static final Instant SALE_END = Instant.parse("2027-01-01T00:00:00.000Z");

    private static PriceInput input(long list, long sale, int bps, Instant now) {
        return new PriceInput(list, sale, SALE_START, SALE_END, now, bps);
    }

    @Test
    void goldenSampleProDiscount() {
        PriceSnapshot s = PriceCalculator.calculate(input(29900, 19900, 9000, T0));
        assertEquals(PriceRule.SALE, s.priceRule());
        assertEquals(19900L, s.basePrice());
        assertEquals(1990L, s.discountAmount());
        assertEquals(17910L, s.payableAmount());
        assertEquals("CNY", s.currency());
        assertEquals(9000, s.vipRateBps());
    }

    @Test
    void goldenSampleNormalDiscount() {
        PriceSnapshot s = PriceCalculator.calculate(input(29900, 19900, 10000, T0));
        assertEquals(PriceRule.SALE, s.priceRule());
        assertEquals(19900L, s.basePrice());
        assertEquals(0L, s.discountAmount());
        assertEquals(19900L, s.payableAmount());
    }

    @ParameterizedTest
    @CsvSource({
            "2026-11-30T23:59:59.999Z, LIST, 29900, 26910",
            "2026-12-01T00:00:00.000Z, SALE, 19900, 17910",
            "2027-01-01T00:00:00.000Z, LIST, 29900, 26910"
    })
    void saleWindowBoundaries(String now, PriceRule rule, long base, long payable) {
        PriceSnapshot s = PriceCalculator.calculate(input(29900, 19900, 9000, Instant.parse(now)));
        assertEquals(rule, s.priceRule());
        assertEquals(base, s.basePrice());
        assertEquals(payable, s.payableAmount());
        assertEquals(base - payable, s.discountAmount());
    }

    @ParameterizedTest
    @CsvSource({"1005, 905", "1004, 904"})
    void roundingBoundary(long base, long payable) {
        PriceInput in = new PriceInput(base, base, null, null, T0, 9000);
        PriceSnapshot s = PriceCalculator.calculate(in);
        assertEquals(PriceRule.LIST, s.priceRule());
        assertEquals(payable, s.payableAmount());
        assertEquals(base - payable, s.discountAmount());
    }

    @Test
    void clampLowerBound() {
        // vipRateBps=5000 on the smallest valid base -> 50 rounds to 50, clamp keeps >= 1.
        PriceInput in = new PriceInput(100, 100, null, null, T0, 5000);
        PriceSnapshot s = PriceCalculator.calculate(in);
        assertEquals(50L, s.payableAmount());
        assertEquals(50L, s.discountAmount());
    }

    @Test
    void salePriceEqualsListStillSale() {
        PriceSnapshot s = PriceCalculator.calculate(new PriceInput(9900, 9900, SALE_START, SALE_END, T0, 10000));
        assertEquals(PriceRule.SALE, s.priceRule());
        assertEquals(9900L, s.payableAmount());
        assertEquals(0L, s.discountAmount());
    }

    @Test
    void saleHigherThanListIsRejected() {
        PriceInput in = new PriceInput(10000, 20000, SALE_START, SALE_END, T0, 9000);
        assertThrows(InvalidPriceConfigException.class, () -> PriceCalculator.calculate(in));
    }

    @Test
    void oneSidedSaleWindowIsRejected() {
        PriceInput missingEnd = new PriceInput(29900, 19900, SALE_START, null, T0, 9000);
        PriceInput missingStart = new PriceInput(29900, 19900, null, SALE_END, T0, 9000);
        assertThrows(InvalidPriceConfigException.class, () -> PriceCalculator.calculate(missingEnd));
        assertThrows(InvalidPriceConfigException.class, () -> PriceCalculator.calculate(missingStart));
    }

    @Test
    void reversedSaleWindowIsRejected() {
        PriceInput in = new PriceInput(29900, 19900, SALE_END, SALE_START, T0, 9000);
        assertThrows(InvalidPriceConfigException.class, () -> PriceCalculator.calculate(in));
    }

    @ParameterizedTest
    @CsvSource({
            "99, 19900, 9000",
            "10000001, 19900, 9000",
            "29900, 99, 9000",
            "29900, 30000, 9000",
            "29900, 19900, 4999",
            "29900, 19900, 10001"
    })
    void outOfRangeConfigIsRejected(long list, long sale, int bps) {
        PriceInput in = new PriceInput(list, sale, SALE_START, SALE_END, T0, bps);
        assertThrows(InvalidPriceConfigException.class, () -> PriceCalculator.calculate(in));
    }

    @Test
    void nullInputIsRejected() {
        assertThrows(InvalidPriceConfigException.class, () -> PriceCalculator.calculate(null));
    }

    @Test
    void multiplicationOverflowThrowsAmountOverflow() throws Exception {
        // Valid configuration cannot overflow; exercise the package-private multiplyExact guard
        // via reflection because this test lives in the parent domain package.
        Method method = PriceCalculator.class.getDeclaredMethod("applyVipDiscount", long.class, int.class);
        method.setAccessible(true);
        InvocationTargetException thrown = assertThrows(InvocationTargetException.class,
                () -> method.invoke(null, Long.MAX_VALUE, 2));
        assertInstanceOf(AmountOverflowException.class, thrown.getCause());
    }
}
