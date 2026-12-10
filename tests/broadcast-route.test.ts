import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBroadcastPayload } from '../apps/web/src/lib/broadcast.js';

test('buildBroadcastPayload uses the session tenant and ignores a body tenant', () => {
  const payload = buildBroadcastPayload('tenant-session', {
    tenantId: 'tenant-attacker',
    name: '  n  ',
    content: '  c  ',
    audience: 'hot',
    pidgin: false,
  });
  assert.deepEqual(payload, {
    tenantId: 'tenant-session',
    name: 'n',
    content: 'c',
    audienceFilter: { audience: 'hot', pidgin: false },
  });
});

test('buildBroadcastPayload defaults to all leads and pidgin on', () => {
  assert.deepEqual(buildBroadcastPayload('tenant-session', {}).audienceFilter, { audience: 'all', pidgin: true });
});