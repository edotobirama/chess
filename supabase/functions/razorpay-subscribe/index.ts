// Creates (or reuses) a Razorpay subscription (body { plan: 'monthly' | 'yearly' }: ₹60/month or ₹500/year) for the signed-in user and returns its id for Checkout.
import { cors, json, admin, userFrom, rzp, rzpKey, iso } from '../_shared/razorpay.ts';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const user = await userFrom(req);
    if (!user) return json({ error: 'Please sign in first.' }, 401);
    const db = admin();
    const { data: row } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();
    if (row && row.provider !== 'referral' && ['active', 'authenticated', 'cancel_scheduled'].includes(row.status) && row.current_end && new Date(row.current_end) > new Date()) return json({ already: true });
    // an unpaid subscription from an earlier attempt can be paid instead of creating a new one
    const body = await req.json().catch(() => ({}));
    const yearly = body.plan === 'yearly';
    const planId = yearly ? Deno.env.get('RAZORPAY_PLAN_ID_YEARLY') : Deno.env.get('RAZORPAY_PLAN_ID');
    if (!planId) return json({ error: yearly ? 'The yearly plan is not set up yet (RAZORPAY_PLAN_ID_YEARLY).' : 'Payments are not set up yet.' }, 500);
    if (row && row.status === 'created' && row.razorpay_subscription_id && (row.plan || 'monthly') === (yearly ? 'yearly' : 'monthly')) return json({ subscription_id: row.razorpay_subscription_id, key_id: rzpKey().id });
    const sub = await rzp('/subscriptions', { method: 'POST', body: JSON.stringify({ plan_id: planId, total_count: yearly ? 10 : 120, quantity: 1, customer_notify: 1, notes: { app: 'chess-app', user_id: user.id, email: user.email || '' } }) });
    await db.from('subscriptions').upsert({ user_id: user.id, provider: 'razorpay', razorpay_subscription_id: sub.id, plan: yearly ? 'yearly' : 'monthly', status: sub.status, current_end: iso(sub.current_end), updated_at: new Date().toISOString() });
    return json({ subscription_id: sub.id, key_id: rzpKey().id });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
});
