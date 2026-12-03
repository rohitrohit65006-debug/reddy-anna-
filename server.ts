import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import {
  buildCrmLeadPayload,
  buildWebsiteLeadPayload,
  sendMetaLeadEvent,
  type CrmLeadInput,
} from './server/metaConversionsApi.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXAMPLE_EMAIL_HASH =
  '7b17fb0bd173f625b58636fb796407c22b3d16fc78302d79f0fd30c2fc2fc068';
const EXAMPLE_PHONE_HASH =
  '6069d14bf122fdfd931dc7beb58e5dfbba395b1faf05bdcd42d12358d63d8599';
const EXAMPLE_LEAD_ID = 1234567890123456;

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getClientIp(req: Request): string | undefined {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || undefined;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 10 &&
    value.every((item) => typeof item === 'string' && item.trim().length > 0 && item.length <= 256)
  );
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', true);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Server-side Meta Conversions API Lead event for genuine landing-page WhatsApp CTA clicks
  app.post('/api/meta/lead', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object' || body.source !== 'whatsapp_click') {
      res.status(400).json({ ok: false, error: 'Invalid lead event source.' });
      return;
    }

    const eventId =
      typeof body.eventId === 'string' && body.eventId.trim().length > 0 && body.eventId.length <= 128
        ? body.eventId.trim()
        : undefined;

    const eventSourceUrl =
      typeof body.eventSourceUrl === 'string' &&
      body.eventSourceUrl.length <= 2048 &&
      isValidHttpUrl(body.eventSourceUrl)
        ? body.eventSourceUrl
        : undefined;

    const fbp =
      typeof body.fbp === 'string' && body.fbp.trim().length > 0 && body.fbp.length <= 256
        ? body.fbp.trim()
        : undefined;

    const fbc =
      typeof body.fbc === 'string' && body.fbc.trim().length > 0 && body.fbc.length <= 256
        ? body.fbc.trim()
        : undefined;

    const payload = buildWebsiteLeadPayload(
      {
        eventId,
        eventSourceUrl,
        clientIpAddress: getClientIp(req),
        clientUserAgent: req.get('user-agent') || undefined,
        fbp,
        fbc,
      },
      process.env.META_TEST_EVENT_CODE,
    );

    try {
      const result = await sendMetaLeadEvent(payload);
      if (!result.configured) {
        res.status(503).json({
          ok: false,
          configured: false,
          missingConfig: result.missingConfig,
          error: result.error,
        });
        return;
      }

      if (!result.sent) {
        res.status(result.status || 502).json({
          ok: false,
          configured: true,
          error: result.error,
          details: result.response,
        });
        return;
      }

      res.status(200).json({ ok: true, configured: true, meta: result.response });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Failed to reach Meta Conversions API.',
      });
    }
  });

  // Server-side Meta Conversions API CRM Lead event preserving the exact system_generated CRM schema
  app.post('/api/meta/crm-lead', async (req: Request, res: Response) => {
    const webhookSecret = process.env.META_CRM_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      res.status(503).json({
        ok: false,
        configured: false,
        missingConfig: ['META_CRM_WEBHOOK_SECRET'],
        error: 'CRM webhook secret is not configured on the server.',
      });
      return;
    }

    const authHeader = req.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const headerSecret = req.get('x-webhook-secret')?.trim() || bearerToken;

    if (!headerSecret || !safeEqual(headerSecret, webhookSecret)) {
      res.status(401).json({ ok: false, error: 'Unauthorized CRM lead request.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
      return;
    }

    const em = body.em !== undefined ? body.em : undefined;
    const ph = body.ph !== undefined ? body.ph : undefined;

    if (em !== undefined && !isStringArray(em)) {
      res.status(400).json({ ok: false, error: 'Invalid em array.' });
      return;
    }
    if (ph !== undefined && !isStringArray(ph)) {
      res.status(400).json({ ok: false, error: 'Invalid ph array.' });
      return;
    }

    const email =
      typeof body.email === 'string' && body.email.length <= 256 ? body.email : undefined;
    const phone =
      typeof body.phone === 'string' && body.phone.length <= 64 ? body.phone : undefined;
    const leadId =
      typeof body.lead_id === 'number' && Number.isSafeInteger(body.lead_id) && body.lead_id > 0
        ? body.lead_id
        : undefined;
    const eventTime =
      typeof body.event_time === 'number' && Number.isFinite(body.event_time) && body.event_time > 0
        ? body.event_time
        : undefined;
    const leadEventSource =
      typeof body.lead_event_source === 'string' && body.lead_event_source.length <= 128
        ? body.lead_event_source
        : undefined;

    // Guard against accidentally dispatching the example customer identifiers for real leads
    if (
      em?.some((v) => v.toLowerCase() === EXAMPLE_EMAIL_HASH) ||
      ph?.some((v) => v.toLowerCase() === EXAMPLE_PHONE_HASH) ||
      leadId === EXAMPLE_LEAD_ID
    ) {
      res.status(400).json({
        ok: false,
        error: 'Example customer identifiers cannot be submitted as real leads.',
      });
      return;
    }

    let payload;
    try {
      const input: CrmLeadInput = {
        em,
        ph,
        email,
        phone,
        lead_id: leadId,
        event_time: eventTime,
        lead_event_source: leadEventSource,
      };
      payload = buildCrmLeadPayload(input, process.env.META_TEST_EVENT_CODE);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid CRM lead payload.',
      });
      return;
    }

    try {
      const result = await sendMetaLeadEvent(payload);
      if (!result.configured) {
        res.status(503).json({
          ok: false,
          configured: false,
          missingConfig: result.missingConfig,
          error: result.error,
        });
        return;
      }

      if (!result.sent) {
        res.status(result.status || 502).json({
          ok: false,
          configured: true,
          error: result.error,
          details: result.response,
        });
        return;
      }

      res.status(200).json({ ok: true, configured: true, meta: result.response });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Failed to reach Meta Conversions API.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
