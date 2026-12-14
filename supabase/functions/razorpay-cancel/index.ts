// Cancels at the end of the paid month: Premium stays on until then, and no further charges are made.
import { cors, json, admin, userFrom, rzp } from '../_shared/razorpay.ts';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const user = await userFrom(req);
    if (!user) return json({ error: 'Please sign in first.' }, 401);
    const db = admin();
    const { data: row } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();
    if (!row?.razorpay_subscription_id) return json({ error: 'No subscription found.' }, 404);
    await rzp(`/subscriptions/${row.razorpay_subscription_id}/cancel`, { method: 'POST', body: JSON.stringify({ cancel_at_cycle_end: 1 }) });
    await db.from('subscriptions').update({ status: 'cancel_scheduled', updated_at: new Date().toISOString() }).eq('user_id', user.id);
    return json({ status: 'cancel_scheduled', current_end: row.current_end });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
});
