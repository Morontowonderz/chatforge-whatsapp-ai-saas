import test from 'node:test';
import assert from 'node:assert/strict';
import { hotLeadUpdate } from '../apps/worker/src/crm.js';

test('hotLeadUpdate requires 3 inquiries and scopes by tenant+lead, never phone', () => {
  assert.equal(hotLeadUpdate('tenant-a', 'lead-1', 2), null);
  assert.deepEqual(hotLeadUpdate('tenant-a', 'lead-1', 3), {
    where: { id: 'lead-1', tenantId: 'tenant-a' },
    data: { customFields: { hot: true } },
  });
});