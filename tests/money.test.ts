import { describe, expect, it } from "vitest";
import { filterToUsd, fromUsd, splitSale } from "../src/lib/money.js";

describe("money", () => {
  it("rounds taka to whole taka and leaves dollars alone", () => {
    expect(fromUsd(1999, "USD")).toBe(1999);
    expect(fromUsd(1999, "BDT", 122)).toBe(243_900);
  });

  it("splits every sale 10/90 without losing a cent", () => {
    for (const price of [1, 5, 99, 1999, 123_457]) {
      const { commissionUsd, netUsd } = splitSale(price);
      expect(commissionUsd + netUsd).toBe(price);
      expect(commissionUsd).toBe(Math.round(price * 0.1));
    }
  });

  it("finds a product when the filter equals its displayed taka price", () => {
    for (let cents = 100; cents < 10_000; cents += 7) {
      const taka = fromUsd(cents, "BDT", 122) / 100;
      expect(filterToUsd(taka, "BDT", "min", 122)).toBeLessThanOrEqual(cents);
      expect(filterToUsd(taka, "BDT", "max", 122)).toBeGreaterThanOrEqual(cents);
    }
  });
});
