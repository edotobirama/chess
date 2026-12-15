// Invite a friend. Body {} returns your code and how many friends joined; { action: 'claim', code } is sent by a new user
// who opened a friend's link, and gives both REFERRAL_DAYS (default 7) days of Premium (an inviter is rewarded for up to REFERRAL_MAX friends).
import { cors, json, admin, userFrom } from '../_shared/razorpay.ts';
const DAYS = () => +(Deno.env.get('REFERRAL_DAYS') || 7);
const MAX_REWARDS = () => +(Deno.env.get('REFERRAL_MAX') || 10);
const NEW_USER_DAYS = 14;
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { const b = crypto.getRandomValues(new Uint8Array(7)); return [...b].map(x => ALPHA[x % ALPHA.length]).join(''); };

// add free Premium days; a paid subscription that is running is left alone
async function grant(db: ReturnType<typeof admin>, userId: string) {
  const { data: row } = await db.from('subscriptions').select('*').eq('user_id', userId).maybeSingle();
  const live = row && ['active', 'authenticated', 'cancel_scheduled'].includes(row.status) && row.current_end && new Date(row.current_end) > new Date();
  if (live && row.provider !== 'referral') return false;
  const from = live ? new Date(row.current_end).getTime() : Date.now();
  const current_end = new Date(from + DAYS() * 864e5).toISOString();
  await db.from('subscriptions').upsert({ user_id: userId, provider: 'referral', plan: 'referral', status: 'active', current_end, razorpay_subscription_id: null, updated_at: new Date().toISOString() });
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const user = await userFrom(req);
    if (!user) return json({ error: 'Please sign in first.' }, 401);
    const body = await req.json().catch(() => ({}));
    const db = admin();
    if (body.action === 'claim') {
      const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const { data: owner } = await db.from('ref_codes').select('user_id').eq('code', code).maybeSingle();
      if (!owner) return json({ error: 'This invite link is not valid.' }, 404);
      if (owner.user_id === user.id) return json({ error: 'That is your own invite link.' }, 400);
      if (Date.now() - new Date(user.created_at).getTime() > NEW_USER_DAYS * 864e5) return json({ error: 'Invite links are for new accounts.' }, 400);
      const { data: done } = await db.from('referrals').select('invitee').eq('invitee', user.id).maybeSingle();
      if (done) return json({ error: 'You already joined through an invite.' }, 400);
      const { error } = await db.from('referrals').insert({ invitee: user.id, inviter: owner.user_id });
      if (error) return json({ error: 'You already joined through an invite.' }, 400);
      const { count } = await db.from('referrals').select('invitee', { count: 'exact', head: true }).eq('inviter', owner.user_id);
      await grant(db, user.id);
      if ((count || 0) <= MAX_REWARDS()) await grant(db, owner.user_id);
      return json({ ok: true, days: DAYS() });
    }
    // default: my code and how many friends joined
    let { data: mine } = await db.from('ref_codes').select('code').eq('user_id', user.id).maybeSingle();
    for (let i = 0; !mine && i < 5; i++) {
      const code = newCode();
      const { error } = await db.from('ref_codes').insert({ user_id: user.id, code });
      if (!error) mine = { code };
      else { const { data } = await db.from('ref_codes').select('code').eq('user_id', user.id).maybeSingle(); if (data) mine = data; }
    }
    if (!mine) return json({ error: 'Could not make an invite code. Try again.' }, 500);
    const { count } = await db.from('referrals').select('invitee', { count: 'exact', head: true }).eq('inviter', user.id);
    return json({ code: mine.code, friends: count || 0, days: DAYS(), max: MAX_REWARDS() });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
});
