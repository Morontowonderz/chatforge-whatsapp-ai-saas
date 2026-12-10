export interface BroadcastBody {
  name?: string;
  content?: string;
  audience?: string;
  pidgin?: boolean;
  /** Ignored: the session tenant is authoritative and must not be overridden by the body. */
  tenantId?: string;
}

export function buildBroadcastPayload(sessionTenantId: string, body: BroadcastBody) {
  return {
    tenantId: sessionTenantId,
    name: (body.name || '').trim(),
    content: (body.content || '').trim(),
    audienceFilter: { audience: body.audience ?? 'all', pidgin: body.pidgin ?? true },
  };
}