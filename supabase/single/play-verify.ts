// Google Play Billing -> Supabase: verifies a Play subscription purchase with the Google Play Developer API,
// acknowledges it (Google refunds purchases that are not acknowledged within 3 days) and turns Premium on.
// Body: { purchaseToken, sku } after a purchase or restore, or { recheck: true } to re-check the stored token.
// Secrets: GOOGLE_SERVICE_ACCOUNT_JSON (service account with access to the app in Play Console),
//          PLAY_PACKAGE_NAME (default io.github.edotobirama.chess), PLAY_SKUS (default premium_monthly,premium_yearly).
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


const PKG = () => Deno.env.get('PLAY_PACKAGE_NAME') || 'io.github.edotobirama.chess';
const SKUS = () => (Deno.env.get('PLAY_SKUS') || Deno.env.get('PLAY_SKU') || 'premium_monthly,premium_yearly').split(',').map(s => s.trim()).filter(Boolean);
const b64url = (b: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : new Uint8Array(b as ArrayBuffer);
  let s = ''; for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
};
let cached: { token: string; exp: number } | null = null;
async function googleToken() {
  if (cached && cached.exp > Date.now() + 60e3) return cached.token;
  const sa = JSON.parse(Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON') || '{}');
  if (!sa.client_email || !sa.private_key) throw new Error('Google Play is not connected yet (GOOGLE_SERVICE_ACCOUNT_JSON missing).');
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claim));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + b64url(sig) }) });
  const j = await r.json();
  if (!r.ok) throw new Error('Google sign-in failed: ' + (j.error_description || j.error || r.status));
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cached.token;
}
async function play(path: string, init: RequestInit = {}) {
  const r = await fetch(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG()}` + path, { ...init, headers: { Authorization: 'Bearer ' + await googleToken(), 'Content-Type': 'application/json' } });
  const t = await r.text(); const j = t ? JSON.parse(t) : {};
  if (!r.ok) throw new Error(j?.error?.message || 'Google Play error ' + r.status);
  return j;
}
const STATE: Record<string, string> = {
  SUBSCRIPTION_STATE_ACTIVE: 'active', SUBSCRIPTION_STATE_IN_GRACE_PERIOD: 'active', SUBSCRIPTION_STATE_CANCELED: 'cancel_scheduled',
  SUBSCRIPTION_STATE_ON_HOLD: 'halted', SUBSCRIPTION_STATE_PAUSED: 'paused', SUBSCRIPTION_STATE_EXPIRED: 'expired', SUBSCRIPTION_STATE_PENDING: 'pending',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const user = await userFrom(req);
    if (!user) return json({ error: 'Please sign in first.' }, 401);
    const body = await req.json().catch(() => ({}));
    const db = admin();
    const { data: mine } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();
    const token: string = body.recheck ? mine?.play_purchase_token : body.purchaseToken;
    if (!token) return json({ error: 'No Google Play purchase to check.' }, 400);
    // a purchase token belongs to the account that first claimed it
    const { data: owner } = await db.from('subscriptions').select('user_id').eq('play_purchase_token', token).maybeSingle();
    if (owner && owner.user_id !== user.id) return json({ error: 'This Google Play purchase belongs to another account.' }, 403);

    const sub = await play(`/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`);
    const item = (sub.lineItems || []).find((l: { productId: string }) => SKUS().includes(l.productId));
    if (!item) return json({ error: 'This purchase is not ChessLearner Premium.' }, 400);
    if (sub.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING' && sub.subscriptionState !== 'SUBSCRIPTION_STATE_PENDING')
      await play(`/purchases/subscriptions/${item.productId}/tokens/${encodeURIComponent(token)}:acknowledge`, { method: 'POST', body: '{}' });

    const status = STATE[sub.subscriptionState] || 'expired';
    const current_end = item.expiryTime || null;
    // keep a Razorpay subscription that runs longer than this one
    const keepRazorpay = mine && mine.provider !== 'play' && mine.provider !== 'referral' && ['active', 'authenticated', 'cancel_scheduled'].includes(mine.status) && mine.current_end && current_end && new Date(mine.current_end) > new Date(current_end);
    if (!keepRazorpay) await db.from('subscriptions').upsert({ user_id: user.id, provider: 'play', play_purchase_token: token, status, current_end, updated_at: new Date().toISOString() });
    return keepRazorpay ? json({ status: mine.status, current_end: mine.current_end, provider: mine.provider }) : json({ status, current_end, provider: 'play' });
  } catch (e) { return json({ error: String((e as Error).message || e) }, 500); }
});
