// Razorpay -> Supabase: keeps the subscription status current (renewals, failed payments, cancellations).
// Deploy with --no-verify-jwt; it is protected by the webhook secret instead.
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
