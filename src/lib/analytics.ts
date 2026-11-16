/**
 * Google Analytics 4 (GA4) Analytics Integration
 * Measurement ID: G-XY15BE6DS1
 * 
 * Safe helper checking window.gtag exists before calling it so nothing breaks
 * if an ad blocker or privacy extension stops the script.
 * 
 * Strict Privacy Guidelines:
 * - Storefront pages and user actions only (admin actions/pages are completely excluded).
 * - No Personal Identifiable Information (PII) such as customer names, phone numbers,
 *   emails, or delivery addresses are ever passed to GA4.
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
 * Generic safe Meta Pixel event dispatcher.
 * Checks window.fbq exists before invocation.
 */
export function trackMetaEvent(name: string, params?: Record<string, any>): void {
  if (typeof window === 'undefined') return;

  // Safeguard: Never track administrative operations or console paths
  if (window.location.pathname.startsWith('/admin')) {
    return;
  }

  if (typeof window.fbq === 'function') {
    try {
      if (params && Object.keys(params).length > 0) {
        window.fbq('track', name, params);
      } else {
        window.fbq('track', name);
      }
    } catch (err) {
      console.warn('[Meta Pixel] Event dispatch notice:', name, err);
    }
  }
}

/**
 * Generic safe event dispatcher for Google Analytics.
 * Checks window.gtag exists before invocation.
 */
export function trackEvent(name: string, params: Record<string, any> = {}): void {
  if (typeof window === 'undefined') return;

  // Safeguard: Never track administrative operations or console paths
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
 * Note: Meta Pixel PageView is handled exclusively by index.html (first load)
 * and MetaPixelTracker.tsx (subsequent SPA route transitions) to avoid duplicate events.
 */
export function trackPageView(page_path?: string, page_title?: string, page_location?: string): void {
  if (typeof window === 'undefined') return;

  // Never track admin pages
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
export function trackViewItem(
  product: { id?: string | number; productId?: string | number; name?: string; title?: string; price?: number | string; category?: string },
  selectedVars?: Record<string, string>
): void {
  if (!product) return;

  const price = Number(product.price) || 0;
  const prodId = String(product.id ?? product.productId ?? 'item');

  trackEvent('view_item', {
    currency: GA_CURRENCY,
    value: price,
    items: [formatProductToGA4Item(product, 1, selectedVars)],
  });

  // Meta Pixel ViewContent
  trackMetaEvent('ViewContent', {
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
 * 3. add_to_cart
 */
export function trackAddToCart(
  product: { id?: string | number; productId?: string | number; name?: string; title?: string; price?: number | string; category?: string },
  quantity = 1,
  selectedVars?: Record<string, string>
): void {
  if (!product) return;

  const qty = quantity > 0 ? quantity : 1;
  const price = Number(product.price) || 0;
  const prodId = String(product.id ?? product.productId ?? 'item');

  trackEvent('add_to_cart', {
    currency: GA_CURRENCY,
    value: price * qty,
    items: [formatProductToGA4Item(product, qty, selectedVars)],
  });

  // Meta Pixel AddToCart
  trackMetaEvent('AddToCart', {
    content_name: product.name ?? product.title ?? 'Product',
    content_category: product.category || 'General',
    content_ids: [prodId],
    content_type: 'product',
    value: price * qty,
    currency: GA_CURRENCY,
    quantity: qty,
    num_items: qty,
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
 * Params: content_ids (array of cart item ids), num_items, value (cart total), currency
 */
export function trackInitiateCheckout(
  cartItems: Array<any>,
  totalValue?: number
): void {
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

  trackMetaEvent('InitiateCheckout', {
    content_ids: itemIds,
    content_type: 'product',
    num_items: numItems,
    value: val,
    currency: GA_CURRENCY,
    contents,
  });
}

/**
 * 6. begin_checkout (GA4 + Meta Pixel InitiateCheckout)
 */
export function trackBeginCheckout(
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

  const val = totalValue !== undefined ? Number(totalValue) : calculatedTotal;

  trackEvent('begin_checkout', {
    currency: GA_CURRENCY,
    value: val,
    items,
  });

  // Track Meta Pixel InitiateCheckout
  trackInitiateCheckout(cartItems, val);
}

/**
 * 7. add_payment_info
 * Fired when the payment method is selected (e.g. M-Pesa or Cash on Delivery)
 */
export function trackAddPaymentInfo(
  cartItems: Array<any>,
  totalValue: number,
  paymentType: 'M-Pesa' | 'Cash on Delivery' | string
): void {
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

  // Meta Pixel AddPaymentInfo
  const itemIds = (cartItems || [])
    .filter(Boolean)
    .map((ci) => String((ci.product || ci)?.id ?? (ci.product || ci)?.productId ?? 'item'));
  trackMetaEvent('AddPaymentInfo', {
    content_ids: itemIds,
    content_type: 'product',
    value: Number(totalValue) || 0,
    currency: GA_CURRENCY,
  });
}

/**
 * 8. purchase
 * Fires once per order on the order confirmation step.
 * Guarded with sessionStorage to strictly avoid duplicate firing on page reload.
 * No customer name, email, phone, or address is transmitted.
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

export function trackPurchase(order: any): boolean {
  if (!order || !order.id) return false;
  const orderIdStr = String(order.id);

  // Guard against duplicate firing on page refresh
  if (isPurchaseTracked(orderIdStr)) {
    return false;
  }

  const rawItems: any[] = Array.isArray(order.items) ? order.items : [];
  const items: GA4Item[] = rawItems
    .filter(Boolean)
    .map((ci: any) => {
      const prod = ci.product || ci;
      const itemId = String(prod.id ?? ci.productId ?? ci.id ?? 'item');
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

  // Meta Pixel Purchase
  const itemIds = items.map((i) => i.item_id);
  const totalQuantity = items.reduce((sum, it) => sum + (it.quantity || 1), 0);
  trackMetaEvent('Purchase', {
    content_ids: itemIds,
    content_type: 'product',
    num_items: totalQuantity,
    value: orderTotal,
    currency: GA_CURRENCY,
    contents: items.map((it) => ({
      id: it.item_id,
      quantity: it.quantity || 1,
      item_price: it.price || 0,
    })),
  });

  recordPurchaseTracked(orderIdStr);
  return true;
}
