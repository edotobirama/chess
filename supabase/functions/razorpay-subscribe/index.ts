// Creates (or reuses) a ₹99/month Razorpay subscription for the signed-in user and returns its id for Checkout.
import { cors, json, admin, userFrom, rzp, rzpKey, iso } from '../_shared/razorpay.ts';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const user = await userFrom(req);
    if (!user) return json({ error: 'Please sign in first.' }, 401);
    const db = admin();
    const { data: row } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();
    if (row && ['active', 'authenticated', 'cancel_scheduled'].includes(row.status) && row.current_end && new Date(row.current_end) > new Date()) return json({ already: true });
    // an unpaid subscription from an earlier attempt can be paid instead of creating a new one
    if (row && row.status === 'created' && row.razorpay_subscription_id) return json({ subscription_id: row.razorpay_subscription_id, key_id: rzpKey().id });
    const sub = await rzp('/subscriptions', { method: 'POST', body: JSON.stringify({ plan_id: Deno.env.get('RAZORPAY_PLAN_ID'), total_count: 120, quantity: 1, customer_notify: 1, notes: { app: 'chess-app', user_id: user.id, email: user.email || '' } }) });
    await db.from('subscriptions').upsert({ user_id: user.id, razorpay_subscription_id: sub.id, status: sub.status, current_end: iso(sub.current_end), updated_at: new Date().toISOString() });
    return json({ subscription_id: sub.id, key_id: rzpKey().id });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
});
