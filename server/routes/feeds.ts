/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dynamic Product Catalog Feeds
 * Supports Meta (Facebook & Instagram Shopping / Advantage+ Catalog Ads)
 * and Google Merchant Center (RSS 2.0 / XML, CSV, and TSV formats).
 */

import { Router, Request, Response } from 'express';
import { loadProductsCache } from './products';

const router = Router();

/**
 * Ensure raw catalog feeds can be fetched by Meta/Google bots
 * without being indexed as organic search web pages.
 */
router.use((_req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, follow');
  next();
});

/**
 * Helper to determine current server protocol and host
 */
function getBaseUrl(req: Request): string {
  const host = req.get('host') || 'ropenix.co.ke';
  const protocol = req.secure || req.headers['x-forwarded-proto'] === 'https' ? 'https' : (host.includes('localhost') ? 'http' : 'https');
  const cleanHost = host.includes('localhost') || host.includes('127.0.0.1') ? host : 'ropenix.co.ke';
  return `${protocol}://${cleanHost}`;
}

/**
 * Strip HTML tags and normalize whitespace for description fields
 */
function cleanDescription(rawDesc: string | undefined): string {
  if (!rawDesc || typeof rawDesc !== 'string') {
    return 'Curated fashion, bespoke tailoring, and everyday essentials from Ropenix Collections.';
  }
  const clean = rawDesc
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return clean.substring(0, 5000);
}

/**
 * Resolve absolute URL for product image
 */
function resolveImageUrl(imgUrl: string | undefined, baseUrl: string): string {
  if (!imgUrl || typeof imgUrl !== 'string') {
    return `${baseUrl}/og-image.png`;
  }
  const trimmed = imgUrl.trim();
  if (!trimmed || trimmed.startsWith('data:')) {
    return `${baseUrl}/og-image.png`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${baseUrl}${normalized}`;
}

/**
 * Map storefront category to standard Google Product Category taxonomy
 */
function mapGoogleProductCategory(category?: string, subcategory?: string): string {
  const combined = `${category || ''} ${subcategory || ''}`.toLowerCase();
  if (/shoe|footwear|sneaker|heel|boot|sandal/.test(combined)) {
    return 'Apparel & Accessories > Shoes';
  }
  if (/bag|watch|jewelry|jewellery|accessor|belt|hat|sunglass/.test(combined)) {
    return 'Apparel & Accessories > Clothing Accessories';
  }
  if (/beauty|skin|cosmetic|fragrance|perfume|makeup|hair/.test(combined)) {
    return 'Health & Beauty > Personal Care';
  }
  if (/home|living|decor|kitchen|bedding|furniture/.test(combined)) {
    return 'Home & Garden';
  }
  if (/electronic|gadget|audio|phone|laptop|watch|tech/.test(combined)) {
    return 'Electronics';
  }
  if (/baby|kid|toddler|infant|maternity/.test(combined)) {
    return 'Baby & Toddler';
  }
  if (/sport|fitness|outdoor|gym/.test(combined)) {
    return 'Sporting Goods';
  }
  if (/food|beverage|snack|grocery|coffee|tea/.test(combined)) {
    return 'Food, Beverages & Tobacco';
  }
  return 'Apparel & Accessories > Clothing';
}

function extractColorAndSize(prod: any): { color: string; size: string } {
  let color = '';
  let size = '';

  const colorOpts = prod.colorOptions || prod.color_options;
  if (Array.isArray(colorOpts) && colorOpts.length > 0) {
    color = colorOpts
      .map((c: any) => (typeof c === 'string' ? c : c?.name || c?.label || ''))
      .filter(Boolean)
      .slice(0, 3)
      .join('/');
  }

  const sizeOpts = prod.availableSizes || prod.available_sizes;
  if (Array.isArray(sizeOpts) && sizeOpts.length > 0) {
    size = sizeOpts.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 5).join('/');
  }

  if ((!color || !size) && Array.isArray(prod.variations)) {
    for (const v of prod.variations) {
      const vName = String(v?.name || '').toLowerCase();
      const vals = Array.isArray(v?.values) ? v.values : [];
      if (!color && vName.includes('color') && vals.length > 0) {
        color = vals.slice(0, 3).join('/');
      }
      if (!size && vName.includes('size') && vals.length > 0) {
        size = vals.slice(0, 5).join('/');
      }
    }
  }

  return { color, size };
}

function buildNormalizedFeedItem(prod: any, baseUrl: string) {
  // Always prioritize prod.id first so it strictly matches Meta Pixel/CAPI `content_ids`
  const prodId = String(prod.id ?? prod.sku);
  const title = prod.name || prod.title || 'Untitled Product';
  const desc = cleanDescription(prod.description || prod.shortDescription || prod.detailedDescription);
  const link = `${baseUrl}/store?product=${encodeURIComponent(prodId)}`;
  const primaryImg = resolveImageUrl(prod.imageUrl || prod.image_url || (prod.images && prod.images[0]) || prod.image, baseUrl);
  const gallery = (Array.isArray(prod.images) ? prod.images : [])
    .filter((img: string) => typeof img === 'string' && Boolean(img.trim()) && !img.trim().startsWith('data:') && img !== prod.imageUrl && img !== prod.image)
    .slice(0, 10)
    .map((img: string) => resolveImageUrl(img, baseUrl));

  const statusNorm = String(prod.status || 'Active').trim().toLowerCase();
  const isActiveStatus = statusNorm !== 'draft' && statusNorm !== 'archived';
  const isAvailable =
    (prod.type === 'digital' ||
      prod.type === 'service' ||
      prod.stock === null ||
      prod.stock === undefined ||
      Number(prod.stock) > 0 ||
      (prod.stockQty !== undefined && Number(prod.stockQty) > 0)) &&
    isActiveStatus;
  const availability = isAvailable ? 'in stock' : 'out of stock';
  const condition = 'new';
  const brand = prod.brand || 'Ropenix Collections';
  const productType = [prod.category, prod.subcategory].filter(Boolean).join(' > ') || 'Fashion & Accessories';
  const googleProductCategory = mapGoogleProductCategory(prod.category, prod.subcategory);
  const mpn = prod.sku ? String(prod.sku) : `ROP-${prodId}`;
  const gtin = prod.gtin || prod.barcode || '';
  const identifierExists = gtin ? 'yes' : 'no';

  const numericPrice = Number(prod.price) || 0;
  const numericOrig = Number(prod.originalPrice || prod.previousPrice || 0);
  const isOnSale = numericOrig > numericPrice && numericPrice > 0;
  const currency = 'KES';

  const priceStr = isOnSale ? `${numericOrig.toFixed(2)} ${currency}` : `${numericPrice.toFixed(2)} ${currency}`;
  const salePriceStr = isOnSale ? `${numericPrice.toFixed(2)} ${currency}` : '';

  const customLabel0 = isOnSale ? 'on_sale' : 'regular_price';
  const customLabel1 = prod.isFeatured || prod.featured ? 'featured' : prod.isBestseller ? 'bestseller' : 'standard';
  const customLabel2 = String(prod.category || 'general').slice(0, 100);
  const { color, size } = extractColorAndSize(prod);

  return {
    prodId,
    title,
    desc,
    link,
    primaryImg,
    gallery,
    availability,
    condition,
    brand,
    productType,
    googleProductCategory,
    mpn,
    gtin,
    identifierExists,
    priceStr,
    salePriceStr,
    customLabel0,
    customLabel1,
    customLabel2,
    color,
    size,
  };
}

/**
 * Escape CSV cell value according to RFC 4180
 */
function csvEscape(val: any): string {
  if (val === null || val === undefined) return '';
  const str = String(val).trim();
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * XML CDATA or safe text wrapper
 */
function cdata(val: string): string {
  const clean = (val || '').replace(/]]>/g, ']]&gt;');
  return `<![CDATA[${clean}]]>`;
}

/**
 * Normalize product list for catalog export
 */
async function getExportProducts(): Promise<any[]> {
  const allProducts = await loadProductsCache();
  if (!Array.isArray(allProducts)) return [];
  return allProducts.filter((p: any) => {
    return (
      p.status !== 'Draft' &&
      p.status !== 'Archived' &&
      !p.isHidden &&
      !p.isArchived
    );
  });
}

// ==============================================================================
// 1. Meta / Facebook Catalog XML Feed (RSS 2.0 with Google Base standard)
// Endpoint: /feeds/meta.xml, /feeds/facebook.xml, /feeds/catalog.xml
// ==============================================================================
router.get(['/meta.xml', '/facebook.xml', '/catalog.xml', '/products.xml'], async (req: Request, res: Response) => {
  try {
    const baseUrl = getBaseUrl(req);
    const products = await getExportProducts();

    let itemsXml = '';

    for (const prod of products) {
      const item = buildNormalizedFeedItem(prod, baseUrl);
      let additionalImagesXml = '';
      for (const gImg of item.gallery) {
        additionalImagesXml += `\n      <g:additional_image_link>${gImg}</g:additional_image_link>`;
      }

      const salePriceXml = item.salePriceStr ? `\n      <g:sale_price>${item.salePriceStr}</g:sale_price>` : '';
      const gtinXml = item.gtin ? `\n      <g:gtin>${cdata(String(item.gtin))}</g:gtin>` : '';
      const colorXml = item.color ? `\n      <g:color>${cdata(item.color)}</g:color>` : '';
      const sizeXml = item.size ? `\n      <g:size>${cdata(item.size)}</g:size>` : '';

      itemsXml += `
    <item>
      <g:id>${cdata(item.prodId)}</g:id>
      <g:title>${cdata(item.title)}</g:title>
      <g:description>${cdata(item.desc)}</g:description>
      <g:link>${item.link}</g:link>
      <g:image_link>${item.primaryImg}</g:image_link>${additionalImagesXml}
      <g:brand>${cdata(item.brand)}</g:brand>
      <g:mpn>${cdata(item.mpn)}</g:mpn>${gtinXml}
      <g:identifier_exists>${item.identifierExists}</g:identifier_exists>
      <g:condition>${item.condition}</g:condition>
      <g:availability>${item.availability}</g:availability>
      <g:price>${item.priceStr}</g:price>${salePriceXml}
      <g:google_product_category>${cdata(item.googleProductCategory)}</g:google_product_category>
      <g:product_type>${cdata(item.productType)}</g:product_type>
      <g:item_group_id>${cdata(item.prodId)}</g:item_group_id>${colorXml}${sizeXml}
      <g:custom_label_0>${cdata(item.customLabel0)}</g:custom_label_0>
      <g:custom_label_1>${cdata(item.customLabel1)}</g:custom_label_1>
      <g:custom_label_2>${cdata(item.customLabel2)}</g:custom_label_2>
    </item>`;
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>Ropenix Collections | Meta &amp; Google Product Catalog Feed</title>
    <link>${baseUrl}</link>
    <description>Dynamic real-time product feed for Meta Commerce Manager, Facebook Shop, Instagram Shopping and Google Merchant Center.</description>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>${itemsXml}
  </channel>
</rss>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.send(xml);
  } catch (err) {
    console.error('[Feeds API] Error generating Meta XML feed:', err);
    res.status(500).send('Error generating XML feed.');
  }
});

// ==============================================================================
// 2. Meta / Facebook Catalog CSV Feed (Standard Column Headers)
// Endpoint: /feeds/meta.csv, /feeds/facebook.csv, /feeds/products.csv
// ==============================================================================
router.get(['/meta.csv', '/facebook.csv', '/catalog.csv', '/products.csv'], async (req: Request, res: Response) => {
  try {
    const baseUrl = getBaseUrl(req);
    const products = await getExportProducts();

    const headers = [
      'id',
      'title',
      'description',
      'availability',
      'condition',
      'price',
      'sale_price',
      'link',
      'image_link',
      'additional_image_link',
      'brand',
      'mpn',
      'identifier_exists',
      'google_product_category',
      'product_type',
      'item_group_id',
      'color',
      'size',
      'custom_label_0',
      'custom_label_1',
      'custom_label_2'
    ];

    const rows: string[] = [headers.join(',')];

    for (const prod of products) {
      const item = buildNormalizedFeedItem(prod, baseUrl);

      const rowValues = [
        csvEscape(item.prodId),
        csvEscape(item.title),
        csvEscape(item.desc),
        csvEscape(item.availability),
        csvEscape(item.condition),
        csvEscape(item.priceStr),
        csvEscape(item.salePriceStr),
        csvEscape(item.link),
        csvEscape(item.primaryImg),
        csvEscape(item.gallery.join(',')),
        csvEscape(item.brand),
        csvEscape(item.mpn),
        csvEscape(item.identifierExists),
        csvEscape(item.googleProductCategory),
        csvEscape(item.productType),
        csvEscape(item.prodId),
        csvEscape(item.color),
        csvEscape(item.size),
        csvEscape(item.customLabel0),
        csvEscape(item.customLabel1),
        csvEscape(item.customLabel2),
      ];

      rows.push(rowValues.join(','));
    }

    const csvContent = rows.join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="meta-product-catalog.csv"');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.send(csvContent);
  } catch (err) {
    console.error('[Feeds API] Error generating Meta CSV feed:', err);
    res.status(500).send('Error generating CSV feed.');
  }
});

// ==============================================================================
// 3. Meta / Facebook Catalog TSV Feed (Tab-Separated Values)
// Endpoint: /feeds/meta.tsv, /feeds/facebook.tsv
// ==============================================================================
router.get(['/meta.tsv', '/facebook.tsv'], async (req: Request, res: Response) => {
  try {
    const baseUrl = getBaseUrl(req);
    const products = await getExportProducts();

    const headers = [
      'id',
      'title',
      'description',
      'availability',
      'condition',
      'price',
      'sale_price',
      'link',
      'image_link',
      'brand',
      'mpn',
      'identifier_exists',
      'google_product_category',
      'product_type',
      'item_group_id',
      'custom_label_0',
      'custom_label_1'
    ];

    const rows: string[] = [headers.join('\t')];
    const cleanTsv = (s: string) => (s || '').replace(/[\t\r\n]+/g, ' ').trim();

    for (const prod of products) {
      const item = buildNormalizedFeedItem(prod, baseUrl);
      rows.push([
        cleanTsv(item.prodId),
        cleanTsv(item.title),
        cleanTsv(item.desc),
        item.availability,
        item.condition,
        item.priceStr,
        item.salePriceStr,
        item.link,
        item.primaryImg,
        cleanTsv(item.brand),
        cleanTsv(item.mpn),
        item.identifierExists,
        cleanTsv(item.googleProductCategory),
        cleanTsv(item.productType),
        cleanTsv(item.prodId),
        item.customLabel0,
        item.customLabel1,
      ].join('\t'));
    }

    res.setHeader('Content-Type', 'text/tab-separated-values; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="meta-product-catalog.tsv"');
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.send(rows.join('\r\n'));
  } catch (err) {
    console.error('[Feeds API] Error generating Meta TSV feed:', err);
    res.status(500).send('Error generating TSV feed.');
  }
});

// ==============================================================================
// 4. Feeds Directory / Diagnostic Overview
// Endpoint: /feeds, /api/feeds
// ==============================================================================
router.get('/', async (req: Request, res: Response) => {
  try {
    const baseUrl = getBaseUrl(req);
    const products = await getExportProducts();

    if (req.headers.accept?.includes('text/html')) {
      return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title>Ropenix Collections - Meta &amp; Google Catalog Feeds</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 40px 20px; display: flex; justify-content: center; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 32px; max-width: 720px; width: 100%; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3); }
    h1 { margin-top: 0; color: #38bdf8; font-size: 24px; }
    p { color: #94a3b8; font-size: 14px; line-height: 1.6; }
    .badge { display: inline-block; background: #059669; color: white; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600; margin-bottom: 20px; }
    .feed-item { background: #0b1329; border: 1px solid #1e293b; border-radius: 10px; padding: 16px; margin: 14px 0; }
    .feed-title { font-weight: 600; color: #f1f5f9; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .feed-url { font-family: monospace; background: #1e293b; padding: 8px 12px; border-radius: 6px; color: #38bdf8; word-break: break-all; font-size: 13px; }
    a.btn { display: inline-block; background: #3b82f6; color: white; text-decoration: none; padding: 6px 12px; border-radius: 6px; font-size: 12px; font-weight: 500; }
    a.btn:hover { background: #2563eb; }
    .steps { margin-top: 24px; padding-top: 20px; border-top: 1px solid #334155; }
    .steps ol { padding-left: 20px; color: #cbd5e1; font-size: 13px; line-height: 1.8; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">● Live &amp; Synced (${products.length} Products Active)</div>
    <h1>Meta &amp; Google Product Catalog Data Feeds</h1>
    <p>Use these dynamic URLs in Meta Commerce Manager (Facebook &amp; Instagram Shopping) and Google Merchant Center. Product IDs match Pixel &amp; Conversions API <code>content_ids</code> automatically.</p>

    <div class="feed-item">
      <div class="feed-title">
        <span>Meta / Google XML Feed (Recommended)</span>
        <a class="btn" href="${baseUrl}/feeds/meta.xml" target="_blank">Open XML</a>
      </div>
      <div class="feed-url">${baseUrl}/feeds/meta.xml</div>
    </div>

    <div class="feed-item">
      <div class="feed-title">
        <span>Meta CSV Catalog Feed</span>
        <a class="btn" href="${baseUrl}/feeds/meta.csv" target="_blank">Download CSV</a>
      </div>
      <div class="feed-url">${baseUrl}/feeds/meta.csv</div>
    </div>

    <div class="feed-item">
      <div class="feed-title">
        <span>Meta TSV Catalog Feed</span>
        <a class="btn" href="${baseUrl}/feeds/meta.tsv" target="_blank">Download TSV</a>
      </div>
      <div class="feed-url">${baseUrl}/feeds/meta.tsv</div>
    </div>

    <div class="steps">
      <strong style="color: #f1f5f9;">How to Add to Meta Commerce Manager:</strong>
      <ol>
        <li>Open <strong>Meta Commerce Manager</strong> and select your Catalog.</li>
        <li>Navigate to <strong>Catalog</strong> &rarr; <strong>Data Sources</strong> &rarr; <strong>Add Items</strong>.</li>
        <li>Select <strong>Data Feed</strong> &rarr; <strong>Use a URL</strong>.</li>
        <li>Paste the XML link: <code>${baseUrl}/feeds/meta.xml</code></li>
        <li>Choose your automatic refresh schedule (e.g., <strong>Hourly</strong> or <strong>Daily</strong>).</li>
      </ol>
    </div>
  </div>
</body>
</html>`);
    }

    res.json({
      success: true,
      store: 'Ropenix Collections',
      activeProductCount: products.length,
      updatedAt: new Date().toISOString(),
      feeds: {
        metaXml: `${baseUrl}/feeds/meta.xml`,
        metaCsv: `${baseUrl}/feeds/meta.csv`,
        metaTsv: `${baseUrl}/feeds/meta.tsv`,
        facebookXml: `${baseUrl}/feeds/facebook.xml`,
        googleXml: `${baseUrl}/feeds/catalog.xml`
      },
      headers: [
        'id', 'title', 'description', 'availability', 'condition',
        'price', 'sale_price', 'link', 'image_link', 'additional_image_link',
        'brand', 'mpn', 'identifier_exists', 'google_product_category',
        'product_type', 'item_group_id', 'color', 'size',
        'custom_label_0', 'custom_label_1', 'custom_label_2'
      ]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Could not load feed directory' });
  }
});

export default router;
