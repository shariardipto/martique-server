import type { Gateway, OrderDoc, PaymentDoc } from "../types.js";

/** What a gateway says about a payment, after we asked it directly. */
export interface GatewayAnswer {
  state: "paid" | "failed" | "cancelled" | "open";
  amount: number;
  currency: string;
  reference?: string;
  method?: string;
  result: string;
  risk?: string;
}

/** Both gateways offer the same two actions, so checkout never cares which one is used. */
export interface PaymentGateway {
  ready: () => boolean;
  /** Opens a payment page and returns its address. */
  open: (payment: PaymentDoc, order: OrderDoc) => Promise<{ url: string; ref?: string }>;
  /** Asks the gateway what really happened. */
  check: (payment: PaymentDoc) => Promise<GatewayAnswer>;
}

export type Gateways = Record<Gateway, PaymentGateway>;
