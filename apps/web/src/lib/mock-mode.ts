import { NextResponse } from 'next/server';
import { createSession } from './session';

export const IS_PRODUCTION = process.env.NODE_ENV === 'production';
export const MOCK_MODE = process.env.MOCK_MODE === 'true' || !IS_PRODUCTION;

export async function demoSessionResponse(email: string, redirect: string): Promise<NextResponse> {
  if (MOCK_MODE) {
    await createSession({ userId: 'demo-user', tenantId: 'demo-tenant', email: email || 'ada@adasfashion.com', role: 'OWNER' });
    return NextResponse.json({ ok: true, demo: true, redirect });
  }
  return NextResponse.json({ ok: false, reason: 'Service temporarily unavailable.' }, { status: 503 });
}