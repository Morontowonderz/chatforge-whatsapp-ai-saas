import { cookies } from 'next/headers';
import { createHmac } from 'crypto';

export interface Session {
  userId: string;
  tenantId: string;
  email: string;
  role: 'OWNER' | 'STAFF' | 'ADMIN';
}

type SessionPayload = Session & { exp: number };

const COOKIE = 'cf_session';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const SECRET = process.env.CHATFORGE_SESSION_SECRET || '';
const INSECURE_SECRETS = new Set(['dev_insecure_change_me', 'change_me_to_a_long_random_string', 'secret', 'changeme']);
if (IS_PRODUCTION && (!SECRET || SECRET.length < 32 || INSECURE_SECRETS.has(SECRET))) {
  throw new Error('CHATFORGE_SESSION_SECRET must be a random value of at least 32 chars in production');
}

function sign(payload: string): string {
  return createHmac('sha256', SECRET).update(payload).digest('base64url');
}

function verify(payload: string, sig: string): boolean {
  const expected = sign(payload);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export async function createSession(s: Session): Promise<void> {
  const store = await cookies();
  const payload = Buffer.from(JSON.stringify({ ...s, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 })).toString('base64url');
  store.set(COOKIE, `${payload}.${sign(payload)}`, { httpOnly: true, secure: IS_PRODUCTION, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7 });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return null;
  const idx = raw.lastIndexOf('.');
  if (idx < 0) return null;
  const payload = raw.slice(0, idx);
  const sig = raw.slice(idx + 1);
  if (!verify(payload, sig)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionPayload;
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    const { exp, ...session } = data;
    return session;
  } catch {
    return null;
  }
}

export async function requireTenant(): Promise<Session> {
  const s = await getSession();
  if (!s) throw new Error('UNAUTHENTICATED');
  return s;
}

export async function requireAdmin(): Promise<Session> {
  const s = await getSession();
  if (!s || s.role !== 'ADMIN') throw new Error('UNAUTHORIZED_ADMIN');
  return s;
}