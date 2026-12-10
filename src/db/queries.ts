import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  cartItems,
  categories,
  orderItems,
  orders,
  products,
  reviews,
  users,
  wishlistItems,
} from "@/db/schema";
import { FREE_SHIPPING_THRESHOLD, PROMOS, SHIPPING_FEE } from "@/lib/format";
import { ensureSeeded } from "@/lib/seed";

/** Fields every product card on the site needs. */
const productColumns = {
  id: products.id,
  slug: products.slug,
  title: products.title,
  brand: products.brand,
  price: products.price,
  listPrice: products.listPrice,
  images: products.images,
  ratingAvg: products.ratingAvg,
  ratingCount: products.ratingCount,
  stock: products.stock,
  express: products.express,
  isDeal: products.isDeal,
};

export type ProductListItem = {
  id: number;
  slug: string;
  title: string;
  brand: string;
  price: number;
  listPrice: number | null;
  images: string[];
  ratingAvg: number;
  ratingCount: number;
  stock: number;
  express: boolean;
  isDeal: boolean;
};

export interface ProductFilter {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  featured?: boolean;
  inStock?: boolean;
  sort?: string;
  limit?: number;
  offset?: number;
  excludeId?: number;
}

function buildConditions(filter: ProductFilter): SQL[] {
  const conditions: SQL[] = [eq(products.active, true)];
  const q = filter.q?.trim();
  if (q) {
    const like = `%${q}%`;
    conditions.push(
      or(
        ilike(products.title, like),
        ilike(products.brand, like),
        ilike(products.description, like),
      )!,
    );
  }
  if (filter.category) conditions.push(eq(categories.slug, filter.category));
  if (filter.brand) conditions.push(eq(products.brand, filter.brand));
  if (typeof filter.minPrice === "number") conditions.push(gte(products.price, filter.minPrice));
  if (typeof filter.maxPrice === "number") conditions.push(lte(products.price, filter.maxPrice));
  if (typeof filter.minRating === "number") {
    conditions.push(gte(products.ratingAvg, filter.minRating));
  }
  if (filter.featured) conditions.push(eq(products.isDeal, true));
  if (filter.inStock) conditions.push(sql`${products.stock} > 0`);
  if (filter.excludeId) conditions.push(sql`${products.id} <> ${filter.excludeId}`);
  return conditions;
}

function buildOrderBy(sort?: string) {
  switch (sort) {
    case "price-asc":
      return [asc(products.price)];
    case "price-desc":
      return [desc(products.price)];
    case "rating":
      return [desc(products.ratingAvg), desc(products.ratingCount)];
    case "newest":
      return [desc(products.createdAt)];
    case "bestselling":
      return [desc(products.soldCount)];
    case "discount":
      return [
        sql`case when ${products.listPrice} is null then 0 else (${products.listPrice}::real - ${products.price}) / ${products.listPrice} end desc`,
      ];
    default:
      return [desc(products.isDeal), desc(products.soldCount)];
  }
}

export async function searchProducts(filter: ProductFilter = {}) {
  await ensureSeeded();
  const conditions = buildConditions(filter);
  const where = and(...conditions);
  const limit = filter.limit ?? 12;
  const offset = filter.offset ?? 0;

  const rows = await db
    .select(productColumns)
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(where)
    .orderBy(...buildOrderBy(filter.sort))
    .limit(limit)
    .offset(offset);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(where);

  return { items: rows as ProductListItem[], total: count };
}

export async function listCategories() {
  await ensureSeeded();
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      tagline: categories.tagline,
      image: categories.image,
      count: sql<number>`(select count(*)::int from products where products.category_id = ${categories.id} and products.active = true)`,
    })
    .from(categories)
    .orderBy(asc(categories.sort), asc(categories.id));
}

export async function listBrands(category?: string) {
  await ensureSeeded();
  const conditions: SQL[] = [eq(products.active, true)];
  if (category) conditions.push(eq(categories.slug, category));
  const rows = await db
    .selectDistinct({ brand: products.brand })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(and(...conditions));
  return rows
    .map((row) => row.brand)
    .filter((brand): brand is string => Boolean(brand))
    .sort((a, b) => a.localeCompare(b, "ar"));
}

export async function getProductById(id: number) {
  await ensureSeeded();
  const rows = await db
    .select({ product: products, categoryName: categories.name, categorySlug: categories.slug })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(products.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return { ...row.product, categoryName: row.categoryName, categorySlug: row.categorySlug };
}

export async function listReviews(productId: number) {
  await ensureSeeded();
  return db
    .select({
      id: reviews.id,
      userId: reviews.userId,
      author: users.name,
      rating: reviews.rating,
      title: reviews.title,
      body: reviews.body,
      verified: sql<boolean>`exists (
        select 1 from order_items oi
        inner join orders o on o.id = oi.order_id
        where oi.product_id = ${reviews.productId}
          and o.user_id = ${reviews.userId}
          and o.status <> 'cancelled'
      )`,
      createdAt: reviews.createdAt,
    })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.userId))
    .where(eq(reviews.productId, productId))
    .orderBy(desc(reviews.createdAt))
    .limit(60);
}

export interface CartLine {
  id: number;
  productId: number;
  slug: string;
  title: string;
  brand: string;
  image: string;
  price: number;
  listPrice: number | null;
  stock: number;
  quantity: number;
}

export async function getCart(sessionId: string | null): Promise<{
  items: CartLine[];
  count: number;
  subtotal: number;
}> {
  await ensureSeeded();
  if (!sessionId) return { items: [], count: 0, subtotal: 0 };
  const rows = await db
    .select({
      id: cartItems.id,
      productId: products.id,
      slug: products.slug,
      title: products.title,
      brand: products.brand,
      images: products.images,
      price: products.price,
      listPrice: products.listPrice,
      stock: products.stock,
      quantity: cartItems.quantity,
    })
    .from(cartItems)
    .innerJoin(products, eq(products.id, cartItems.productId))
    .where(eq(cartItems.ownerKey, sessionId))
    .orderBy(asc(cartItems.id));

  const items: CartLine[] = rows.map((row) => ({
    id: row.id,
    productId: row.productId,
    slug: row.slug,
    title: row.title,
    brand: row.brand,
    image: row.images[0] ?? "",
    price: row.price,
    listPrice: row.listPrice,
    stock: row.stock,
    quantity: row.quantity,
  }));

  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
  };
}

export async function getWishlist(sessionId: string | null): Promise<ProductListItem[]> {
  await ensureSeeded();
  const userId = sessionId?.startsWith("u:") ? Number(sessionId.slice(2)) : NaN;
  if (!Number.isInteger(userId) || userId <= 0) return [];
  const rows = await db
    .select(productColumns)
    .from(wishlistItems)
    .innerJoin(products, eq(products.id, wishlistItems.productId))
    .where(eq(wishlistItems.userId, userId))
    .orderBy(desc(wishlistItems.createdAt));
  return rows as ProductListItem[];
}

export function computeTotals(subtotal: number, promoCode?: string | null) {
  const baseShipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const promo = promoCode ? PROMOS[promoCode.trim().toUpperCase()] : undefined;
  const discount = promo?.type === "percent" ? Math.round((subtotal * promo.value) / 100) : 0;
  const shipping = promo?.type === "shipping" ? 0 : baseShipping;
  return {
    subtotal,
    shipping,
    discount,
    total: Math.max(0, subtotal - discount + shipping),
    promoValid: Boolean(promo),
    promoLabel: promo?.label ?? null,
  };
}

export async function getOrderWithItems(orderId: number) {
  await ensureSeeded();
  const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (rows.length === 0) return null;
  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .orderBy(asc(orderItems.id));
  return { order: rows[0], items };
}

/** Orders in the shape the admin table renders. */
export async function listAllOrders(limit = 50) {
  await ensureSeeded();
  const rows = await db.select().from(orders).orderBy(desc(orders.id)).limit(limit);
  const ids = rows.map((row) => row.id);
  const items = ids.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, ids))
    : [];
  return rows.map((order) => ({
    id: order.id,
    reference: order.number,
    fullName: order.shipName,
    phone: order.shipPhone,
    city: order.shipCity,
    email: null as string | null,
    total: order.total,
    paymentMethod: order.paymentMethod,
    status: order.status,
    createdAt: order.createdAt,
    itemCount: items
      .filter((item) => item.orderId === order.id)
      .reduce((sum, item) => sum + item.quantity, 0),
  }));
}

export async function getAdminStats() {
  await ensureSeeded();
  const [orderAgg] = await db
    .select({
      ordersCount: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(total), 0)::float`,
      items: sql<number>`coalesce(sum(subtotal), 0)::float`,
    })
    .from(orders);

  const [productAgg] = await db
    .select({
      productsCount: sql<number>`count(*)::int`,
      lowStock: sql<number>`count(*) filter (where stock < 20)::int`,
      outOfStock: sql<number>`count(*) filter (where stock = 0)::int`,
    })
    .from(products);

  const [customerAgg] = await db
    .select({
      customers: sql<number>`count(*)::int`,
      admins: sql<number>`count(*) filter (where role = 'admin')::int`,
    })
    .from(users);

  const [reviewAgg] = await db.select({ total: sql<number>`count(*)::int` }).from(reviews);

  const statusRows = await db
    .select({ status: orders.status, count: sql<number>`count(*)::int` })
    .from(orders)
    .groupBy(orders.status);

  const topProducts = await db
    .select({
      id: products.id,
      title: products.title,
      slug: products.slug,
      sold: products.soldCount,
      stock: products.stock,
      price: products.price,
      images: products.images,
    })
    .from(products)
    .orderBy(desc(products.soldCount))
    .limit(6);

  return {
    ...orderAgg,
    ...productAgg,
    ...customerAgg,
    reviewsCount: reviewAgg?.total ?? 0,
    statusRows,
    topProducts,
  };
}

export async function updateOrderStatus(orderId: number, status: string) {
  await ensureSeeded();
  const [row] = await db
    .update(orders)
    .set({ status })
    .where(eq(orders.id, orderId))
    .returning();
  return row ?? null;
}

export async function listProductsAdmin(
  filter: { q?: string; limit?: number; offset?: number } = {},
) {
  await ensureSeeded();
  const conditions: SQL[] = [];
  if (filter.q) {
    const like = `%${filter.q}%`;
    conditions.push(or(ilike(products.title, like), ilike(products.brand, like))!);
  }
  return db
    .select({
      ...productColumns,
      description: products.description,
      features: products.features,
      specs: products.specs,
      categoryId: products.categoryId,
      categorySlug: categories.slug,
      categoryName: categories.name,
      active: products.active,
      createdAt: products.createdAt,
    })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(products.id))
    .limit(filter.limit ?? 200)
    .offset(filter.offset ?? 0);
}
