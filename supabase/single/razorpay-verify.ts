// Called by the app right after Checkout succeeds: checks Razorpay's signature, then turns Premium on.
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
