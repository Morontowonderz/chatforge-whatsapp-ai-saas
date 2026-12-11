import test from 'node:test';
import assert from 'node:assert/strict';
import { createToolkit } from '../packages/ai-agent-core/src/tools.js';

const calls: Array<[string, any]> = [];
const clients = {
  getProductInfo: () => ({ ok: true, data: { name: 'x', priceNgn: 1, inStock: true } }),
  createLead: () => ({ ok: true, data: { leadId: 'l', status: 'NEW' } }),
  updateLeadStatus: (input: any) => { calls.push(['status', input]); return { ok: true, data: { leadId: input.leadId ?? '', status: input.status ?? '' } }; },
  requestPayment: (input: any) => { calls.push(['payment', input]); return { ok: true, data: { link: 'l', reference: 'r', amountNgn: input.amountNgn ?? 0 } }; },
  scheduleFollowUp: (input: any) => { calls.push(['followup', input]); return { ok: true, data: { scheduled: 1, nextInHours: 2 } }; },
  getConversationHistory: () => ({ ok: true, data: { messages: [] } }),
};

const tools = createToolkit(clients);
const ctx = { tenantId: 'tenant1', leadKey: 't:tenant1:lead_abc', messages: [], profile: {}, now: () => new Date() };
const tool = (name: string) => tools.find((t) => t.name === name)!;

test('updateLeadStatus injects the DB lead id and picks WON/LOST/QUALIFIED', () => {
  const t = tool('updateLeadStatus');
  assert.equal(t.extract!('I want to buy one').status, 'WON');
  assert.equal(t.extract!('not interested').status, 'LOST');
  assert.equal(t.extract!('hello').status, 'QUALIFIED');

  t.execute({ status: 'QUALIFIED' } as any, ctx);
  assert.deepEqual(calls.at(-1), ['status', { leadId: 'lead_abc', status: 'QUALIFIED' }]);
});

test('requestPayment and scheduleFollowUp inject the lead id and trigger', () => {
  tool('requestPayment').execute({ amountNgn: 5000 } as any, ctx);
  assert.equal(calls.at(-1)![1].leadId, 'lead_abc');

  tool('scheduleFollowUp').execute({ trigger: 'QUOTE_SENT' } as any, ctx);
  assert.equal(calls.at(-1)![1].leadId, 'lead_abc');
  assert.equal(calls.at(-1)![1].trigger, 'QUOTE_SENT');
});