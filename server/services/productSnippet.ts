/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Semantic SSR HTML Renderer for Search Engines & AI Answer Engines (Googlebot, Bingbot, OAI-SearchBot)
 * Injects real, visible, structured HTML inside <div id="root"> matching the exact URL requested.
 * React 19 cleanly replaces #root on client hydration without affecting interactivity or design.
 */

import { loadProductsCache } from '../routes/products';

interface SsrCacheEntry {
  products: any[];
  ts: number;
}

let _cache: SsrCacheEntry | null = null;
const CACHE_TTL = 3 * 60 * 1000;

export function invalidateProductSnippetCache(): void {
  _cache = null;
}

function escHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function stripTags(str: unknown): string {
  return String(str ?? '')
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatKes(price: number): string {
  return `KSh ${Number(price || 0).toLocaleString('en-KE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

async function getActiveProducts(): Promise<any[]> {
  if (!_cache || Date.now() - _cache.ts > CACHE_TTL) {
    try {
      const all = await loadProductsCache();
      const active = Array.isArray(all)
        ? all.filter(
            (p: any) =>
              p &&
              p.status !== 'Draft' &&
              p.status !== 'Archived' &&
              !p.isHidden &&
              !p.isArchived
          )
        : [];
      _cache = { products: active, ts: Date.now() };
    } catch {
      return [];
    }
  }
  return _cache.products;
}

function buildNavHtml(): string {
  return `<header style="padding:16px 24px;border-bottom:1px solid #e5e7eb;font-family:system-ui,sans-serif;">
  <nav aria-label="Primary Navigation" style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;">
    <a href="/" style="font-weight:600;color:#111827;text-decoration:none;">Ropenix Collections</a>
    <a href="/store">Store</a>
    <a href="/services">Bespoke Services</a>
    <a href="/blog">Journal</a>
    <a href="/contact">Contact &amp; About</a>
    <a href="/shipping-returns">Delivery &amp; Returns</a>
    <a href="/privacy">Privacy Policy</a>
    <a href="/terms">Terms &amp; Conditions</a>
  </nav>
</header>`;
}

function buildFooterHtml(): string {
  return `<footer style="padding:24px;border-top:1px solid #e5e7eb;margin-top:32px;font-family:system-ui,sans-serif;font-size:14px;color:#4b5563;">
  <p><strong>Ropenix Collections</strong> — Nairobi, Kenya • Email: concierge@ropenix.co.ke • Phone: +254 182 180 965 • Currency: KES (KSh)</p>
  <p><a href="/contact">About &amp; Contact</a> | <a href="/shipping-returns">Delivery, Returns &amp; Warranty</a> | <a href="/privacy">Privacy Policy</a> | <a href="/terms">Terms &amp; Conditions</a></p>
</footer>`;
}

function buildProductDetailSsrHtml(product: any, allActive: any[]): string {
  const prodName = String(product.title || product.name || 'Product');
  const price = Number(product.price || 0);
  const priceFormatted = formatKes(price);
  const category = String(product.category || 'Store');
  const brand = product.brand ? String(product.brand) : '';
  const sku = product.sku ? String(product.sku) : '';
  const model = product.model || product.modelNumber ? String(product.model || product.modelNumber) : '';
  const origin = product.countryOfOrigin || product.country_of_origin || '';
  const isInStock =
    product.type === 'digital' ||
    product.type === 'service' ||
    ((product.stock === null || product.stock === undefined || Number(product.stock) > 0) && product.status === 'Active');
  const availabilityText = isInStock ? 'In stock in Kenya' : 'Currently out of stock';
  const desc = stripTags(product.detailedDescription || product.detailed_description || product.description || product.shortDescription);
  const imgUrl = product.imageUrl || product.image_url || (Array.isArray(product.images) ? product.images[0] : '');

  const features: string[] = Array.isArray(product.features) ? product.features.filter(Boolean) : [];
  const specs: Array<{ key?: string; label?: string; value?: string }> = Array.isArray(product.specifications)
    ? product.specifications
    : Array.isArray(product.specs)
    ? product.specs
    : [];

  const related = allActive
    .filter((p: any) => String(p.id) !== String(product.id) && p.category === product.category)
    .slice(0, 6);

  return `${buildNavHtml()}
<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;color:#111827;">
  <nav aria-label="Breadcrumb" style="font-size:13px;color:#6b7280;margin-bottom:16px;">
    <a href="/">Home</a> &rsaquo; <a href="/store">Store</a> &rsaquo; <a href="/store?category=${encodeURIComponent(category)}">${escHtml(category)}</a> &rsaquo; <span>${escHtml(prodName)}</span>
  </nav>
  <article itemscope itemtype="https://schema.org/Product">
    <h1>${escHtml(prodName)}</h1>
    ${imgUrl ? `<img src="${escHtml(imgUrl)}" alt="${escHtml(prodName)}${brand ? ` by ${escHtml(brand)}` : ''} - Kenya" width="600" height="600" style="max-width:420px;height:auto;" />` : ''}
    <p><strong>Price in Kenya:</strong> ${escHtml(priceFormatted)} (KES)</p>
    <p><strong>Availability:</strong> ${escHtml(availabilityText)}</p>
    ${brand ? `<p><strong>Brand:</strong> <a href="/store?brand=${encodeURIComponent(brand)}">${escHtml(brand)}</a></p>` : ''}
    ${sku ? `<p><strong>SKU:</strong> ${escHtml(sku)}</p>` : ''}
    ${model ? `<p><strong>Model:</strong> ${escHtml(model)}</p>` : ''}
    ${origin ? `<p><strong>Origin:</strong> ${escHtml(origin)}</p>` : ''}
    <section aria-labelledby="ssr-desc-h2">
      <h2 id="ssr-desc-h2">Product Overview</h2>
      <p>${escHtml(desc || `${prodName} available to order online in Kenya through Ropenix Collections.`)}</p>
    </section>
    ${
      features.length > 0
        ? `<section aria-labelledby="ssr-feat-h2"><h2 id="ssr-feat-h2">Key Features</h2><ul>${features
            .map((f) => `<li>${escHtml(f)}</li>`)
            .join('')}</ul></section>`
        : ''
    }
    ${
      specs.length > 0
        ? `<section aria-labelledby="ssr-spec-h2"><h2 id="ssr-spec-h2">Technical Specifications</h2><table><tbody>${specs
            .map((s) => `<tr><th align="left">${escHtml(s.key || s.label || '')}</th><td>${escHtml(s.value || '')}</td></tr>`)
            .join('')}</tbody></table></section>`
        : ''
    }
    <section aria-labelledby="ssr-faq-h2">
      <h2 id="ssr-faq-h2">Frequently Asked Questions</h2>
      <dl>
        <dt>What is ${escHtml(prodName)} and what is its price in Kenya?</dt>
        <dd>${escHtml(prodName)} is available on Ropenix Collections for ${escHtml(priceFormatted)} (KES).</dd>
        <dt>Is ${escHtml(prodName)} currently available?</dt>
        <dd>${escHtml(availabilityText)}.</dd>
        <dt>Where does Ropenix deliver and how can I pay?</dt>
        <dd>We deliver across Nairobi and all regions in Kenya via courier and PickUp Mtaani. Customers can pay via M-Pesa, credit/debit card, or Cash on Delivery on eligible orders.</dd>
        <dt>What warranty and return policy applies?</dt>
        <dd>Eligible physical products may qualify for manufacturer warranty terms stated in the product details and our <a href="/shipping-returns">Delivery &amp; Returns Policy</a>.</dd>
      </dl>
    </section>
    ${
      related.length > 0
        ? `<section aria-labelledby="ssr-rel-h2"><h2 id="ssr-rel-h2">Related ${escHtml(category)} in Kenya</h2><ul>${related
            .map((r) => `<li><a href="/store?product=${encodeURIComponent(String(r.id))}">${escHtml(r.name || r.title)} — ${escHtml(formatKes(Number(r.price || 0)))}</a></li>`)
            .join('')}</ul></section>`
        : ''
    }
  </article>
</main>
${buildFooterHtml()}`;
}

function buildCatalogSsrHtml(title: string, intro: string, products: any[], activeFilterLabel?: string): string {
  const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean))).slice(0, 20);
  const brands = Array.from(new Set(products.map((p) => p.brand).filter((b) => b && String(b).toLowerCase() !== 'generic'))).slice(0, 20);
  const itemsHtml = products
    .slice(0, 36)
    .map(
      (p) =>
        `<li><a href="/store?product=${encodeURIComponent(String(p.id))}">${escHtml(p.name || p.title)} — ${escHtml(formatKes(Number(p.price || 0)))}</a>${p.brand ? ` (${escHtml(p.brand)})` : ''}</li>`
    )
    .join('');

  return `${buildNavHtml()}
<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;color:#111827;">
  <h1>${escHtml(title)}</h1>
  <p>${escHtml(intro)}</p>
  ${activeFilterLabel ? `<p>Filtered by: <strong>${escHtml(activeFilterLabel)}</strong></p>` : ''}
  ${
    categories.length > 0
      ? `<section aria-label="Categories"><h2>Browse Categories</h2><ul>${categories
          .map((c) => `<li><a href="/store?category=${encodeURIComponent(String(c))}">${escHtml(c)}</a></li>`)
          .join('')}</ul></section>`
      : ''
  }
  ${
    brands.length > 0
      ? `<section aria-label="Brands"><h2>Shop by Brand</h2><ul>${brands
          .map((b) => `<li><a href="/store?brand=${encodeURIComponent(String(b))}">${escHtml(b)}</a></li>`)
          .join('')}</ul></section>`
      : ''
  }
  <section aria-label="Products"><h2>Available Products in Kenya (KES)</h2><ul>${itemsHtml}</ul></section>
</main>
${buildFooterHtml()}`;
}

export async function renderSsrBodyForRoute(options: {
  path: string;
  product?: any;
  category?: string;
  brand?: string;
}): Promise<string> {
  const active = await getActiveProducts();
  const path = options.path.toLowerCase();

  if (options.product) {
    return buildProductDetailSsrHtml(options.product, active);
  }

  if (options.brand) {
    const brandLower = options.brand.trim().toLowerCase();
    const matching = active.filter((p) => String(p.brand || '').trim().toLowerCase() === brandLower);
    return buildCatalogSsrHtml(
      `Buy ${options.brand} Products in Kenya`,
      `Shop authentic ${options.brand} products priced in Kenyan Shillings (KES) on Ropenix Collections with courier delivery across Nairobi and Kenya.`,
      matching,
      options.brand
    );
  }

  if (options.category) {
    const catLower = options.category.trim().toLowerCase();
    const matching = active.filter((p) => String(p.category || '').trim().toLowerCase() === catLower);
    return buildCatalogSsrHtml(
      `${options.category} in Kenya — Ropenix Collections`,
      `Browse curated ${options.category} items in Kenyan Shillings (KES) with M-Pesa, card checkout, and delivery across Kenya.`,
      matching,
      options.category
    );
  }

  if (path === '/store') {
    return buildCatalogSsrHtml(
      'Ropenix Store — Shop Online in Kenya (KES)',
      'Explore electronics, monitors, curated fashion, bespoke tailoring, beauty, and digital products priced in Kenyan Shillings (KES).',
      active
    );
  }

  if (path === '/services') {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Bespoke Tailoring &amp; Custom Garment Services in Kenya</h1><p>Commission custom-made garments with precision measurements, fabric selection, and dedicated consultation from Ropenix Collections in Nairobi, Kenya.</p></main>${buildFooterHtml()}`;
  }

  if (path === '/blog') {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Ropenix Journal — Buying Guides &amp; Insights for Kenya</h1><p>Explore product buying guides, monitor and electronics comparisons, tailoring advice, and shopping insights for Kenyan customers.</p></main>${buildFooterHtml()}`;
  }

  if (path === '/contact') {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>About &amp; Contact Ropenix Collections</h1><p>Ropenix Collections is a Kenyan online retailer based in Nairobi offering electronics, lifestyle products, curated fashion, and custom tailoring. Reach us via concierge@ropenix.co.ke or +254 182 180 965.</p></main>${buildFooterHtml()}`;
  }

  if (path === '/shipping-returns') {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Delivery, Returns &amp; Warranty Policy — Kenya</h1><p>Ropenix Collections delivers across Nairobi and regional Kenya via trusted courier partners and PickUp Mtaani, with M-Pesa, Card, and Cash on Delivery checkout. Inspect return and warranty eligibility in your Account Orders portal or contact concierge@ropenix.co.ke.</p></main>${buildFooterHtml()}`;
  }

  if (path === '/privacy') {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Privacy Policy — Ropenix Collections</h1><p>Learn how Ropenix Collections handles order details, cookies, consent preferences, Google Analytics 4, and Meta Pixel measurement transparently under Kenyan and international data privacy standards.</p></main>${buildFooterHtml()}`;
  }

  if (path === '/terms') {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Terms &amp; Conditions — Ropenix Collections</h1><p>Terms governing purchases in Kenyan Shillings (KES), order verification, delivery dispatch, bespoke commissions, and returns at Ropenix Collections.</p></main>${buildFooterHtml()}`;
  }

  return buildCatalogSsrHtml(
    'Ropenix Collections — Online Shopping Store in Kenya',
    'Shop electronics, monitors, workspace gear, fashion, bespoke tailoring, and everyday essentials in Kenyan Shillings (KES) with fast delivery across Kenya.',
    active.slice(0, 18)
  );
}

export async function getProductSnippet(page: 'home' | 'store'): Promise<string> {
  const active = await getActiveProducts();
  return buildCatalogSsrHtml(
    page === 'store' ? 'Ropenix Store — Kenya' : 'Ropenix Collections — Kenya',
    'Curated products priced in KES with delivery across Kenya.',
    active
  );
}
