import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { prisma, dbReady } from '@/lib/db';
import { IS_PRODUCTION } from '@/lib/mock-mode';
import { buildBroadcastPayload, type BroadcastBody } from '@/lib/broadcast';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, reason: 'Not signed in.' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as BroadcastBody;
  const name = (body.name || '').trim();
  const content = (body.content || '').trim();
  if (!name || !content) return NextResponse.json({ ok: false, reason: 'Name and message required.' }, { status: 400 });

  const workerUrl = (process.env.WORKER_URL || '').replace(/\/+$/, '');
  const internalToken = process.env.CHATFORGE_INTERNAL_TOKEN || '';
  if (!workerUrl || !internalToken) {
    if (IS_PRODUCTION) return NextResponse.json({ ok: false, reason: 'Worker is not configured.' }, { status: 503 });
    console.log(`[broadcast] (mock) "${name}" → ${body.audience ?? 'all'}:\n${content}`);
    return NextResponse.json({ ok: true, demo: true });
  }

  const res = await fetch(`${workerUrl}/api/broadcast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Internal-Token': internalToken },
    body: JSON.stringify(buildBroadcastPayload(session.tenantId, body)),
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; sent?: number; reason?: string };
  if (!res.ok || data.ok === false) {
    const status = res.status === 429 ? 429 : 502;
    return NextResponse.json({ ok: false, reason: data.reason ?? `Worker failed (${res.status})` }, { status });
  }

  if (await dbReady() && prisma) {
    await prisma.auditLog
      .create({
        data: {
          tenantId: session.tenantId,
          actor: session.userId,
          action: 'BROADCAST_QUEUED',
          metadata: { broadcastId: data.id, recipients: data.sent ?? 0 },
        },
      })
      .catch(() => {});
  }

  return NextResponse.json({ ok: true, id: data.id, sent: data.sent ?? 0 });
}