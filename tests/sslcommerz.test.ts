import { afterEach, describe, expect, it, vi } from "vitest";
import type { PaymentDoc } from "../src/types.js";

vi.hoisted(() => {
  process.env.SSLCOMMERZ_STORE_ID = "test-store";
  process.env.SSLCOMMERZ_STORE_PASSWORD = "test-password";
});

const { sslcommerzGateway } = await import("../src/integrations/sslcommerz.js");

const payment = { transactionId: "TXN-1", amount: 174600, currency: "BDT" } as PaymentDoc;
const answers = (body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(body)));

/** The fields the sandbox really sends, with the empty ones left empty. */
const attempt = {
  status: "VALID", tran_id: "TXN-1", bank_tran_id: "BANK-1", card_type: "VISA-City Bank", risk_title: "Safe",
  amount: "1746.00", currency: "BDT", currency_type: "", currency_amount: "",
};

afterEach(() => vi.unstubAllGlobals());

describe("reading SSLCommerz's answer", () => {
  it("accepts a single payment sent as the answer itself", async () => {
    answers({ ...attempt, APIConnect: "DONE" });
    expect(await sslcommerzGateway.check(payment)).toEqual({
      state: "paid", amount: 174600, currency: "BDT", result: "VALID", reference: "BANK-1", method: "VISA-City Bank", risk: "Safe",
    });
  });

  it("finds the successful attempt in a list", async () => {
    answers({ APIConnect: "DONE", element: [{ ...attempt, status: "FAILED" }, { ...attempt, status: "VALIDATED" }] });
    expect(await sslcommerzGateway.check(payment)).toMatchObject({ state: "paid", amount: 174600, currency: "BDT" });
  });

  it("reports failed and cancelled payments", async () => {
    answers({ ...attempt, status: "FAILED" });
    expect((await sslcommerzGateway.check(payment)).state).toBe("failed");
    answers({ ...attempt, status: "CANCELLED" });
    expect((await sslcommerzGateway.check(payment)).state).toBe("cancelled");
  });

  it("never counts someone else's transaction or an empty answer as paid", async () => {
    answers({ ...attempt, tran_id: "TXN-2" });
    expect((await sslcommerzGateway.check(payment)).state).toBe("open");
    answers({ APIConnect: "DONE", no_of_trans_found: 0, element: [] });
    expect((await sslcommerzGateway.check(payment)).state).toBe("open");
  });
});
