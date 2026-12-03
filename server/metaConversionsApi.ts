import crypto from 'node:crypto';

export interface MetaCrmLeadPayload {
  data: [
    {
      action_source: 'system_generated';
      custom_data: {
        event_source: 'crm';
        lead_event_source: string;
      };
      event_name: 'Lead';
      event_time: number;
      user_data: {
        em?: string[];
        lead_id?: number;
        ph?: string[];
      };
    },
  ];
  test_event_code?: string;
}

export interface MetaWebsiteLeadPayload {
  data: [
    {
      action_source: 'website';
      event_name: 'Lead';
      event_time: number;
      event_id?: string;
      event_source_url?: string;
      custom_data: {
        content_name: string;
        content_category: string;
      };
      user_data: {
        client_ip_address?: string;
        client_user_agent?: string;
        fbp?: string;
        fbc?: string;
      };
    },
  ];
  test_event_code?: string;
}

/**
 * Exact reference payload structure provided for Meta Conversions API CRM Lead events.
 * Preserved with exact field names and structure; never dispatched with example PII for real leads.
 */
export const META_LEAD_EXAMPLE_PAYLOAD: MetaCrmLeadPayload = {
  data: [
    {
      action_source: 'system_generated',
      custom_data: {
        event_source: 'crm',
        lead_event_source: 'Your CRM',
      },
      event_name: 'Lead',
      event_time: 1673035686,
      user_data: {
        em: [
          '7b17fb0bd173f625b58636fb796407c22b3d16fc78302d79f0fd30c2fc2fc068',
        ],
        lead_id: 1234567890123456,
        ph: [
          '6069d14bf122fdfd931dc7beb58e5dfbba395b1faf05bdcd42d12358d63d8599',
        ],
      },
    },
  ],
};

const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/i;

export function hashSha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function normalizeAndHashEmail(emailOrHash: string): string | undefined {
  const trimmed = emailOrHash.trim();
  if (!trimmed) return undefined;
  if (SHA256_HEX_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return hashSha256(trimmed.toLowerCase());
}

export function normalizeAndHashPhone(phoneOrHash: string): string | undefined {
  const trimmed = phoneOrHash.trim();
  if (!trimmed) return undefined;
  if (SHA256_HEX_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (!digitsOnly) return undefined;
  return hashSha256(digitsOnly);
}

export interface CrmLeadInput {
  em?: string[];
  ph?: string[];
  email?: string;
  phone?: string;
  lead_id?: number;
  event_time?: number;
  lead_event_source?: string;
}

export function buildCrmLeadPayload(
  input: CrmLeadInput,
  testEventCode?: string,
): MetaCrmLeadPayload {
  const hashedEmails = [
    ...(input.em ?? []),
    ...(input.email ? [input.email] : []),
  ]
    .map(normalizeAndHashEmail)
    .filter((v): v is string => Boolean(v));

  const hashedPhones = [
    ...(input.ph ?? []),
    ...(input.phone ? [input.phone] : []),
  ]
    .map(normalizeAndHashPhone)
    .filter((v): v is string => Boolean(v));

  const userData: MetaCrmLeadPayload['data'][0]['user_data'] = {};
  if (hashedEmails.length > 0) {
    userData.em = hashedEmails;
  }
  if (typeof input.lead_id === 'number' && Number.isSafeInteger(input.lead_id) && input.lead_id > 0) {
    userData.lead_id = input.lead_id;
  }
  if (hashedPhones.length > 0) {
    userData.ph = hashedPhones;
  }

  if (!userData.em && !userData.ph && !userData.lead_id) {
    throw new Error('Genuine customer identifier (em, ph, or lead_id) is required for CRM Lead events.');
  }

  const eventTime =
    typeof input.event_time === 'number' && Number.isFinite(input.event_time) && input.event_time > 0
      ? Math.floor(input.event_time)
      : Math.floor(Date.now() / 1000);

  const payload: MetaCrmLeadPayload = {
    data: [
      {
        action_source: 'system_generated',
        custom_data: {
          event_source: 'crm',
          lead_event_source:
            input.lead_event_source?.trim() ||
            process.env.META_LEAD_EVENT_SOURCE?.trim() ||
            'Your CRM',
        },
        event_name: 'Lead',
        event_time: eventTime,
        user_data: userData,
      },
    ],
  };

  if (testEventCode?.trim()) {
    payload.test_event_code = testEventCode.trim();
  }

  return payload;
}

export interface WebsiteLeadInput {
  eventId?: string;
  eventSourceUrl?: string;
  clientIpAddress?: string;
  clientUserAgent?: string;
  fbp?: string;
  fbc?: string;
}

export function buildWebsiteLeadPayload(
  input: WebsiteLeadInput,
  testEventCode?: string,
): MetaWebsiteLeadPayload {
  const userData: MetaWebsiteLeadPayload['data'][0]['user_data'] = {};
  if (input.clientIpAddress) {
    userData.client_ip_address = input.clientIpAddress;
  }
  if (input.clientUserAgent) {
    userData.client_user_agent = input.clientUserAgent;
  }
  if (input.fbp) {
    userData.fbp = input.fbp;
  }
  if (input.fbc) {
    userData.fbc = input.fbc;
  }

  const payload: MetaWebsiteLeadPayload = {
    data: [
      {
        action_source: 'website',
        event_name: 'Lead',
        event_time: Math.floor(Date.now() / 1000),
        ...(input.eventId ? { event_id: input.eventId } : {}),
        ...(input.eventSourceUrl ? { event_source_url: input.eventSourceUrl } : {}),
        custom_data: {
          content_name: 'WhatsApp Contact',
          content_category: 'Lead',
        },
        user_data: userData,
      },
    ],
  };

  if (testEventCode?.trim()) {
    payload.test_event_code = testEventCode.trim();
  }

  return payload;
}

export interface MetaCapiSendResult {
  sent: boolean;
  configured: boolean;
  missingConfig?: string[];
  status?: number;
  response?: unknown;
  error?: string;
}

export async function sendMetaLeadEvent(
  payload: MetaCrmLeadPayload | MetaWebsiteLeadPayload,
): Promise<MetaCapiSendResult> {
  const accessToken = process.env.META_ACCESS_TOKEN?.trim();
  const datasetId = process.env.META_DATASET_ID?.trim();

  const missingConfig: string[] = [];
  if (!accessToken) missingConfig.push('META_ACCESS_TOKEN');
  if (!datasetId) missingConfig.push('META_DATASET_ID');

  if (missingConfig.length > 0) {
    return {
      sent: false,
      configured: false,
      missingConfig,
      error: `Missing required server configuration: ${missingConfig.join(', ')}`,
    };
  }

  if (!/^\d+$/.test(datasetId!)) {
    return {
      sent: false,
      configured: false,
      error: 'Invalid META_DATASET_ID format: expected numeric Dataset / Pixel ID.',
    };
  }

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(datasetId!)}/events`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken!}`,
    },
    body: JSON.stringify(payload),
  });

  const responseBody = await response.json().catch(() => null);

  if (!response.ok) {
    return {
      sent: false,
      configured: true,
      status: response.status,
      response: responseBody,
      error: 'Meta Conversions API rejected the Lead event request.',
    };
  }

  return {
    sent: true,
    configured: true,
    status: response.status,
    response: responseBody,
  };
}
