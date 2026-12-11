import { createHmac, timingSafeEqual } from 'crypto';

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Meta WhatsApp Cloud API: X-Hub-Signature-256: sha256=<hex HMAC-SHA256(appSecret, rawBody)> */
export function verifyMetaSignature(appSecret: string, rawBody: string, header: string | undefined): boolean {
  if (!appSecret || !header) return false;
  const expected = `sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
  return safeEqual(expected, header);
}

/** Paystack: x-paystack-signature: <hex HMAC-SHA512(secretKey, rawBody)> */
export function verifyPaystackSignature(secretKey: string, rawBody: string, header: string | undefined): boolean {
  if (!secretKey || !header) return false;
  const expected = createHmac('sha512', secretKey).update(rawBody).digest('hex');
  return safeEqual(expected, header);
}