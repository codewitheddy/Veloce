/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Meta Conversions API (CAPI) Server-Side Event Dispatcher
 * Sends deduplicated server-side conversion events to Graph API v21.0
 * with SHA-256 hashed customer PII, fbp/fbc browser cookies, IP, and User-Agent.
 */

import crypto from 'crypto';
import type { Request } from 'express';
import { getMysqlSiteSettings } from '../../src/lib/mysql-db';

const META_GRAPH_VERSION = process.env.META_API_VERSION || 'v21.0';
const DEFAULT_PIXEL_ID = '1146121417764208';

// In-memory cache for DB-sourced credentials (5-min TTL)
interface CredsCache { pixelId: string; capiToken: string; testCode: string; ts: number }
let _credsCache: CredsCache | null = null;
const CREDS_TTL = 5 * 60 * 1000;

async function getDbCreds(): Promise<{ pixelId: string; capiToken: string; testCode: string }> {
  if (_credsCache && Date.now() - _credsCache.ts < CREDS_TTL) {
    return { pixelId: _credsCache.pixelId, capiToken: _credsCache.capiToken, testCode: _credsCache.testCode };
  }
  try {
    const raw = await getMysqlSiteSettings();
    const seo = raw?.seo_settings
      ? (typeof raw.seo_settings === 'string' ? JSON.parse(raw.seo_settings) : raw.seo_settings)
      : raw?.seo || {};
    _credsCache = {
      pixelId: (seo?.meta_pixel_id || '').trim(),
      capiToken: (seo?.meta_capi_token || '').trim(),
      testCode: (seo?.meta_test_event_code || '').trim(),
      ts: Date.now(),
    };
    return { pixelId: _credsCache.pixelId, capiToken: _credsCache.capiToken, testCode: _credsCache.testCode };
  } catch {
    return { pixelId: '', capiToken: '', testCode: '' };
  }
}

/** Call after saving SEO settings so the cache doesn't serve stale credentials */
export function invalidateMetaCredsCache(): void {
  _credsCache = null;
}

export async function getMetaPixelId(): Promise<string> {
  const envVal = (process.env.META_PIXEL_ID || process.env.VITE_META_PIXEL_ID || '').trim();
  if (envVal) return envVal;
  const { pixelId } = await getDbCreds();
  return pixelId || DEFAULT_PIXEL_ID;
}

export async function getMetaCapiToken(): Promise<string> {
  const envVal = (process.env.META_CAPI_ACCESS_TOKEN || process.env.FACEBOOK_CAPI_TOKEN || '').trim();
  if (envVal) return envVal;
  const { capiToken } = await getDbCreds();
  return capiToken;
}

async function getMetaTestEventCode(): Promise<string> {
  const envVal = (process.env.META_TEST_EVENT_CODE || '').trim();
  if (envVal) return envVal;
  const { testCode } = await getDbCreds();
  return testCode;
}

function sha256Normalize(value: string | null | undefined): string | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return undefined;
  return crypto.createHash('sha256').update(trimmed).digest('hex');
}

/**
 * Normalizes Kenyan & international phone numbers to digits only (E.164 without '+')
 * e.g. "0712 345 678" -> "254712345678", "+254712345678" -> "254712345678"
 */
function normalizePhoneForHash(rawPhone: string | null | undefined): string | undefined {
  if (!rawPhone || typeof rawPhone !== 'string') return undefined;
  let digits = rawPhone.replace(/[^\d]/g, '');
  if (!digits) return undefined;
  if (digits.startsWith('0') && digits.length === 10) {
    digits = `254${digits.slice(1)}`;
  } else if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    digits = `254${digits}`;
  }
  return crypto.createHash('sha256').update(digits).digest('hex');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function extractClientIp(req?: Request): string | undefined {
  if (!req) return undefined;
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.ip || req.socket?.remoteAddress || undefined;
}

export interface MetaCapiUserInput {
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  fullName?: string | null;
  city?: string | null;
  country?: string | null;
  externalId?: string | number | null;
  fbp?: string | null;
  fbc?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
}

export interface MetaCapiEventInput {
  eventName:
    | 'PageView'
    | 'ViewContent'
    | 'Search'
    | 'AddToCart'
    | 'AddToWishlist'
    | 'InitiateCheckout'
    | 'AddPaymentInfo'
    | 'Purchase'
    | 'Lead'
    | 'CompleteRegistration'
    | string;
  eventId?: string;
  eventSourceUrl?: string;
  eventTime?: number;
  actionSource?: 'website' | 'email' | 'app' | 'system_generated' | 'other';
  user?: MetaCapiUserInput;
  customData?: Record<string, any>;
  req?: Request;
}

export function buildUserData(input: MetaCapiUserInput = {}, req?: Request): Record<string, any> {
  const cookies = parseCookies(req?.headers?.cookie);
  const userData: Record<string, any> = {};

  const emailHash = sha256Normalize(input.email);
  if (emailHash) userData.em = [emailHash];

  const phoneHash = normalizePhoneForHash(input.phone);
  if (phoneHash) userData.ph = [phoneHash];

  let firstName = input.firstName?.trim() || '';
  let lastName = input.lastName?.trim() || '';
  if (!firstName && input.fullName) {
    const parts = input.fullName.trim().split(/\s+/);
    firstName = parts[0] || '';
    if (!lastName && parts.length > 1) {
      lastName = parts.slice(1).join(' ');
    }
  }

  const fnHash = sha256Normalize(firstName);
  if (fnHash) userData.fn = [fnHash];

  const lnHash = sha256Normalize(lastName);
  if (lnHash) userData.ln = [lnHash];

  const ctHash = sha256Normalize(input.city || 'nairobi');
  if (ctHash) userData.ct = [ctHash];

  const countryHash = sha256Normalize(input.country || 'ke');
  if (countryHash) userData.country = [countryHash];

  if (input.externalId !== undefined && input.externalId !== null && String(input.externalId).trim()) {
    const extHash = sha256Normalize(String(input.externalId));
    if (extHash) userData.external_id = [extHash];
  }

  const fbp = input.fbp || cookies._fbp;
  if (fbp) userData.fbp = fbp;

  const fbc = input.fbc || cookies._fbc;
  if (fbc) userData.fbc = fbc;

  const ip = input.clientIp || extractClientIp(req);
  if (ip) userData.client_ip_address = ip;

  const ua = input.userAgent || (typeof req?.headers?.['user-agent'] === 'string' ? req.headers['user-agent'] : undefined);
  if (ua) userData.client_user_agent = ua;

  return userData;
}

/**
 * Dispatches an event to Meta Conversions API (CAPI).
 * Gracefully no-ops when META_CAPI_ACCESS_TOKEN is not configured.
 */
export async function sendMetaCapiEvent(input: MetaCapiEventInput): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const accessToken = await getMetaCapiToken();
  if (!accessToken) {
    return { sent: false, skipped: true };
  }

  const pixelId = await getMetaPixelId();
  if (!pixelId) {
    return { sent: false, skipped: true };
  }

  try {
    const eventTime = input.eventTime || Math.floor(Date.now() / 1000);
    const eventId = input.eventId || `srv_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const userData = buildUserData(input.user, input.req);

    const cleanCustomData: Record<string, any> = {};
    if (input.customData && typeof input.customData === 'object') {
      for (const [k, v] of Object.entries(input.customData)) {
        if (v !== undefined && v !== null) cleanCustomData[k] = v;
      }
    }

    const eventPayload: Record<string, any> = {
      event_name: input.eventName,
      event_time: eventTime,
      event_id: eventId,
      action_source: input.actionSource || 'website',
      user_data: userData,
    };

    if (input.eventSourceUrl) {
      eventPayload.event_source_url = input.eventSourceUrl;
    } else if (input.req) {
      const origin = process.env.FRONTEND_URL || 'https://ropenix.co.ke';
      const ref = input.req.headers.referer;
      eventPayload.event_source_url = typeof ref === 'string' && ref.startsWith('http') ? ref : origin;
    }

    if (Object.keys(cleanCustomData).length > 0) {
      eventPayload.custom_data = cleanCustomData;
    }

    const body: Record<string, any> = { data: [eventPayload] };

    const testCode = await getMetaTestEventCode();
    if (testCode) body.test_event_code = testCode;

    const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(`[Meta CAPI] Graph API ${response.status} for ${input.eventName}:`, errText.slice(0, 300));

        // Parse the Graph API error into a human-readable message
        let friendlyError = `HTTP ${response.status}`;
        try {
          const errJson = JSON.parse(errText);
          const msg: string = errJson?.error?.message || errJson?.error?.error_user_msg || '';
          const code: number = errJson?.error?.code || 0;
          const subcode: number = errJson?.error?.error_subcode || 0;

          if (code === 190 || subcode === 463 || subcode === 460) {
            friendlyError = 'Invalid or expired token. Use a System User token from Meta Business Manager → System Users → Generate New Token.';
          } else if (code === 200 || code === 10) {
            friendlyError = 'Token lacks required permissions. Ensure it has ads_management and business_management permissions.';
          } else if (code === 100) {
            friendlyError = `Invalid request: ${msg || 'check your Pixel ID is correct'}`;
          } else if (msg) {
            friendlyError = msg;
          } else {
            friendlyError = `Graph API error ${code}${subcode ? `.${subcode}` : ''}: ${errText.slice(0, 150)}`;
          }
        } catch {
          friendlyError = errText.slice(0, 200) || `HTTP ${response.status}`;
        }

        return { sent: false, error: friendlyError };
      }

      return { sent: true };
    } finally {
      clearTimeout(timeout);
    }
  } catch (err: any) {
    console.warn(`[Meta CAPI] Failed dispatching ${input.eventName}:`, err?.message || err);
    return { sent: false, error: err?.message || 'Unknown CAPI error' };
  }
}

/**
 * Authoritative server-side Purchase CAPI helper.
 * Uses deterministic event_id `purchase_${order.id}` for exact browser Pixel deduplication.
 */
export async function sendOrderPurchaseCapi(
  order: any,
  req?: Request,
  metaHints?: { eventId?: string; eventSourceUrl?: string; fbp?: string; fbc?: string }
): Promise<void> {
  if (!order || !order.id) return;

  const rawItems: any[] = Array.isArray(order.items) ? order.items : [];
  const contents = rawItems.filter(Boolean).map((it: any) => {
    const pid = String(it.productId ?? it.product_id ?? it.id ?? 'item');
    const qty = Number(it.quantity) || 1;
    const price = Number(it.price ?? it.unit_price ?? 0);
    return { id: pid, quantity: qty, item_price: price };
  });

  const contentIds = contents.map((c) => c.id);
  const numItems = contents.reduce((sum, c) => sum + c.quantity, 0);
  const orderTotal = Number(order.total ?? order.paymentAmount ?? 0);

  await sendMetaCapiEvent({
    eventName: 'Purchase',
    eventId: metaHints?.eventId || `purchase_${String(order.id)}`,
    eventSourceUrl: metaHints?.eventSourceUrl || `${process.env.FRONTEND_URL || 'https://ropenix.co.ke'}/checkout`,
    req,
    user: {
      email: order.customerEmail || order.customer_email || order.email,
      phone: order.customerPhone || order.customer_phone || order.phone,
      fullName: order.customerName || order.customer_name,
      externalId: order.userId || order.user_id || undefined,
      fbp: metaHints?.fbp,
      fbc: metaHints?.fbc,
    },
    customData: {
      currency: 'KES',
      value: orderTotal,
      order_id: String(order.id),
      content_type: 'product',
      content_ids: contentIds,
      contents,
      num_items: numItems,
    },
  });
}
