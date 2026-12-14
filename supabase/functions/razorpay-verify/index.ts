// Called by the app right after Checkout succeeds: checks Razorpay's signature, then turns Premium on.
import { cors, json, admin, userFrom, rzp, rzpKey, hmacHex, safeEqual, iso } from '../_shared/razorpay.ts';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const user = await userFrom(req);
    if (!user) return json({ error: 'Please sign in first.' }, 401);
    const { razorpay_payment_id: pay, razorpay_subscription_id: subId, razorpay_signature: sig } = await req.json();
    if (!pay || !subId || !sig) return json({ error: 'Missing payment details.' }, 400);
    const expected = await hmacHex(rzpKey().secret, pay + '|' + subId);
    if (!safeEqual(expected, String(sig))) return json({ error: 'Payment signature did not match.' }, 400);
    const db = admin();
    const { data: row } = await db.from('subscriptions').select('user_id').eq('razorpay_subscription_id', subId).maybeSingle();
    if (!row || row.user_id !== user.id) return json({ error: 'This subscription belongs to another account.' }, 403);
    const sub = await rzp('/subscriptions/' + subId);
    const end = iso(sub.current_end) || new Date(Date.now() + 31 * 864e5).toISOString();
    const status = ['active', 'authenticated'].includes(sub.status) ? sub.status : 'active';
    await db.from('subscriptions').update({ status, current_end: end, last_payment_id: pay, updated_at: new Date().toISOString() }).eq('user_id', user.id);
    return json({ status, current_end: end });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
});
