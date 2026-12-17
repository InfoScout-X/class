package com.eduplatform.order.domain.enums;

/** VIP level and its basis-point discount rate (spec 8.2, table 10-2). */
public enum VipLevel {
    NORMAL(10000),
    PRO(9000);

    private final int rateBps;

    VipLevel(int rateBps) {
        this.rateBps = rateBps;
    }

    public int rateBps() {
        return rateBps;
    }
}
