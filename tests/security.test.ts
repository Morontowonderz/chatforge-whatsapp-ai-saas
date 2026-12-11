import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyMetaSignature, verifyPaystackSignature } from '../apps/worker/src/security.js';

const secret = 'test-app-secret';
const body = '{"a":1}';
const metaSignature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
const paystackSignature = createHmac('sha512', secret).update(body).digest('hex');

test('accepts valid Meta and Paystack signatures', () => {
  assert.equal(verifyMetaSignature(secret, body, metaSignature), true);
  assert.equal(verifyPaystackSignature(secret, body, paystackSignature), true);
});

test('rejects missing, malformed, and mismatched signatures', () => {
  assert.equal(verifyMetaSignature(secret, body, undefined), false);
  assert.equal(verifyMetaSignature(secret, body, 'sha256=deadbeef'), false);
  assert.equal(verifyMetaSignature(secret, body, `sha256=${'0'.repeat(64)}`), false);
  assert.equal(verifyPaystackSignature(secret, body, undefined), false);
  assert.equal(verifyPaystackSignature(secret, body, 'deadbeef'), false);
  assert.equal(verifyPaystackSignature(secret, body, `${'0'.repeat(64)}0`), false);
});