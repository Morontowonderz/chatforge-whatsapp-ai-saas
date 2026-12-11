import test from 'node:test';
import assert from 'node:assert/strict';
import { followUpPlan } from '../apps/worker/src/followup.js';

test('follow-up plans include every step, not just the first', () => {
  assert.deepEqual(followUpPlan('NEW_LEAD').hours, [2, 24, 72]);
  assert.equal(followUpPlan('QUOTE_SENT').hours.length, 1);
  assert.equal(followUpPlan('PAYMENT_SENT_PENDING_48H').hours[0], 48);
  assert.ok(followUpPlan('NEW_LEAD').content.length > 0);
});