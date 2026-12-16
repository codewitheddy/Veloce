/**
 * Google Analytics 4 (GA4) & Meta Pixel + CAPI Analytics Integration
 * Measurement ID: G-XY15BE6DS1
 *
 * Safe helper checking window.gtag / window.fbq exists before calling it so nothing breaks
 * if an ad blocker or privacy extension stops the script, while mirroring key funnel
 * events to first-party Meta Conversions API (CAPI) with matching event_id for deduplication.
 *
 * Strict Privacy Guidelines:
 * - Storefront pages and user actions only (admin actions/pages are completely excluded).
 * - Standardized currency "KES" used across all events.
 */

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    fbq?: (...args: any[]) => void;
    _fbq?: any;
  }
}

export const GA_MEASUREMENT_ID = 'G-XY15BE6DS1';
export const META_PIXEL_ID =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_META_PIXEL_ID) ||
  '1146121417764208';
export const GA_CURRENCY = 'KES';

/**
 * Generates a unique deterministic-safe event ID for Meta Pixel <-> CAPI deduplication
 */
export function generateMetaEventId(prefix = 'evt'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

/**
 * Reads _fbp and _fbc cookies (or URL fbclid) for high Meta Event Match Quality
 */
export function getMetaCookies(): { fbp?: string; fbc?: string } {
  if (typeof document === 'undefined' || typeof window === 'undefined') return {};
  const result: { fbp?: string; fbc?: string } = {};
  try {
    const cookieStr = document.cookie || '';
    for (const part of cookieStr.split(';')) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === '_fbp' && v) result.fbp = decodeURIComponent(v);
      if (k === '_fbc' && v) result.fbc = decodeURIComponent(v);
    }
    if (!result.fbc) {
      const fbclid = new URLSearchParams(window.location.search).get('fbclid');
      if (fbclid) {
        result.fbc = `fb.1.${Date.now()}.${fbclid}`;
      }
    }
  } catch {}
  return result;
}

function getCachedMarketingConsent(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem('veloce_cookie_consent') || localStorage.getItem('cookie_consent');
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.preferences === 'object' && typeof parsed.preferences.marketing === 'boolean') {
      return parsed.preferences.marketing;
    }
  } catch {}
  return true;
}

function getCachedUserMatchingHints(): {
  email?: string;
  phone?: string;
  fullName?: string;
  externalId?: string;
} {
  if (typeof window === 'undefined') return {};
  try {
    const rawUser = localStorage.getItem('veloce_user');
    if (rawUser) {
      const u = JSON.parse(rawUser);
      return {
        email: u?.email || undefined,
        phone: u?.phone || undefined,
        fullName: u?.name || undefined,
        externalId: u?.id ? String(u.id) : undefined,
      };
    }
  } catch {}
  return {};
}

/**
 * Applies user consent preferences to GA4 Consent Mode & Meta Pixel
 */
export function applyTrackingConsent(prefs: { analytics?: boolean; marketing?: boolean }): void {
  if (typeof window === 'undefined') return;
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: prefs.analytics === false ? 'denied' : 'granted',
        ad_storage: prefs.marketing === false ? 'denied' : 'granted',
        ad_user_data: prefs.marketing === false ? 'denied' : 'granted',
        ad_personalization: prefs.marketing === false ? 'denied' : 'granted',
      });
    }
    if (typeof window.fbq === 'function') {
      window.fbq('consent', prefs.marketing === false ? 'revoke' : 'grant');
    }
  } catch {}
}

/**
 * Enables Meta Pixel Advanced Matching for logged-in storefront customers
 */
export function syncMetaAdvancedMatching(user?: {
  email?: string;
  phone?: string;
  name?: string;
  id?: string | number;
} | null): void {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  if (window.location.pathname.startsWith('/admin')) return;
  if (!user || !user.email) return;

  try {
    const parts = (user.name || '').trim().split(/\s+/);
    const fn = parts[0]?.toLowerCase() || undefined;
    const ln = parts.length > 1 ? parts.slice(1).join(' ').toLowerCase() : undefined;
    let ph = (user.phone || '').replace(/[^\d]/g, '');
    if (ph.startsWith('0') && ph.length === 10) ph = `254${ph.slice(1)}`;
    else if ((ph.startsWith('7') || ph.startsWith('1')) && ph.length === 9) ph = `254${ph}`;

    const activePixelId = (window as any).__activeMetaPixelId || META_PIXEL_ID;
    window.fbq('init', activePixelId, {
      em: user.email.trim().toLowerCase(),
      ...(ph ? { ph } : {}),
      ...(fn ? { fn } : {}),
      ...(ln ? { ln } : {}),
      country: 'ke',
      ...(user.id ? { external_id: String(user.id) } : {}),
    });
  } catch {}
}

/**
 * Ensures Meta Pixel script has loaded before firing events.
 * Polls with exponential backoff to avoid blocking.
 * Resolves within 5 seconds regardless.
 */
let pixelLoadedPromise: Promise<void> | null = null;

function ensurePixelLoaded(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));

  if (typeof window.fbq === 'function' && (window.fbq as any).loaded) {
    return Promise.resolve();
  }

  if (pixelLoadedPromise) {
    return pixelLoadedPromise;
  }

  pixelLoadedPromise = new Promise((resolve) => {
    if (typeof window.fbq === 'function') {
      resolve();
      return;
    }

    let attempts = 0;
    let delay = 10;
    const startTime = Date.now();
    const MAX_WAIT = 5000;

    const checkPixel = () => {
      attempts++;

      if (typeof window.fbq === 'function') {
        pixelLoadedPromise = null;
        resolve();
        return;
      }

      if (Date.now() - startTime > MAX_WAIT) {
        pixelLoadedPromise = null;
        resolve();
        return;
      }

      delay = Math.min(delay * 1.5, 500);
      setTimeout(checkPixel, delay);
    };

    checkPixel();
  });

  return pixelLoadedPromise;
}

/**
 * Sends a non-blocking keepalive mirror of a Meta Pixel event to the server-side CAPI endpoint
 */
function dispatchMetaCapiBridge(
  eventName: string,
  eventId: string,
  customData?: Record<string, any>,
  extraUser?: { email?: string; phone?: string; fullName?: string }
): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/admin')) return;
  if (!getCachedMarketingConsent()) return;

  try {
    const cookies = getMetaCookies();
    const cachedUser = getCachedUserMatchingHints();
    const payload = {
      eventName,
      eventId,
      eventSourceUrl: window.location.href,
      fbp: cookies.fbp,
      fbc: cookies.fbc,
      customData,
      user: {
        ...cachedUser,
        ...extraUser,
      },
    };

    void fetch('/api/analytics/meta-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

export interface TrackMetaEventOptions {
  eventId?: string;
  sendToCapi?: boolean;
  skipPixel?: boolean;
  user?: { email?: string; phone?: string; fullName?: string };
}

/**
 * Generic safe Meta Pixel + CAPI event dispatcher.
 * Passes matching eventID to both fbq() and /api/analytics/meta-event for deduplication.
 */
export async function trackMetaEvent(
  name: string,
  params?: Record<string, any>,
  options: TrackMetaEventOptions = {}
): Promise<void> {
  if (typeof window === 'undefined') return;

  // Safeguard: Never track administrative operations or console paths
  if (window.location.pathname.startsWith('/admin')) {
    return;
  }

  const eventId = options.eventId || generateMetaEventId(name.toLowerCase());
  const shouldSendCapi = options.sendToCapi !== false;

  // Fire first-party server CAPI mirror immediately (even if ad blockers block fbevents.js)
  if (shouldSendCapi) {
    dispatchMetaCapiBridge(name, eventId, params, options.user);
  }

  if (options.skipPixel) {
    return;
  }

  try {
    await ensurePixelLoaded();

    if (typeof window.fbq === 'function') {
      if (params && Object.keys(params).length > 0) {
        window.fbq('track', name, params, { eventID: eventId });
      } else {
        window.fbq('track', name, {}, { eventID: eventId });
      }
    }
  } catch (err) {
    console.warn('[Meta Pixel] Event dispatch notice:', { name, error: String(err) });
  }
}

/**
 * Generic safe event dispatcher for Google Analytics.
 */
export function trackEvent(name: string, params: Record<string, any> = {}): void {
  if (typeof window === 'undefined') return;

  if (window.location.pathname.startsWith('/admin')) {
    return;
  }

  if (typeof window.gtag === 'function') {
    try {
      window.gtag('event', name, params);
    } catch (err) {
      console.warn('[GA4] Event dispatch notice:', name, err);
    }
  }
}

/**
 * SPA Page View tracking event for GA4.
 */
export function trackPageView(page_path?: string, page_title?: string, page_location?: string): void {
  if (typeof window === 'undefined') return;

  if (window.location.pathname.startsWith('/admin')) {
    return;
  }

  const path = page_path || (window.location.pathname + window.location.search);
  const location = page_location || window.location.href;
  const title = page_title || (typeof document !== 'undefined' ? document.title : '');

  trackEvent('page_view', {
    page_path: path,
    page_location: location,
    page_title: title,
  });
}

export interface GA4Item {
  item_id: string;
  item_name: string;
  price?: number;
  quantity?: number;
  item_category?: string;
  item_variant?: string;
  currency?: string;
  index?: number;
}

/**
 * Formats product details to standard GA4 item object without PII
 */
export function formatProductToGA4Item(
  product?: { id?: string | number; productId?: string | number; name?: string; title?: string; price?: number | string; category?: string } | null,
  quantity = 1,
  selectedVars?: Record<string, string>,
  index?: number
): GA4Item {
  const prod = product || {};
  const id = prod.id ?? prod.productId ?? 'item';
  const name = prod.name ?? prod.title ?? 'Product';
  const price = Number(prod.price) || 0;
  const qty = quantity > 0 ? quantity : 1;

  const item: GA4Item = {
    item_id: String(id),
    item_name: String(name),
    price,
    quantity: qty,
    currency: GA_CURRENCY,
  };

  if (prod.category) {
    item.item_category = prod.category;
  }

  if (selectedVars && typeof selectedVars === 'object' && Object.keys(selectedVars).length > 0) {
    item.item_variant = Object.entries(selectedVars)
      .map(([k, v]) => `${k}:${v}`)
      .join(', ');
  }

  if (typeof index === 'number') {
    item.index = index;
  }

  return item;
}

/**
 * 1. view_item_list (Product listing pages / collections)
 */
export function trackViewItemList(
  products: Array<{ id?: string | number; productId?: string | number; name?: string; title?: string; price?: number | string; category?: string }>,
  listName = 'Catalog',
  listId = 'store_catalog'
): void {
  if (!products || products.length === 0) return;

  trackEvent('view_item_list', {
    item_list_name: listName,
    item_list_id: listId,
    items: products.slice(0, 30).map((p, idx) => formatProductToGA4Item(p, 1, undefined, idx + 1)),
  });
}

/**
 * 2. view_item (Product detail pages)
 */
export async function trackViewItem(
  product: { id?: string | number; productId?: string | number; name?: string; title?: string; price?: number | string; category?: string },
  selectedVars?: Record<string, string>
): Promise<void> {
  if (!product) return;

  const price = Number(product.price) || 0;
  const prodId = String(product.id ?? product.productId ?? (product as any).product_id ?? 'item');

  trackEvent('view_item', {
    currency: GA_CURRENCY,
    value: price,
    items: [formatProductToGA4Item(product, 1, selectedVars)],
  });

  await trackMetaEvent('ViewContent', {
    content_name: product.name ?? product.title ?? 'Product',
    content_category: product.category || 'General',
    content_ids: [prodId],
    content_type: 'product',
    value: price,
    currency: GA_CURRENCY,
    contents: [{ id: prodId, quantity: 1, item_price: price }],
  });
}

/**
 * 2b. search (Catalog search)
 */
export async function trackSearch(searchTerm: string, resultIds: string[] = []): Promise<void> {
  const cleanQuery = (searchTerm || '').trim();
  if (cleanQuery.length < 2) return;

  trackEvent('search', {
    search_term: cleanQuery,
  });

  await trackMetaEvent('Search', {
    search_string: cleanQuery,
    content_type: 'product',
    ...(resultIds.length > 0 ? { content_ids: resultIds.slice(0, 10) } : {}),
  });
}

/**
 * 2c. add_to_wishlist
 */
export async function trackAddToWishlist(
  product: { id?: string | number; productId?: string | number; name?: string; title?: string; price?: number | string; category?: string }
): Promise<void> {
  if (!product) return;
  const price = Number(product.price) || 0;
  const prodId = String(product.id ?? product.productId ?? (product as any).product_id ?? 'item');

  trackEvent('add_to_wishlist', {
    currency: GA_CURRENCY,
    value: price,
    items: [formatProductToGA4Item(product, 1)],
  });

  await trackMetaEvent('AddToWishlist', {
    content_name: product.name ?? product.title ?? 'Product',
    content_category: product.category || 'General',
    content_ids: [prodId],
    content_type: 'product',
    value: price,
    currency: GA_CURRENCY,
  });
}

/**
 * 3. add_to_cart
 */
export async function trackAddToCart(
  product: { id?: string | number; productId?: string | number; name?: string; title?: string; price?: number | string; category?: string },
  quantity = 1,
  selectedVars?: Record<string, string>
): Promise<void> {
  if (!product || quantity <= 0) return;

  const qty = quantity;
  const price = Number(product.price) || 0;
  const prodId = String(product.id ?? product.productId ?? (product as any).product_id ?? 'item');

  trackEvent('add_to_cart', {
    currency: GA_CURRENCY,
    value: price * qty,
    items: [formatProductToGA4Item(product, qty, selectedVars)],
  });

  await trackMetaEvent('AddToCart', {
    content_name: product.name ?? product.title ?? 'Product',
    content_category: product.category || 'General',
    content_ids: [prodId],
    content_type: 'product',
    value: price * qty,
    currency: GA_CURRENCY,
    contents: [{ id: prodId, quantity: qty, item_price: price }],
  });
}

/**
 * 4. remove_from_cart
 */
export function trackRemoveFromCart(
  product: { id?: string | number; productId?: string | number; name?: string; title?: string; price?: number | string; category?: string },
  quantity = 1,
  selectedVars?: Record<string, string>
): void {
  if (!product) return;

  const qty = quantity > 0 ? quantity : 1;
  const price = Number(product.price) || 0;
  trackEvent('remove_from_cart', {
    currency: GA_CURRENCY,
    value: price * qty,
    items: [formatProductToGA4Item(product, qty, selectedVars)],
  });
}

/**
 * 5. view_cart
 */
export function trackViewCart(
  cartItems: Array<any>,
  totalValue?: number
): void {
  if (!cartItems || cartItems.length === 0) return;

  const items = cartItems
    .filter(Boolean)
    .map((ci) => {
      const prod = ci.product || ci;
      return formatProductToGA4Item(prod, ci.quantity, ci.selectedVariations);
    });

  const calculatedTotal = cartItems.reduce((acc, ci) => {
    const prod = ci.product || ci;
    return acc + (Number(prod?.price) || 0) * (Number(ci.quantity) || 1);
  }, 0);

  trackEvent('view_cart', {
    currency: GA_CURRENCY,
    value: totalValue !== undefined ? Number(totalValue) : calculatedTotal,
    items,
  });
}

/**
 * Meta Pixel InitiateCheckout Event
 */
export async function trackInitiateCheckout(
  cartItems: Array<any>,
  totalValue?: number
): Promise<void> {
  if (!cartItems || cartItems.length === 0) return;

  const itemIds = cartItems
    .filter(Boolean)
    .map((ci) => String((ci.product || ci)?.id ?? (ci.product || ci)?.productId ?? 'item'));
  const numItems = cartItems.reduce((acc, ci) => acc + (Number(ci.quantity) || 1), 0);

  const calculatedTotal = cartItems.reduce((acc, ci) => {
    const prod = ci.product || ci;
    return acc + (Number(prod?.price) || 0) * (Number(ci.quantity) || 1);
  }, 0);

  const val = totalValue !== undefined ? Number(totalValue) : calculatedTotal;

  const contents = cartItems.filter(Boolean).map((ci) => {
    const prod = ci.product || ci;
    const pid = String(prod?.id ?? ci.productId ?? 'item');
    const pPrice = Number(prod?.price ?? ci.price) || 0;
    const qty = Number(ci.quantity) || 1;
    return { id: pid, quantity: qty, item_price: pPrice };
  });

  await trackMetaEvent('InitiateCheckout', {
    content_ids: itemIds,
    content_type: 'product',
    num_items: numItems,
    value: val,
    currency: GA_CURRENCY,
    contents,
  });
}

/**
 * 6. begin_checkout (GA4 begin_checkout; Meta InitiateCheckout is handled separately to prevent duplicate firing)
 */
export async function trackBeginCheckout(
  cartItems: Array<any>,
  totalValue?: number,
  includeMeta = false
): Promise<void> {
  if (!cartItems || cartItems.length === 0) return;

  const items = cartItems
    .filter(Boolean)
    .map((ci) => {
      const prod = ci.product || ci;
      return formatProductToGA4Item(prod, ci.quantity, ci.selectedVariations);
    });

  const calculatedTotal = cartItems.reduce((acc, ci) => {
    const prod = ci.product || ci;
    return acc + (Number(prod?.price) || 0) * (Number(ci.quantity) || 1);
  }, 0);

  const val = totalValue !== undefined ? Number(totalValue) : calculatedTotal;

  trackEvent('begin_checkout', {
    currency: GA_CURRENCY,
    value: val,
    items,
  });

  if (includeMeta) {
    await trackInitiateCheckout(cartItems, val);
  }
}

/**
 * 7. add_payment_info
 */
export async function trackAddPaymentInfo(
  cartItems: Array<any>,
  totalValue: number,
  paymentType: 'M-Pesa' | 'Cash on Delivery' | string
): Promise<void> {
  const items = (cartItems || [])
    .filter(Boolean)
    .map((ci) => {
      const prod = ci.product || ci;
      return formatProductToGA4Item(prod, ci.quantity, ci.selectedVariations);
    });

  trackEvent('add_payment_info', {
    currency: GA_CURRENCY,
    value: Number(totalValue) || 0,
    payment_type: paymentType,
    items,
  });

  const itemIds = (cartItems || [])
    .filter(Boolean)
    .map((ci) => String((ci.product || ci)?.id ?? (ci.product || ci)?.productId ?? 'item'));
  await trackMetaEvent('AddPaymentInfo', {
    content_ids: itemIds,
    content_type: 'product',
    value: Number(totalValue) || 0,
    currency: GA_CURRENCY,
  });
}

/**
 * 7b. generate_lead / Lead (Contact, Bespoke Consultation, Newsletter)
 */
export async function trackLead(
  leadName: string,
  options: { category?: string; value?: number; email?: string; phone?: string; fullName?: string } = {}
): Promise<void> {
  trackEvent('generate_lead', {
    lead_type: leadName,
    ...(options.category ? { item_category: options.category } : {}),
    ...(options.value !== undefined ? { value: options.value, currency: GA_CURRENCY } : {}),
  });

  await trackMetaEvent(
    'Lead',
    {
      content_name: leadName,
      ...(options.category ? { content_category: options.category } : {}),
      ...(options.value !== undefined ? { value: options.value, currency: GA_CURRENCY } : {}),
    },
    {
      user: {
        email: options.email,
        phone: options.phone,
        fullName: options.fullName,
      },
    }
  );
}

/**
 * 7c. sign_up / CompleteRegistration
 */
export async function trackCompleteRegistration(
  method = 'email_otp',
  user?: { email?: string; phone?: string; fullName?: string }
): Promise<void> {
  trackEvent('sign_up', { method });

  await trackMetaEvent(
    'CompleteRegistration',
    {
      content_name: 'Customer Account',
      status: 'registered',
      registration_method: method,
    },
    { user }
  );
}

/**
 * 8. purchase
 * Fires once per order on the order confirmation step.
 * Uses deterministic eventId `purchase_${orderIdStr}` matching server-side CAPI in orders.ts.
 */
export const META_PIXEL_TRACKED_PURCHASES_KEY = 'meta_pixel_purchases_tracked';
const GA4_TRACKED_PURCHASES_KEY = 'ga4_purchases_tracked';

export function getTrackedPurchases(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const metaList = JSON.parse(sessionStorage.getItem(META_PIXEL_TRACKED_PURCHASES_KEY) || '[]');
    const ga4List = JSON.parse(sessionStorage.getItem(GA4_TRACKED_PURCHASES_KEY) || '[]');
    return Array.from(new Set([...metaList, ...ga4List]));
  } catch {
    return [];
  }
}

export function recordPurchaseTracked(orderId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const list = getTrackedPurchases();
    if (!list.includes(orderId)) {
      list.push(orderId);
      sessionStorage.setItem(GA4_TRACKED_PURCHASES_KEY, JSON.stringify(list));
      sessionStorage.setItem(META_PIXEL_TRACKED_PURCHASES_KEY, JSON.stringify(list));
    }
  } catch {}
}

export function isPurchaseTracked(orderId: string | number): boolean {
  return getTrackedPurchases().includes(String(orderId));
}

export async function trackPurchase(order: any): Promise<boolean> {
  if (!order || !order.id) return false;
  const orderIdStr = String(order.id);

  if (isPurchaseTracked(orderIdStr)) {
    return false;
  }
  // Mark tracked synchronously before async pixel wait so concurrent callers cannot double-fire
  recordPurchaseTracked(orderIdStr);

  const rawItems: any[] = Array.isArray(order.items) ? order.items : [];
  const items: GA4Item[] = rawItems
    .filter(Boolean)
    .map((ci: any) => {
      const prod = ci.product || ci;
      const itemId = String(ci.product?.id ?? ci.productId ?? (ci as any).product_id ?? ci.id ?? 'item');
      const itemName = String(prod.name ?? prod.title ?? ci.name ?? 'Item');
      const price = Number(prod.price ?? ci.price) || 0;
      const quantity = Number(ci.quantity) || 1;
      const category = prod.category ?? ci.category ?? undefined;

      const item: GA4Item = {
        item_id: itemId,
        item_name: itemName,
        price,
        quantity,
        currency: GA_CURRENCY,
      };

      if (category) {
        item.item_category = category;
      }

      const vars = ci.selectedVariations || prod.selectedVariations;
      if (vars && typeof vars === 'object' && Object.keys(vars).length > 0) {
        item.item_variant = Object.entries(vars)
          .map(([k, v]) => `${k}:${v}`)
          .join(', ');
      }

      return item;
    });

  const orderTotal = Number(order.total) || 0;
  const tax = order.tax !== undefined ? Number(order.tax) : (order.taxTotal !== undefined ? Number(order.taxTotal) : undefined);
  const shipping = order.deliveryFee !== undefined ? Number(order.deliveryFee) : (order.shippingFee !== undefined ? Number(order.shippingFee) : undefined);
  const coupon = order.couponCode || undefined;

  trackEvent('purchase', {
    transaction_id: orderIdStr,
    value: orderTotal,
    currency: GA_CURRENCY,
    tax,
    shipping,
    coupon,
    items,
  });

  // Meta Pixel Purchase with deterministic eventId matching server-side CAPI (`purchase_${orderIdStr}`)
  const itemIds = items.map((i) => i.item_id);
  const totalQuantity = items.reduce((sum, it) => sum + (it.quantity || 1), 0);
  await trackMetaEvent(
    'Purchase',
    {
      content_ids: itemIds,
      content_type: 'product',
      num_items: totalQuantity,
      value: orderTotal,
      currency: GA_CURRENCY,
      order_id: orderIdStr,
      contents: items.map((it) => ({
        id: it.item_id,
        quantity: it.quantity || 1,
        item_price: it.price || 0,
      })),
    },
    {
      eventId: `purchase_${orderIdStr}`,
      // Server /api/orders already fires CAPI Purchase; enable client CAPI bridge with same event_id as resilient fallback
      sendToCapi: true,
      user: {
        email: order.customerEmail || order.customer_email,
        phone: order.phone || order.customerPhone || order.customer_phone,
        fullName: order.customerName || order.customer_name,
      },
    }
  );

  return true;
}
