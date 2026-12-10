const priceFmt = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const countFmt = new Intl.NumberFormat("en-US");
const dateFmt = new Intl.DateTimeFormat("ar-SD-u-ca-gregory-nu-latn", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Africa/Khartoum",
});
const dayFmt = new Intl.DateTimeFormat("ar-SD-u-ca-gregory-nu-latn", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Africa/Khartoum",
});

/** 129900 -> "1,299.00" */
export function formatPrice(piasters: number) {
  return priceFmt.format(piasters / 100);
}

export function splitPrice(piasters: number) {
  const [whole, frac] = formatPrice(piasters).split(".");
  return { whole, frac: frac ?? "00" };
}

export function formatCount(n: number) {
  return countFmt.format(n);
}

export function formatDate(d: Date) {
  return dateFmt.format(d);
}

export function formatDay(d: Date) {
  return dayFmt.format(d);
}

export function discountPercent(price: number, listPrice?: number | null) {
  if (!listPrice || listPrice <= price) return 0;
  return Math.round((1 - price / listPrice) * 100);
}

/** Arabic plural for "منتج" based on count. */
export function itemsLabel(n: number) {
  if (n === 0) return "لا منتجات";
  if (n === 1) return "منتج واحد";
  if (n === 2) return "منتجان";
  if (n >= 3 && n <= 10) return `${n} منتجات`;
  return `${n} منتجاً`;
}

/* ------------------------------------------------------------------ *
 * Shipping, promos and status helpers.
 * These used to live in this file; the screens still import them here.
 * ------------------------------------------------------------------ */
export { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "@/lib/constants";

export type Promo = { type: "percent" | "shipping"; value: number; label: string };

/** Promo codes accepted at checkout. Add new codes here. */
export const PROMOS: Record<string, Promo> = {
  WELCOME10: { type: "percent", value: 10, label: "خصم 10% للعملاء الجدد" },
  FREESHIP: { type: "shipping", value: 0, label: "توصيل مجاني" },
};

export function orderStatusLabel(status: string) {
  switch (status) {
    case "pending":
      return "قيد المراجعة";
    case "processing":
      return "قيد التجهيز";
    case "shipped":
      return "تم الشحن";
    case "delivered":
      return "تم التوصيل";
    case "cancelled":
      return "ملغي";
    default:
      return status;
  }
}

export function orderStatusTone(status: string) {
  switch (status) {
    case "pending":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "processing":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "shipped":
      return "border-indigo-200 bg-indigo-50 text-indigo-700";
    case "delivered":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "cancelled":
      return "border-rose-200 bg-rose-50 text-rose-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-600";
  }
}

export function formatDateTime(d: Date | string) {
  const date = typeof d === "string" ? new Date(d) : d;
  const time = new Intl.DateTimeFormat("ar-SD-u-ca-gregory-nu-latn", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Khartoum",
  }).format(date);
  return `${formatDate(date)} — ${time}`;
}

export function timeAgo(d: Date | string) {
  const date = typeof d === "string" ? new Date(d) : d;
  const diff = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "الآن";
  if (minutes < 60) return `قبل ${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `قبل ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `قبل ${days} يوم`;
  const months = Math.floor(days / 30);
  if (months < 12) return `قبل ${months} شهر`;
  return `قبل ${Math.floor(months / 12)} سنة`;
}
