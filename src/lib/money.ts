import { env } from "../config/env.js";
import type { Currency, Gateway, Region } from "../types.js";

/** Martique keeps 10% of every sale and the seller earns the rest. */
export const COMMISSION_RATE = 0.1;

export const currencyFor = (region: Region): Currency => (region === "BD" ? "BDT" : "USD");
export const gatewayFor = (region: Region): Gateway => (region === "BD" ? "sslcommerz" : "stripe");

/** US cents to the smallest unit of `currency`. Taka is rounded to a whole taka. */
export function fromUsd(cents: number, currency: Currency, rate = env.USD_BDT_RATE): number {
  return currency === "USD" ? cents : Math.round((cents * rate) / 100) * 100;
}

/** A price typed into a filter (dollars or taka) as US cents. */
export function filterToUsd(
  amount: number,
  currency: Currency,
  edge: "min" | "max",
  rate = env.USD_BDT_RATE,
): number {
  const cents = currency === "USD" ? amount * 100 : (amount * 100) / rate;
  // Half a taka of slack: shown prices are rounded, so an exact match must still count.
  const slack = currency === "USD" ? 0 : 50 / rate;
  return edge === "min" ? Math.ceil(cents - slack) : Math.floor(cents + slack);
}

export function splitSale(finalUsd: number) {
  const commissionUsd = Math.round(finalUsd * COMMISSION_RATE);
  return { commissionUsd, netUsd: finalUsd - commissionUsd };
}

/** Both currencies, so cached pages stay correct for every visitor. */
export function priceView(priceUsd: number, finalUsd: number) {
  const view = (currency: Currency) => ({
    list: fromUsd(priceUsd, currency),
    final: fromUsd(finalUsd, currency),
  });
  return { USD: view("USD"), BDT: view("BDT") };
}

/** One amount in both currencies, for dashboards. */
export const moneyView = (cents: number) => ({ USD: fromUsd(cents, "USD"), BDT: fromUsd(cents, "BDT") });
