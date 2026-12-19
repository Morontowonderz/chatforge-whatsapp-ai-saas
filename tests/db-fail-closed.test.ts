import test from 'node:test';
import assert from 'node:assert/strict';
import { requiresLiveDatabase } from '../apps/worker/src/config.js';

test('production forbids demo data even without a WhatsApp token', () => {
  assert.equal(requiresLiveDatabase({ nodeEnv: 'production', whatsappToken: '' }), true);
});
test('a real WhatsApp token forbids demo data in every environment', () => {
  assert.equal(requiresLiveDatabase({ nodeEnv: 'development', whatsappToken: 'test-token' }), true);
});
test('local development without a live adapter retains the mock workflow', () => {
  assert.equal(requiresLiveDatabase({ nodeEnv: 'development', whatsappToken: '' }), false);
});
