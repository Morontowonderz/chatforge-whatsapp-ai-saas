import Fastify, { type FastifyInstance, type FastifyRequest, type FastifyReply } from 'fastify';
import { config, requiresLiveDatabase } from './config.js';
import { normalizeMetaWebhook, type IncomingMessage } from './normalize.js';
import { makeAdapter } from './whatsapp/adapter.js';
import { dbReady, haveDb } from './db.js';
import { processIncoming } from './chatflow.js';
import { registerWorkerRoutes } from './routes.js';
import { startWorkers, stopWorkers } from './queue.js';
import { verifyMetaSignature } from './security.js';

const app: FastifyInstance = Fastify({ logger: true });

app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req: FastifyRequest, body: Buffer, done: (err: Error | null, parsed?: unknown) => void) => {
  const raw = body.toString();
  (req as FastifyRequest & { rawBody?: string }).rawBody = raw;
  try {
    req.body = JSON.parse(raw);
    done(null, req.body);
  } catch (err) {
    done(err as Error, undefined);
  }
});

function isInternalRequest(req: FastifyRequest): boolean {
  return Boolean(config.internalToken) && req.headers['x-internal-token'] === config.internalToken;
}
registerWorkerRoutes(app);

// ---- idempotency (dedup) + per-lead rate limiting (in-memory) ----
const seen = new Set<string>();
const rate = new Map<string, number[]>();

function isDuplicate(id: string): boolean {
  if (seen.has(id)) return true;
  seen.add(id);
  if (seen.size > 50_000) seen.clear();
  return false;
}

function rateLimited(from: string): boolean {
  const now = Date.now();
  const window = (rate.get(from) ?? []).filter((t) => now - t < config.rateLimitWindowMs);
  window.push(now);
  rate.set(from, window.slice(-20));
  return window.length > config.rateLimitPerLead;
}

// ---- handler ----
async function handleIncoming(msg: IncomingMessage) {
  if (requiresLiveDatabase() && !(await dbReady())) return { unavailable: 'database' };
  if (isDuplicate(msg.id)) return { skipped: 'duplicate' };
  if (rateLimited(msg.from)) return { skipped: 'rate_limited' };
  const result = await processIncoming(msg);
  // A pre-processing outage has no side effects and can safely be retried.
  if (result.unavailable === 'database') seen.delete(msg.id);
  return result;
}

// ---- routes ----
app.get('/health', async (_req, reply) => {
  const db = await dbReady();
  const unavailable = requiresLiveDatabase() && !db;
  return reply.code(unavailable ? 503 : 200).send({ status: unavailable ? 'unavailable' : 'ok', db, adapter: makeAdapter().name, ts: Date.now() });
});

// WhatsApp webhook GET: verify challenge
app.get('/webhook/whatsapp', async (req, reply) => {
  const q = req.query as Record<string, string>;
  if (q['hub.mode'] === 'subscribe' && q['hub.verify_token'] === config.whatsappVerifyToken) {
    return reply.type('text/plain').send(q['hub.challenge'] || 'OK');
  }
  return reply.code(403).send('VERIFY_FAILED');
});

// WhatsApp webhook POST: receive messages
app.post('/webhook/whatsapp', async (req, reply) => {
  const raw = (req as FastifyRequest & { rawBody?: string }).rawBody ?? '';
  const signature = req.headers['x-hub-signature-256'] as string | undefined;
  if (!verifyMetaSignature(config.whatsappAppSecret, raw, signature)) {
    return reply.code(401).send({ status: 'invalid_signature' });
  }
  const body = req.body;
  const messages = normalizeMetaWebhook(body);
  const results = [];
  for (const m of messages) {
    const result = await handleIncoming(m);
    if (result.unavailable === 'database') return reply.code(503).send({ status: 'database_unavailable' });
    results.push(result);
  }
  return reply.code(200).send({ status: 'ok', processed: messages.length, results });
});

// Simple text ingest for local/testing (mirrors a WhatsApp text message)
app.post('/ingest', async (req, reply) => {
  if (config.nodeEnv === 'production' && !isInternalRequest(req)) {
    return reply.code(401).send({ ok: false, reason: 'UNAUTHORIZED' });
  }
  const body = req.body as { from?: string; text?: string; id?: string; profileName?: string };
  const msg: IncomingMessage = {
    id: body.id ?? `local_${Date.now()}`,
    from: body.from ?? '+2347000000000',
    profileName: body.profileName,
    timestamp: `${Math.floor(Date.now() / 1000)}`,
    type: 'text',
    text: body.text ?? '',
  };
  const result = await handleIncoming(msg);
  if (result.unavailable === 'database') return reply.code(503).send({ ok: false, reason: 'DATABASE_UNAVAILABLE' });
  return reply.code(200).send({ ok: true, result });
});

app.listen({ port: config.port, host: '0.0.0.0' }, (err) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
  startWorkers();
  console.log(`[worker] CHATFORGE worker listening on :${config.port} (adapter=${makeAdapter().name}, db=${haveDb()})`);
});

process.on('SIGINT', () => {
  stopWorkers();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopWorkers();
  process.exit(0);
});
