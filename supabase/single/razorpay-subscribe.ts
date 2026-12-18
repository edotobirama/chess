// Creates (or reuses) a Razorpay subscription (body { plan: 'monthly' | 'yearly' }: ₹60/month or ₹500/year) for the signed-in user and returns its id for Checkout.
// Single-file version for the Supabase dashboard editor (helpers inlined).
// Shared helpers for the Razorpay functions. Secrets live only in Supabase (never in the app).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
// service key: the legacy service_role key, or the first of the new-style secret keys
const serviceKey = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || (() => { try { return Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'))[0] as string; } catch { return ''; } })();
const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
async function userFrom(req: Request) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await admin().auth.getUser(token);
  return data.user || null;
}
const rzpKey = () => ({ id: Deno.env.get('RAZORPAY_KEY_ID')!, secret: Deno.env.get('RAZORPAY_KEY_SECRET')! });
async function rzp(path: string, init: RequestInit = {}) {
  const k = rzpKey();
  const r = await fetch('https://api.razorpay.com/v1' + path, { ...init, headers: { Authorization: 'Basic ' + btoa(k.id + ':' + k.secret), 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const body = await r.json();
  if (!r.ok) throw new Error(body?.error?.description || 'Razorpay error ' + r.status);
  return body;
}
async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function safeEqual(a: string, b: string) { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; }
const iso = (unix?: number | null) => unix ? new Date(unix * 1000).toISOString() : null;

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
