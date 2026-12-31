import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  getChatLanguage,
  lookupChatLanguage,
  setChatLanguage,
  pickLanguageText,
  pickLanguageKeyboard,
  chatIdMessage,
  languageSavedText,
  botT,
  buildNewOrderText,
  buildExpiredOrderText,
} from '../_shared/telegram-i18n.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const TELEGRAM_API_KEY = Deno.env.get('TELEGRAM_API_KEY');
const TELEGRAM_URL = TELEGRAM_API_KEY ? `https://api.telegram.org/bot${TELEGRAM_API_KEY}` : null;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const ok = (data: Record<string, unknown> = { ok: true }) =>
  new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });


async function sendTelegramMessage(chatId: string | number, text: string) {
  if (!TELEGRAM_URL) {
    console.error('CRITICAL: TELEGRAM_API_KEY is undefined');
    return;
  }
  console.log('Attempting direct Telegram reply to:', chatId);
  const res = await fetch(`${TELEGRAM_URL}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
  });
  console.log('sendTelegramMessage status:', res.status);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const raw = await req.text();
    let body: any = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch { body = {}; }
    console.log('Full Request Body:', JSON.stringify(body));

    if (!TELEGRAM_URL) {
      console.error('Missing TELEGRAM_API_KEY');
      return ok({ success: true, message: 'Missing Telegram API key, skipped' });
    }

    const headers = { 'Content-Type': 'application/json' };

    if (body.message && body.message.chat) {
      const chatId = body.message.chat.id;
      const text = String(body.message.text || '').trim();
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const isStart = /^\/(start|language)(@\w+)?(\s|$)/i.test(text);
      const saved = isStart ? null : await lookupChatLanguage(supabase, chatId);

      const payload = isStart || !saved
        ? { chat_id: chatId, text: pickLanguageText, parse_mode: 'HTML', reply_markup: pickLanguageKeyboard }
        : { chat_id: chatId, text: chatIdMessage(chatId, saved), parse_mode: 'HTML' };

      await fetch(`${TELEGRAM_URL}/sendMessage`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      return ok();
    }

    if (body.callback_query) {
      const cb = body.callback_query;
      const cbData = cb.data || '';
      const queryId = cb.id;
      const chatId = cb.message?.chat?.id;
      const messageId = cb.message?.message_id;
      console.log('Processing Callback:', cbData);

      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const parts = cbData.split(':');
      const action = parts[0];

      // Language selection from /start
      if (action === 'lang') {
        const nextLang = parts[1] === 'bn' ? 'bn' : 'en';
        if (chatId) await setChatLanguage(supabase, chatId, nextLang);
        if (chatId && messageId) {
          await fetch(`${TELEGRAM_URL}/editMessageText`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              chat_id: chatId,
              message_id: messageId,
              text: chatIdMessage(chatId, nextLang),
              parse_mode: 'HTML',
              reply_markup: { inline_keyboard: [] },
            }),
          });
        }
        await fetch(`${TELEGRAM_URL}/answerCallbackQuery`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ callback_query_id: queryId, text: languageSavedText(nextLang) }),
        });
        return ok({ success: true });
      }

      const lang = chatId ? await getChatLanguage(supabase, chatId) : 'en';
      let statusText = '';

      if (action === 'confirm' || action === 'reject') {
        const orderId = parts[1];
        if (!orderId) {
          statusText = botT(lang, 'orderIdMissing');
        } else {
          const newStatus = action === 'confirm' ? 'paid_confirmed' : 'payment_rejected';
          const { error } = await supabase
            .from('orders')
            .update({ status: newStatus })
            .eq('id', orderId);

          if (error) {
            console.error('Order update error:', error.message);
            statusText = `${botT(lang, 'error')} ${error.message}`;
          } else {
            await supabase
              .from('payment_attempts')
              .update({
                status: newStatus === 'paid_confirmed' ? 'confirmed' : 'rejected',
                resolved_at: new Date().toISOString(),
              })
              .eq('order_id', orderId)
              .in('status', ['pending', 'suspicious']);

            statusText = botT(lang, action === 'confirm' ? 'paymentConfirmed' : 'paymentRejected');
          }
        }
      } else if (action === 'approve') {
        const storeId = parts[1];
        const requestedPlan = parts[2];
        const expiry = new Date();
        if (requestedPlan === 'pro_year') {
          expiry.setDate(expiry.getDate() + 365);
        } else {
          expiry.setDate(expiry.getDate() + 31);
        }
        const { error } = await supabase
          .from('stores')
          .update({
            plan_type: requestedPlan,
            subscription_status: 'active',
            subscription_expiry: expiry.toISOString(),
          })
          .eq('id', storeId);

        if (error) {
          console.error('Store approve error:', error.message);
          statusText = `${botT(lang, 'error')} ${error.message}`;
        } else {
          statusText = `${botT(lang, 'approved')} (${botT(lang, requestedPlan === 'pro_year' ? 'yearly' : 'standard')})`;
        }
      } else if (action === 'ban') {
        const storeId = parts[1];
        await supabase.from('stores').update({ subscription_status: 'banned' }).eq('id', storeId);
        statusText = botT(lang, 'banned');
      } else {
        statusText = botT(lang, 'unknownAction');
      }

      if (chatId && messageId) {
        const originalText = cb.message?.text || cb.message?.caption || '';
        const updateMethod = cb.message?.caption !== undefined ? 'editMessageCaption' : 'editMessageText';
        const textField = cb.message?.caption !== undefined ? 'caption' : 'text';

        await fetch(`${TELEGRAM_URL}/${updateMethod}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            chat_id: chatId,
            message_id: messageId,
            [textField]: `${originalText}\n\n${botT(lang, 'decision')} ${statusText}`,
            parse_mode: 'HTML',
          }),
        });

        await fetch(`${TELEGRAM_URL}/editMessageReplyMarkup`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            chat_id: chatId,
            message_id: messageId,
            reply_markup: { inline_keyboard: [] },
          }),
        });
      }

      await fetch(`${TELEGRAM_URL}/answerCallbackQuery`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ callback_query_id: queryId, text: statusText }),
      });

      return ok({ success: true });
    }

    const { order_id } = body;
    if (!order_id) return ok({ success: true, message: 'Unknown payload, skipped' });

    console.log('notify-order parsed body:', JSON.stringify(body));
    console.log('Processing order_id:', order_id);

    if (!TELEGRAM_URL) {
      console.error('Missing TELEGRAM_API_KEY for order notification');
      return ok({ success: true, message: 'API key missing, skipped' });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('id, public_order_id, customer_name, customer_phone, customer_address, total_price, reference_code, discount_amount, store_id')
      .eq('id', order_id)
      .single();

    if (orderErr || !order) {
      console.error('notify-order order fetch failed:', orderErr?.message);
      return ok({ success: true, message: 'Order not found, skipped' });
    }

    console.log('notify-order fetched order:', JSON.stringify(order));

    // Full (unmasked) customer phone lives in order_contacts (RLS-protected)
    const { data: contact } = await supabase
      .from('order_contacts')
      .select('customer_phone')
      .eq('order_id', order_id)
      .maybeSingle();

    const { data: items } = await supabase
      .from('order_items')
      .select('product_name, quantity, product_price')
      .eq('order_id', order_id);

    const { data: store } = await supabase
      .from('stores')
      .select('telegram_chat_id, name, plan_type, user_id')
      .eq('id', order.store_id)
      .single();

    console.log('notify-order store info:', JSON.stringify(store));
    const proPlans = ['standard', 'pro', 'pro_monthly', 'pro_year'];
    // Pro is per-user in the dashboard (profiles.plan_type) but the Telegram
    // approval flow writes stores.plan_type — admin-dashboard upgrades never
    // touch the store row, so a store is Pro if EITHER source grants it.
    // Profile subscriptions honor expiry; store rows don't carry a live one.
    const isProPlan = (plan?: string | null, expiry?: string | null) =>
      !!plan && proPlans.includes(plan) && (!expiry || new Date(expiry) > new Date());
    const { data: ownerProfile } = store?.user_id
      ? await supabase.from('profiles').select('plan_type, subscription_expiry').eq('user_id', store.user_id).maybeSingle()
      : { data: null };
    if (!store || (!isProPlan(store.plan_type) && !isProPlan(ownerProfile?.plan_type, ownerProfile?.subscription_expiry))) {
      return ok({ success: true, message: 'Not a Pro plan, skipped' });
    }
    if (!store.telegram_chat_id) return ok({ success: true, message: 'No Telegram connected' });

    const pii = {
      name: order.customer_name || '—',
      phone: contact?.customer_phone || order.customer_phone || '—',
      address: order.customer_address || '—',
    };

    // Follow the language this chat picked via /start
    const lang = await getChatLanguage(supabase, store.telegram_chat_id);

    // Expired orders arrive from expire-stale-orders with type: 'expired' —
    // send an expiry alert instead of the new-order template
    const caption = body.type === 'expired'
      ? buildExpiredOrderText(lang, {
          orderId: order.public_order_id,
          customerName: pii.name,
          total: order.total_price,
        })
      : buildNewOrderText(lang, {
          orderId: order.public_order_id,
          customerName: pii.name,
          phone: pii.phone,
          address: pii.address,
          items: (items ?? []).map((i: any) => ({
            name: i.product_name,
            quantity: i.quantity,
            lineTotal: i.product_price * i.quantity,
          })),
          discountAmount: order.discount_amount,
          total: order.total_price,
        });

    console.log('Sending order alert to chat_id:', store.telegram_chat_id);

    const res = await fetch(`${TELEGRAM_URL}/sendMessage`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        chat_id: store.telegram_chat_id,
        text: caption,
        parse_mode: 'HTML',
      }),
    });

    const result = await res.json();
    console.log('Telegram Response:', res.status, JSON.stringify(result));

    return ok({ success: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('notify-order error:', message);
    return ok({ ok: true, message: `Error: ${message}` });
  }
});
