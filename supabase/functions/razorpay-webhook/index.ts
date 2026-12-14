// Razorpay -> Supabase: keeps the subscription status current (renewals, failed payments, cancellations).
// Deploy with --no-verify-jwt; it is protected by the webhook secret instead.
import { json, admin, hmacHex, safeEqual, iso } from '../_shared/razorpay.ts';
Deno.serve(async (req) => {
  const raw = await req.text();
  const sig = req.headers.get('x-razorpay-signature') || '';
  const expected = await hmacHex(Deno.env.get('RAZORPAY_WEBHOOK_SECRET')!, raw);
  if (!safeEqual(expected, sig)) return json({ error: 'bad signature' }, 400);
  const ev = JSON.parse(raw);
  const sub = ev?.payload?.subscription?.entity;
  if (!sub?.id) return json({ ok: true, ignored: ev?.event });
  // the same Razorpay account serves other apps too: only handle this app's subscriptions
  if (sub.notes?.app !== 'chess-app') return json({ ok: true, ignored: 'other app' });
  const map: Record<string, string> = { 'subscription.activated': 'active', 'subscription.charged': 'active', 'subscription.authenticated': 'authenticated', 'subscription.pending': 'pending', 'subscription.halted': 'halted', 'subscription.cancelled': 'cancelled', 'subscription.completed': 'completed', 'subscription.paused': 'paused', 'subscription.resumed': 'active' };
  const status = map[ev.event] || sub.status;
  const db = admin();
  const upd: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
  if (sub.current_end) upd.current_end = iso(sub.current_end);
  const { data } = await db.from('subscriptions').update(upd).eq('razorpay_subscription_id', sub.id).select('user_id');
  if (!data?.length && sub.notes?.user_id) await db.from('subscriptions').upsert({ user_id: sub.notes.user_id, razorpay_subscription_id: sub.id, ...upd });
  return json({ ok: true });
});
