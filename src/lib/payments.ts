/**
 * Sudanese payment channels.
 *
 * Fill in `account` and `accountName` for every channel the store uses. A
 * channel with an empty account still appears in checkout, but the customer is
 * told to contact the store for the transfer details.
 */
export type PayKind = "bank" | "wallet";
export type PayMethod = "cod" | "bank" | "wallet";

export type PayChannel = {
  id: string;
  name: string;
  kind: PayKind;
  account: string;
  accountName: string;
};

/** WhatsApp number shown when a channel has no account yet, e.g. "249912345678". */
export const STORE_WHATSAPP = "";

export const PAYMENT_CHANNELS: PayChannel[] = [
  { id: "bankak", name: "بنك الخرطوم (بنكك)", kind: "bank", account: "", accountName: "" },
  { id: "faisal", name: "بنك فيصل الإسلامي", kind: "bank", account: "", accountName: "" },
  { id: "ahli", name: "البنك الأهلي السوداني", kind: "bank", account: "", accountName: "" },
  { id: "omdurman", name: "بنك أم درمان الوطني", kind: "bank", account: "", accountName: "" },
  { id: "jazeera", name: "بنك الجزيرة السوداني", kind: "bank", account: "", accountName: "" },
  { id: "nile", name: "بنك النيل", kind: "bank", account: "", accountName: "" },
  { id: "baraka", name: "بنك البركة السوداني", kind: "bank", account: "", accountName: "" },
  { id: "saudisudanese", name: "البنك السعودي السوداني", kind: "bank", account: "", accountName: "" },
  { id: "savings", name: "بنك الادخار والتنمية الاجتماعية", kind: "bank", account: "", accountName: "" },
  { id: "zain", name: "زين كاش", kind: "wallet", account: "", accountName: "" },
  { id: "mtn", name: "MTN MoMo", kind: "wallet", account: "", accountName: "" },
  { id: "sudani", name: "سوداني كاش", kind: "wallet", account: "", accountName: "" },
  { id: "mobicash", name: "موبي كاش", kind: "wallet", account: "", accountName: "" },
];

export const PAY_METHODS: { value: PayMethod; label: string; hint: string }[] = [
  {
    value: "cod",
    label: "الدفع عند الاستلام",
    hint: "ادفع نقداً للمندوب عند تسليم طلبك. بدون رسوم إضافية.",
  },
  {
    value: "bank",
    label: "تحويل بنكي",
    hint: "حوّل المبلغ لأحد البنوك السودانية ثم أدخل رقم الحوالة.",
  },
  {
    value: "wallet",
    label: "محفظة إلكترونية",
    hint: "حوّل من زين كاش أو MTN MoMo أو سوداني كاش ثم أدخل رقم العملية.",
  },
];

export function channelsFor(kind: PayKind) {
  return PAYMENT_CHANNELS.filter((channel) => channel.kind === kind);
}

export function findChannel(method: PayMethod, channelId: string | null | undefined) {
  if (!channelId) return null;
  const channel = PAYMENT_CHANNELS.find((item) => item.id === channelId);
  if (!channel) return null;
  if (method === "bank" && channel.kind !== "bank") return null;
  if (method === "wallet" && channel.kind !== "wallet") return null;
  return channel;
}

export function isPayMethod(value: unknown): value is PayMethod {
  return value === "cod" || value === "bank" || value === "wallet";
}

/** One line stored with the order so the shop can see how it was paid. */
export function paymentNote(method: PayMethod, channel: PayChannel | null, reference: string) {
  if (method === "cod") return "الدفع عند الاستلام";
  const via = channel ? channel.name : method === "bank" ? "تحويل بنكي" : "محفظة إلكترونية";
  return `دفع مسبق — ${via}${reference ? ` — رقم الحوالة: ${reference}` : ""}`;
}
