import { prisma, haveDb } from './db.js';
import type { FollowUpTrigger } from '@chatforge/shared-types';

/**
 * Follow-up scheduling. Phase 3 swaps the pure-Prisma path for BullMQ workers
 * (REDIS_URL) and keeps this as the plan builder + enqueuer.
 */
const FOLLOW_UP_HOURS: Record<FollowUpTrigger, number[]> = {
  NEW_LEAD: [2, 24, 72],
  QUOTE_SENT: [24],
  PAYMENT_SENT_PENDING_48H: [48],
  NO_REPLY_24H: [24],
};

const FOLLOW_UP_CONTENT: Record<FollowUpTrigger, string> = {
  NEW_LEAD: 'Wetin I fit help you? We still get nice styles for you. 🛍️',
  QUOTE_SENT: 'Abeg, you still dey interested for your order? Make I help you finish am. 😊',
  PAYMENT_SENT_PENDING_48H: 'Hello! Your payment link still dey open — no rush, but we dey ready to ship once payment confirm. 🙏',
  NO_REPLY_24H: 'We dey still dey here for you — if you get any question, just reply. 🙂',
};

export function followUpPlan(trigger: FollowUpTrigger) {
  return { hours: FOLLOW_UP_HOURS[trigger] ?? [24], content: FOLLOW_UP_CONTENT[trigger] ?? FOLLOW_UP_CONTENT.NO_REPLY_24H };
}

export async function scheduleForLead(leadId: string, trigger: FollowUpTrigger, tenantId: string) {
  const { hours, content } = followUpPlan(trigger);

  if (!haveDb() || !prisma) {
    console.log(`[followup] (mock) would schedule ${trigger} for lead ${leadId} at ${hours.map((h) => `${h}h`).join(', ')}`);
    return { scheduled: hours.length };
  }

  const created: { id: string }[] = [];
  for (const h of hours) {
    const sendAt = new Date(Date.now() + h * 3600_000);
    created.push(await prisma.scheduledMessage.create({
      data: { tenantId, leadId, sendAt, status: 'PENDING', content },
    }));
  }
  console.log(`[followup] scheduled ${created.length} messages for ${leadId} (${trigger})`);
  return { scheduled: created.length, firstId: created[0]?.id };
}
