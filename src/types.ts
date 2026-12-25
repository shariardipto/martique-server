import type { ObjectId } from "mongodb";

export type Role = "buyer" | "seller" | "admin";
export type AccountStatus = "active" | "blocked";
export type ReviewState = "pending" | "approved" | "rejected";
export type ProductStatus = ReviewState | "archived";
export type Region = "BD" | "INTL";
export type Currency = "BDT" | "USD";
export type Gateway = "stripe" | "sslcommerz";
export type PaymentStatus = "initiated" | "paid" | "failed" | "cancelled";
export type OrderPaymentStatus = "unpaid" | "paid" | "failed" | "cancelled";
export type OrderStatus = "pending" | "completed" | "failed" | "cancelled";

export interface SavedProduct {
  productId: ObjectId;
  addedAt: Date;
}

export interface UserDoc {
  _id: ObjectId;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  phone?: string | null;
  bio?: string | null;
  role: Role;
  status: AccountStatus;
  cart?: SavedProduct[];
  wishlist?: SavedProduct[];
  recentlyViewed?: ObjectId[];
  sellerApplication?: {
    storeName: string;
    storeDescription: string;
    portfolioUrl?: string;
    focus?: string;
    status: ReviewState;
    reason?: string;
    submittedAt: Date;
    decidedAt?: Date;
  };
  store?: {
    slug: string;
    name: string;
    description: string;
    links?: { website?: string; x?: string; dribbble?: string; github?: string };
    contactEmail?: string;
    verified: boolean;
  };
  verification?: {
    legalName: string;
    country: string;
    proofUrl: string;
    note?: string;
    status: ReviewState;
    reason?: string;
    submittedAt: Date;
    decidedAt?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

/** What is in "Featured products" or "Featured creators" on the home page. There's at most one of each. */
export interface HomeChoice {
  _id: "products" | "creators";
  /** `auto`: the numbers decide. `manual`: what an admin picked. */
  mode: "auto" | "manual";
  /** The picked products or shops, in the order of the home page. They stay here while the mode is `auto`. */
  slugs: string[];
  changedBy: string;
  changedAt: Date;
}

export interface Coupon {
  code: string;
  percent: number;
  expiresAt: Date;
  usageLimit: number;
  usedCount: number;
  active: boolean;
  createdAt: Date;
}

export interface CategoryDoc {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  active: boolean;
  hue: number;
  object: string;
  order: number;
  coupons: Coupon[];
  createdAt: Date;
}

export interface ProductDoc {
  _id: ObjectId;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  sellerId: ObjectId;
  sellerName: string;
  sellerSlug: string;
  categoryId: ObjectId;
  categoryName: string;
  categorySlug: string;
  object: string;
  tags: string[];
  software: string[];
  /** All prices are whole US cents. */
  priceUsd: number;
  discountUsd: number | null;
  finalUsd: number;
  thumbnail: string;
  previews: string[];
  demoUrl?: string;
  /** `storageKey` is private and must never leave the API. */
  file: { storageKey: string; fileName: string; type: string; size: number };
  theme: { hue: number };
  status: ProductStatus;
  rejectionReason?: string;
  /** The seller is blocked or no longer a seller, so nothing of theirs is on sale. */
  hidden?: boolean;
  totalSales: number;
  ratingAvg: number;
  ratingCount: number;
  updates: { version: string; note: string; date: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  productId: ObjectId;
  name: string;
  slug: string;
  thumbnail: string;
  sellerId: ObjectId;
  sellerName: string;
  quantity: 1;
  listUsd: number;
  discountUsd: number;
  finalUsd: number;
  commissionUsd: number;
  netUsd: number;
  downloadCount: number;
  lastDownloadedAt?: Date;
}

export interface OrderDoc {
  _id: ObjectId;
  orderNo: string;
  buyer: { id: ObjectId; name: string; email: string };
  items: OrderItem[];
  currency: Currency;
  fxRate: number;
  /** Whole minor units of `currency`. */
  subtotal: number;
  discount: number;
  total: number;
  totalUsd: number;
  couponCode?: string;
  paymentStatus: OrderPaymentStatus;
  orderStatus: OrderStatus;
  paidAt?: Date;
  createdAt: Date;
}

export interface PaymentDoc {
  _id: ObjectId;
  transactionId: string;
  orderId: ObjectId;
  orderNo: string;
  buyer: { id: ObjectId; name: string; email: string };
  gateway: Gateway;
  /** Stripe session ID, used to look the payment up again. */
  gatewayRef?: string;
  amount: number;
  currency: Currency;
  status: PaymentStatus;
  /** Safe subset only. Never card details. */
  validation?: { reference?: string; method?: string; result: string; risk?: string };
  validatedAt?: Date;
  createdAt: Date;
}

export interface ReviewDoc {
  _id: ObjectId;
  productId: ObjectId;
  productName: string;
  productSlug: string;
  sellerId: ObjectId;
  orderId: ObjectId;
  buyerId: ObjectId;
  buyerName: string;
  buyerImage?: string | null;
  rating: number;
  comment: string;
  removed: boolean;
  moderationReason?: string;
  createdAt: Date;
  updatedAt: Date;
}
