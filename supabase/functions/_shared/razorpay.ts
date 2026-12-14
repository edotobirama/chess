// Shared helpers for the Razorpay functions. Secrets live only in Supabase (never in the app).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
export const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
export const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
// service key: the legacy service_role key, or the first of the new-style secret keys
export const serviceKey = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || (() => { try { return Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'))[0] as string; } catch { return ''; } })();
export const admin = () => createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
export async function userFrom(req: Request) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await admin().auth.getUser(token);
  return data.user || null;
}
export const rzpKey = () => ({ id: Deno.env.get('RAZORPAY_KEY_ID')!, secret: Deno.env.get('RAZORPAY_KEY_SECRET')! });
export async function rzp(path: string, init: RequestInit = {}) {
  const k = rzpKey();
  const r = await fetch('https://api.razorpay.com/v1' + path, { ...init, headers: { Authorization: 'Basic ' + btoa(k.id + ':' + k.secret), 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const body = await r.json();
  if (!r.ok) throw new Error(body?.error?.description || 'Razorpay error ' + r.status);
  return body;
}
export async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function safeEqual(a: string, b: string) { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; }
export const iso = (unix?: number | null) => unix ? new Date(unix * 1000).toISOString() : null;
