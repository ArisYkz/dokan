import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export type BotLang = "en" | "bn";

/* ─── Language preference storage ─────────────────────────────── */

export const lookupChatLanguage = async (
  supabase: SupabaseClient,
  chatId: string | number | null | undefined,
): Promise<BotLang | null> => {
  if (chatId === null || chatId === undefined || chatId === "") return null;
  const { data, error } = await supabase
    .from("telegram_chat_languages")
    .select("language")
    .eq("chat_id", String(chatId))
    .maybeSingle();
  if (error) {
    console.error("lookupChatLanguage error:", error.message);
    return null;
  }
  return data?.language === "bn" ? "bn" : data?.language === "en" ? "en" : null;
};

export const getChatLanguage = async (
  supabase: SupabaseClient,
  chatId: string | number | null | undefined,
): Promise<BotLang> => (await lookupChatLanguage(supabase, chatId)) ?? "en";

export const setChatLanguage = async (
  supabase: SupabaseClient,
  chatId: string | number,
  language: BotLang,
): Promise<void> => {
  const { error } = await supabase
    .from("telegram_chat_languages")
    .upsert(
      { chat_id: String(chatId), language, updated_at: new Date().toISOString() },
      { onConflict: "chat_id" },
    );
  if (error) console.error("setChatLanguage error:", error.message);
};

/* ─── Shared text helpers ─────────────────────────────────────── */

export const esc = (value: string | null | undefined): string =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const fmtMoney = (lang: BotLang, amount: number): string =>
  new Intl.NumberFormat(lang === "bn" ? "bn-BD" : "en-US").format(amount) + " ৳";

/* ─── /start language picker ──────────────────────────────────── */

export const pickLanguageText =
  "🌐 <b>Please choose your language</b>\n🌐 <b>অনুগ্রহ করে আপনার ভাষা নির্বাচন করুন</b>";

export const pickLanguageKeyboard = {
  inline_keyboard: [[
    { text: "🇬🇧 English", callback_data: "lang:en" },
    { text: "🇧🇩 বাংলা", callback_data: "lang:bn" },
  ]],
};

export const chatIdMessage = (chatId: string | number, lang: BotLang): string =>
  lang === "bn"
    ? `✦  <b>Dokan</b>  ✦\n\n🆔  আপনার আইডি:\n<code>${chatId}</code>\n\nএই আইডি কপি করে আপনার স্টোরের ব্র্যান্ডিং সেটিংসে পেস্ট করুন — এতে তাৎক্ষণিক অর্ডার নোটিফিকেশন চালু হবে।`
    : `✦  <b>Dokan</b>  ✦\n\n🆔  Your ID:\n<code>${chatId}</code>\n\nCopy this ID and paste it into your Store Branding settings to activate instant order alerts.`;

export const languageSavedText = (lang: BotLang): string =>
  lang === "bn" ? "✅ ভাষা বাংলায় সেট করা হয়েছে" : "✅ Language set to English";

/* ─── Short labels / callback results ─────────────────────────── */

const STRINGS: Record<string, Record<BotLang, string>> = {
  decision: { en: "📌 <b>Decision:</b>", bn: "📌 <b>সিদ্ধান্ত:</b>" },
  paymentConfirmed: { en: "✅ Payment confirmed", bn: "✅ পেমেন্ট নিশ্চিত হয়েছে" },
  paymentRejected: { en: "❌ Payment rejected", bn: "❌ পেমেন্ট প্রত্যাখ্যান করা হয়েছে" },
  error: { en: "⚠️ Error:", bn: "⚠️ ত্রুটি:" },
  orderIdMissing: { en: "⚠️ Order ID missing", bn: "⚠️ অর্ডার আইডি নেই" },
  unknownAction: { en: "Unknown action", bn: "অজানা অ্যাকশন" },
  approved: { en: "✅ Approved", bn: "✅ অনুমোদিত" },
  rejected: { en: "❌ Rejected", bn: "❌ প্রত্যাখ্যাত" },
  banned: { en: "🚫 Banned", bn: "🚫 নিষিদ্ধ করা হয়েছে" },
  yearly: { en: "Yearly", bn: "বার্ষিক" },
  standard: { en: "Standard", bn: "স্ট্যান্ডার্ড" },
  pro: { en: "Pro", bn: "প্রো" },
};

export const botT = (lang: BotLang, key: string): string => STRINGS[key]?.[lang] ?? key;

/* ─── Order alerts ────────────────────────────────────────────── */

export interface OrderAlertInput {
  orderId: string;
  customerName: string;
  phone: string;
  address: string;
  items: { name: string; quantity: number; lineTotal: number }[];
  discountAmount?: number | null;
  total: number;
}

export const buildNewOrderText = (lang: BotLang, o: OrderAlertInput): string => {
  const itemLines = o.items
    .map((i) => `    ◦ ${esc(i.name)}  ×${i.quantity}  —  ${fmtMoney(lang, i.lineTotal)}`)
    .join("\n");
  const discountLine = o.discountAmount && o.discountAmount > 0
    ? (lang === "bn"
      ? `\n🏷  <b>ছাড়:</b>  −${fmtMoney(lang, o.discountAmount)}`
      : `\n🏷  <b>Discount:</b>  −${fmtMoney(lang, o.discountAmount)}`)
    : "";

  if (lang === "bn") {
    return `
✦  <b>নতুন অর্ডার</b>  ✦
━━━━━━━━━━━━━━━━━━
📦  <b>নম্বর:</b>  <code>${esc(o.orderId)}</code>
👤  <b>গ্রাহক:</b>  ${esc(o.customerName)}
📞  <b>ফোন:</b>  <code>${esc(o.phone)}</code>
📍  <b>ঠিকানা:</b>  ${esc(o.address)}
━━━━━━━━━━━━━━━━━━
🛍  <b>পণ্যসমূহ:</b>
${itemLines}${discountLine}

💎  <b>মোট:</b>  ${fmtMoney(lang, o.total)}
━━━━━━━━━━━━━━━━━━
ℹ️  <i>গ্রাহক পেমেন্ট করছেন। পেমেন্ট এলে আপনি বাটনসহ একটি বার্তা পাবেন।</i>
    `.trim();
  }

  return `
✦  <b>NEW ORDER</b>  ✦
━━━━━━━━━━━━━━━━━━
📦  <b>No:</b>  <code>${esc(o.orderId)}</code>
👤  <b>Customer:</b>  ${esc(o.customerName)}
📞  <b>Phone:</b>  <code>${esc(o.phone)}</code>
📍  <b>Address:</b>  ${esc(o.address)}
━━━━━━━━━━━━━━━━━━
🛍  <b>Items:</b>
${itemLines}${discountLine}

💎  <b>TOTAL:</b>  ${fmtMoney(lang, o.total)}
━━━━━━━━━━━━━━━━━━
ℹ️  <i>The customer is making a payment. You'll get a message with buttons once the payment arrives.</i>
    `.trim();
};

export const buildExpiredOrderText = (
  lang: BotLang,
  o: { orderId: string; customerName: string; total: number },
): string => lang === "bn"
  ? `
✦  <b>অর্ডারের সময় শেষ</b>  ✦
━━━━━━━━━━━━━━━━━━
📦  <b>নম্বর:</b>  <code>${esc(o.orderId)}</code>
👤  <b>গ্রাহক:</b>  ${esc(o.customerName)}
💰  <b>মোট:</b>  ${fmtMoney(lang, o.total)}
━━━━━━━━━━━━━━━━━━
ℹ️  <i>স্বয়ংক্রিয়ভাবে বাতিল হয়েছে — পেমেন্ট নিশ্চিত হয়নি। গ্রাহক পণ্যগুলো চাইলে নতুন করে অর্ডার করতে হবে।</i>
    `.trim()
  : `
✦  <b>ORDER EXPIRED</b>  ✦
━━━━━━━━━━━━━━━━━━
📦  <b>No:</b>  <code>${esc(o.orderId)}</code>
👤  <b>Customer:</b>  ${esc(o.customerName)}
💰  <b>Total:</b>  ${fmtMoney(lang, o.total)}
━━━━━━━━━━━━━━━━━━
ℹ️  <i>Auto-cancelled — the payment was never confirmed. If the customer still wants the items, they need to place a new order.</i>
    `.trim();

/* ─── Payment confirmation request ────────────────────────────── */

export interface PaymentConfirmInput {
  orderId: string;
  customerName: string;
  amount: number;
  code: string;
  phone: string;
  address: string;
  suspicious: boolean;
}

export const buildPaymentConfirmText = (lang: BotLang, o: PaymentConfirmInput): string => {
  if (lang === "bn") {
    return `
✦  <b>পেমেন্ট নিশ্চিতকরণ</b>  ✦
━━━━━━━━━━━━━━━━━━
📦  <b>অর্ডার:</b>  <code>${esc(o.orderId)}</code>
👤  <b>গ্রাহক:</b>  ${esc(o.customerName)}
💰  <b>পরিমাণ:</b>  ${fmtMoney(lang, o.amount)}
🔑  <b>কোড:</b>  <code>${esc(o.code)}</code>
📞  <b>ফোন:</b>  <code>${esc(o.phone)}</code>
📍  <b>ঠিকানা:</b>  ${esc(o.address)}
━━━━━━━━━━━━━━━━━━
⏳  <b>আপনার পেমেন্ট অ্যাপ চেক করুন:</b>
<i>টাকা এসে থাকলে নিচের বাটনে চাপুন।</i>${o.suspicious ? "\n\n⚠️ <b>সন্দেহজনক:</b> এই ফোন/IP থেকে ৩+ বার যাচাইয়ের অনুরোধ এসেছে।" : ""}
    `.trim();
  }
  return `
✦  <b>PAYMENT CONFIRMATION</b>  ✦
━━━━━━━━━━━━━━━━━━
📦  <b>Order:</b>  <code>${esc(o.orderId)}</code>
👤  <b>Customer:</b>  ${esc(o.customerName)}
💰  <b>Amount:</b>  ${fmtMoney(lang, o.amount)}
🔑  <b>Code:</b>  <code>${esc(o.code)}</code>
📞  <b>Phone:</b>  <code>${esc(o.phone)}</code>
📍  <b>Address:</b>  ${esc(o.address)}
━━━━━━━━━━━━━━━━━━
⏳  <b>CHECK YOUR PAYMENT APP:</b>
<i>If the money has arrived, press the button below.</i>${o.suspicious ? "\n\n⚠️ <b>SUSPICIOUS:</b> this phone/IP has sent 3+ unconfirmed requests." : ""}
    `.trim();
};

export const paymentConfirmKeyboard = (lang: BotLang, orderId: string) => ({
  inline_keyboard: [[
    {
      text: lang === "bn" ? "✅ পেমেন্ট নিশ্চিত করুন" : "✅ Confirm payment",
      callback_data: `confirm:${orderId}`,
    },
    {
      text: lang === "bn" ? "❌ প্রত্যাখ্যান" : "❌ Reject",
      callback_data: `reject:${orderId}`,
    },
  ]],
});

/* ─── Low stock alert ─────────────────────────────────────────── */

export const buildLowStockText = (
  lang: BotLang,
  storeName: string,
  items: { name: string; stock: number; threshold: number }[],
): string => {
  if (lang === "bn") {
    const lines = items.map(
      (p) => `• <b>${esc(p.name)}</b> — আরও ${p.stock} পিস বাকি (সীমা: ${p.threshold})`,
    );
    return [
      `<b>⚠️ স্টক কম — ${esc(storeName)}</b>`,
      "",
      ...lines,
      "",
      `<i>${items.length}টি পণ্যের স্টক কম, রিস্টক করুন।</i>`,
    ].join("\n");
  }
  const lines = items.map(
    (p) => `• <b>${esc(p.name)}</b> — ${p.stock} left (threshold: ${p.threshold})`,
  );
  return [
    `<b>⚠️ Low Stock Alert — ${esc(storeName)}</b>`,
    "",
    ...lines,
    "",
    `<i>${items.length} product(s) need restocking.</i>`,
  ].join("\n");
};

/* ─── Admin subscription alert ────────────────────────────────── */

export const buildAdminSubscriptionText = (
  lang: BotLang,
  o: { userId: string; amount: string | number; planType?: string | null; code?: string | null },
): string => {
  if (lang === "bn") {
    const planDisplay = o.planType === "pro_year" ? "🏆 বার্ষিক (লিগ্যাসি)" : "⚡ প্রো";
    return `
🚀 <b>Dokan Pro সাবস্ক্রিপশন অনুরোধ</b>
━━━━━━━━━━━━━━━━━━
👤 <b>ইউজার আইডি:</b> <code>${esc(o.userId)}</code>
💰 <b>পরিমাণ:</b> ${esc(String(o.amount ?? "N/A"))} ৳
📅 <b>প্ল্যান:</b> ${planDisplay}
🔢 <b>কোড:</b> <code>${esc(o.code || "N/A")}</code>
━━━━━━━━━━━━━━━━━━
⚠️ <b>আপনার অ্যাপে পেমেন্টটি চেক করুন!</b>
    `.trim();
  }
  const planDisplay = o.planType === "pro_year" ? "🏆 Yearly (legacy)" : "⚡ Pro";
  return `
🚀 <b>Dokan Pro subscription request</b>
━━━━━━━━━━━━━━━━━━
👤 <b>User ID:</b> <code>${esc(o.userId)}</code>
💰 <b>Amount:</b> ${esc(String(o.amount || "N/A"))} ৳
📅 <b>Plan:</b> ${planDisplay}
🔢 <b>Code:</b> <code>${esc(o.code || "N/A")}</code>
━━━━━━━━━━━━━━━━━━
⚠️ <b>Check the payment in your app!</b>
    `.trim();
};

export const adminSubscriptionKeyboard = (lang: BotLang, userId: string, planType?: string | null) => ({
  inline_keyboard: [
    [
      { text: lang === "bn" ? "✅ অনুমোদন" : "✅ Approve", callback_data: `approve:${userId}:${planType}` },
      { text: lang === "bn" ? "❌ প্রত্যাখ্যান" : "❌ Reject", callback_data: `reject:${userId}` },
    ],
    [
      { text: lang === "bn" ? "🚫 নিষিদ্ধ" : "🚫 Ban", callback_data: `ban:${userId}` },
    ],
  ],
});
