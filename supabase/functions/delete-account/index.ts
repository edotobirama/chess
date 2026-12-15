// Deletes the signed-in user's account and everything stored with it (Google Play requires in-app account deletion).
// A Razorpay subscription is cancelled at once, so no further charges happen. Google Play subscriptions are cancelled by the user in Google Play.
import { cors, json, admin, userFrom, rzp } from '../_shared/razorpay.ts';
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const user = await userFrom(req);
    if (!user) return json({ error: 'Please sign in first.' }, 401);
    const db = admin();
    const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();
    if (sub?.razorpay_subscription_id && sub.provider !== 'play' && !['cancelled', 'completed', 'expired'].includes(sub.status)) {
      try { await rzp(`/subscriptions/${sub.razorpay_subscription_id}/cancel`, { method: 'POST', body: JSON.stringify({ cancel_at_cycle_end: 0 }) }); }
      catch (e) { console.warn('razorpay cancel', e); } // already cancelled or not cancellable: still delete the account
    }
    // homework a coach published has no foreign key to the user: remove it explicitly
    await db.from('assignments').delete().eq('created_by', user.id);
    // progress, scores, reports and subscriptions are removed by "on delete cascade"
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json({ deleted: true });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
});
