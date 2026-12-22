import { priceView } from "../../lib/money.js";
import type { ProductDoc } from "../../types.js";

/** What a product card needs. Safe for everyone. */
export const productCard = (product: ProductDoc) => ({
  id: product._id.toString(),
  slug: product.slug,
  name: product.name,
  shortDescription: product.shortDescription,
  thumbnail: product.thumbnail,
  category: { name: product.categoryName, slug: product.categorySlug },
  object: product.object,
  hue: product.theme.hue,
  seller: { name: product.sellerName, slug: product.sellerSlug },
  price: priceView(product.priceUsd, product.finalUsd),
  rating: { average: product.ratingAvg, count: product.ratingCount },
  totalSales: product.totalSales,
  fileType: product.file.type,
  createdAt: product.createdAt,
});

/** The product page. The storage key is left out on purpose. */
export const productDetail = (product: ProductDoc) => ({
  ...productCard(product),
  description: product.description,
  previews: product.previews,
  demoUrl: product.demoUrl || null,
  tags: product.tags,
  software: product.software,
  file: { type: product.file.type, size: product.file.size },
  updates: product.updates,
  updatedAt: product.updatedAt,
});

/** For the seller who owns it, and for admins. */
export const productForStaff = (product: ProductDoc) => ({
  ...productDetail(product),
  categoryId: product.categoryId.toString(),
  sellerId: product.sellerId.toString(),
  status: product.status,
  rejectionReason: product.rejectionReason ?? null,
  hidden: product.hidden ?? false,
  priceUsd: product.priceUsd,
  discountUsd: product.discountUsd,
  fileName: product.file.fileName,
});
