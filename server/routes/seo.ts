/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router, Request, Response } from 'express';
import { loadProductsCache } from './products';
import { buildNavSnapshot } from '../services/navSnapshot';
import { getProductSnippet, invalidateProductSnippetCache } from '../services/productSnippet';
import { getDbPool } from '../../src/lib/mysql-db';
import { registerSeoInvalidator } from '../services/seoCache';

const router = Router();

// ---------------------------------------------------------------------------
// Category cache for nav snapshot (5-minute TTL, populated lazily)
// ---------------------------------------------------------------------------
interface CatCacheEntry { names: { name: string; encodedName: string }[]; ts: number }
let _catCache: CatCacheEntry | null = null;
const CAT_CACHE_TTL = 5 * 60 * 1000;

async function getCachedCategories(): Promise<{ name: string; encodedName: string }[]> {
  if (_catCache && Date.now() - _catCache.ts < CAT_CACHE_TTL) return _catCache.names;
  try {
    const pool = await getDbPool();
    const [rows]: any = await pool.query(
      'SELECT name FROM categories WHERE is_active = 1 ORDER BY display_order ASC, name ASC LIMIT 20'
    );
    const names = Array.isArray(rows)
      ? rows
          .filter((r: any) => r.name)
          .map((r: any) => ({
            name: String(r.name),
            encodedName: encodeURIComponent(String(r.name)),
          }))
      : [];
    _catCache = { names, ts: Date.now() };
    return names;
  } catch {
    return _catCache?.names ?? [];
  }
}

/** Call this when products/categories are mutated so the snapshot refreshes. */
export function invalidateNavCache(): void {
  _catCache = null;
  invalidateProductSnippetCache();
}

// Register with shared hub so products router can invalidate without circular import
registerSeoInvalidator(invalidateNavCache);

router.get('/robots.txt', (_req: Request, res: Response) => {
  const robotsTxt = `User-agent: *
Allow: /
Allow: /store
Allow: /services
Allow: /blog
Allow: /contact
Allow: /privacy

Disallow: /login
Disallow: /admin
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /api/

Sitemap: https://ropenix.co.ke/sitemap.xml
`;
  res.header('Content-Type', 'text/plain; charset=utf-8');
  res.header('Cache-Control', 'public, max-age=86400');
  res.send(robotsTxt);
});

// ============================================================================
// Server-Side Dynamic Meta & Canonical Pre-Rendering Engine
// Solves SPA crawling & Google Search Console "Crawled - currently not indexed"
// ============================================================================

export interface SeoMetadataResult {
  title: string;
  description: string;
  canonical: string;
  image: string;
  ogType?: string;
  noindex?: boolean;
  schema?: Record<string, any> | Array<Record<string, any>>;
  notFound?: boolean;
  productMeta?: {
    retailerItemId: string;
    priceAmount: string;
    priceCurrency: string;
    availability: 'in stock' | 'out of stock';
    condition: 'new';
    brand: string;
  };
}

function escapeAttr(str: string): string {
  return str.replace(/[&<>"']/g, (m) => {
    switch (m) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#039;';
      default: return m;
    }
  });
}

function buildProductMerchantSchemas(product: any, canonicalUrl: string, prodImg: string, cleanDesc: string, baseUrl: string) {
  const prodName = product.title || product.name || 'Curated Product';

  const productSchema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    productID: String(product.id),
    name: prodName,
    image: [prodImg],
    description: cleanDesc,
    sku: product.sku || `ROP-${product.id}`,
    mpn: product.sku || `ROP-${product.id}`,
    brand: {
      '@type': 'Brand',
      name: product.brand || 'Ropenix Collections',
    },
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: product.currency || 'KES',
      price: product.price || 0,
      priceValidUntil: '2028-12-31',
      itemCondition: 'https://schema.org/NewCondition',
      availability: (product.stock === null || product.stock > 0)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: 'Ropenix Collections',
        url: baseUrl,
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: '0',
          currency: 'KES',
        },
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'KE',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 2, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 5, unitCode: 'DAY' },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'KE',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 7,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
      },
    },
  };

  if (Number(product.rating) > 0 && Number(product.reviewsCount) > 0) {
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(product.rating),
      reviewCount: Number(product.reviewsCount),
      bestRating: 5,
      worstRating: 1,
    };
  }

  const breadcrumbItems: any[] = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
    { '@type': 'ListItem', position: 2, name: 'Store', item: `${baseUrl}/store` },
  ];
  if (product.category) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: String(product.category),
      item: `${baseUrl}/store?category=${encodeURIComponent(String(product.category))}`,
    });
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 4,
      name: prodName,
      item: canonicalUrl,
    });
  } else {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: prodName,
      item: canonicalUrl,
    });
  }

  const breadcrumbsSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems,
  };

  return [productSchema, breadcrumbsSchema];
}

export async function resolveSeoMetadata(req: Request): Promise<SeoMetadataResult> {
  const host = req.get('host') || 'ropenix.co.ke';
  const baseUrl = `https://${host.includes('localhost') || host.includes('127.0.0.1') ? 'ropenix.co.ke' : host}`;
  const path = req.path.toLowerCase().replace(/\/+$/, '') || '/';
  const defaultImage = `${baseUrl}/og-image.png`;

  // Check clean slug route /store/:slugOrId or query ?product=... / ?productId=...
  const storeSlugMatch = path.match(/^\/store\/([^/]+)$/);
  const prodParamRaw = req.query.product || req.query.productId || (storeSlugMatch ? decodeURIComponent(storeSlugMatch[1]) : '');

  // 1. Individual Product Page: /store?product=... or /store/:slugOrId
  if (prodParamRaw) {
    const prodParam = String(prodParamRaw).trim();
    const prodParamLower = prodParam.toLowerCase();
    const products = await loadProductsCache();
    const activeProducts = Array.isArray(products)
      ? products.filter((p: any) => p.status !== 'Draft' && p.status !== 'Archived' && !p.isHidden && !p.isArchived)
      : [];
    const product = activeProducts.find((p: any) =>
      String(p.id).toLowerCase() === prodParamLower ||
      (p.slug && String(p.slug).toLowerCase() === prodParamLower) ||
      (p.sku && String(p.sku).toLowerCase() === prodParamLower)
    );

    if (product) {
      const prodName = String(product.title || product.name || 'Curated Product');
      const cleanDesc = String(product.description || product.shortDescription || '')
        .replace(/<[^>]*>?/gm, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 160) || `Shop ${prodName} on Ropenix Collections. Curated luxury fashion, tailoring, and essentials with fast delivery across Kenya.`;
      const rawImg = String(product.imageUrl || product.image_url || product.image || (product.galleryImages && product.galleryImages[0]) || (product.images && product.images[0]) || defaultImage);
      const prodImg = rawImg && !rawImg.startsWith('http') ? `${baseUrl}${rawImg.startsWith('/') ? '' : '/'}${rawImg}` : rawImg;
      const canonicalUrl = `${baseUrl}/store?product=${encodeURIComponent(String(product.id))}`;
      const ogImageUrl = `${baseUrl}/og-images/products/${encodeURIComponent(String(product.id))}.png?name=${encodeURIComponent(prodName)}&image=${encodeURIComponent(prodImg)}&price=${Number(product.price || 0)}&currency=${encodeURIComponent(String(product.currency || 'KES'))}&v=${encodeURIComponent(String(product.updated_at || product.price || ''))}`;

      return {
        title: `${prodName} | Ropenix Collections`,
        description: cleanDesc,
        canonical: canonicalUrl,
        image: ogImageUrl,
        ogType: 'product',
        schema: buildProductMerchantSchemas(product, canonicalUrl, prodImg, cleanDesc, baseUrl),
        productMeta: {
          retailerItemId: String(product.id),
          priceAmount: Number(product.price || 0).toFixed(2),
          priceCurrency: String(product.currency || 'KES'),
          availability: (product.stock === null || Number(product.stock) > 0) ? 'in stock' : 'out of stock',
          condition: 'new',
          brand: String(product.brand || 'Ropenix Collections'),
        },
      };
    } else {
      return {
        title: 'Product Not Found | Ropenix Collections',
        description: 'The requested product is no longer available in the Ropenix Collections catalog.',
        canonical: `${baseUrl}/store`,
        image: defaultImage,
        notFound: true,
      };
    }
  }

  // 2. Private, Account, Auth, or Checkout routes (Never index in Google)
  const noindexPrefixes = [
    '/admin',
    '/checkout',
    '/cart',
    '/account',
    '/user',
    '/login',
    '/register',
    '/orders',
    '/wishlist',
    '/unsubscribe',
    '/reset-password',
    '/styleguide',
  ];
  if (noindexPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return {
      title: 'Account & Portal | Ropenix Collections',
      description: 'Secure client portal and account services.',
      canonical: `${baseUrl}${path}`,
      image: defaultImage,
      noindex: true,
    };
  }

  // 3. Category Filter: /store?category=... or /category/:slug
  const categorySlugMatch = path.match(/^\/category\/([^/]+)$/);
  const rawCategory = req.query.category || (categorySlugMatch ? decodeURIComponent(categorySlugMatch[1]).replace(/-/g, ' ') : '');
  if ((path === '/store' || Boolean(categorySlugMatch)) && rawCategory) {
    const cat = String(rawCategory).trim();
    const categorySlug = cat
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100);
    const ogImageUrl = `${baseUrl}/og-images/categories/${categorySlug}.png?name=${encodeURIComponent(cat)}`;

    return {
      title: `${cat} Collection | Ropenix Collections`,
      description: `Shop our curated ${cat} collection on Ropenix Collections. Authentic craftsmanship and reliable delivery across Kenya.`,
      canonical: `${baseUrl}/store?category=${encodeURIComponent(cat)}`,
      image: ogImageUrl,
    };
  }

  // 4. Standard public routes
  switch (path) {
    case '/store':
    case '/products':
    case '/shop':
    case '/catalog':
      return {
        title: 'Store & Curated Collections | Ropenix Collections',
        description: 'Browse the Ropenix Collections catalog: luxury fashion, bespoke tailoring, footwear, beauty, accessories, and everyday essentials in Kenya.',
        canonical: `${baseUrl}/store`,
        image: defaultImage,
      };
    case '/services':
      return {
        title: 'Bespoke Tailoring & Artisan Services | Ropenix Collections',
        description: 'Experience bespoke tailoring, custom garment creation, precision measurement fittings, and styling consultations in Nairobi.',
        canonical: `${baseUrl}/services`,
        image: defaultImage,
      };
    case '/blog':
    case '/blogs':
      return {
        title: 'Style Journal, Tailoring Care & Fashion Guides | Ropenix Collections',
        description: 'Read sartorial insights, bespoke garment care guides, luxury styling advice, and modern African textile heritage.',
        canonical: `${baseUrl}/blog`,
        image: defaultImage,
      };
    case '/track':
      return {
        title: 'Real-Time Order Tracking & Courier Transit | Ropenix Collections',
        description: 'Track your Ropenix orders with live dispatch updates, courier checkpoints, and estimated delivery times.',
        canonical: `${baseUrl}/track`,
        image: defaultImage,
      };
    case '/contact':
    case '/about':
      return {
        title: 'Contact Us & VIP Customer Concierge | Ropenix Collections',
        description: 'Get in touch with Ropenix concierge for support, bespoke tailoring appointments, and partnership inquiries.',
        canonical: `${baseUrl}/contact`,
        image: defaultImage,
      };
    case '/privacy':
      return {
        title: 'Privacy Policy & Customer Security | Ropenix Collections',
        description: 'Learn how Ropenix Collections protects your personal data, transaction security, and customer privacy.',
        canonical: `${baseUrl}/privacy`,
        image: defaultImage,
      };
    default:
      return {
        title: 'Ropenix Collections | Curated Luxury eCommerce & Bespoke Tailoring in Kenya',
        description: "Discover everyday favourites chosen just for you at Ropenix Collections. Luxury fashion, bespoke tailoring, beauty, and lifestyle essentials with fast Kenya delivery.",
        canonical: `${baseUrl}/`,
        image: defaultImage,
      };
  }
}

export async function renderHtmlWithSeo(rawHtml: string, req: Request): Promise<{ html: string; status: number }> {
  try {
    const meta = await resolveSeoMetadata(req);

    if (meta.notFound) {
      return {
        html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Product Not Found | Ropenix Collections</title>
  <meta name="robots" content="noindex, follow">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b0f19; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
    .card { background: #161e2e; border: 1px solid #2d3748; border-radius: 16px; padding: 40px; max-width: 480px; text-align: center; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5); }
    h1 { color: #f59e0b; font-size: 24px; margin-top: 0; }
    p { color: #94a3b8; font-size: 15px; line-height: 1.6; }
    a { display: inline-block; margin-top: 20px; background: #4f46e5; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500; }
    a:hover { background: #4338ca; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Item Not Found</h1>
    <p>The product or collection item you were searching for has moved, expired, or is currently unavailable.</p>
    <a href="/store">Explore Available Store Collections &rarr;</a>
  </div>
</body>
</html>`,
        status: 404,
      };
    }

    let html = rawHtml;

    // 1. Update <title>
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeAttr(meta.title)}</title>`);

    // 2. Update <meta name="title" ...>
    if (html.includes('name="title"')) {
      html = html.replace(/(<meta\s+name=["']title["']\s+content=)[^>]*>/i, `<meta name="title" content="${escapeAttr(meta.title)}" />`);
    } else {
      html = html.replace(/<head>/i, `<head>\n  <meta name="title" content="${escapeAttr(meta.title)}" />`);
    }

    // 3. Update <meta name="description" ...>
    html = html.replace(/(<meta\s+name=["']description["']\s+content=)[^>]*>/i, `<meta name="description" content="${escapeAttr(meta.description)}" />`);

    // 4. Update canonical tag
    if (html.includes('rel="canonical"') || html.includes("rel='canonical'")) {
      html = html.replace(/(<link\s+[^>]*rel=["']canonical["'][^>]*>)/i, `<link rel="canonical" href="${escapeAttr(meta.canonical)}" />`);
    } else {
      html = html.replace(/<\/head>/i, `  <link rel="canonical" href="${escapeAttr(meta.canonical)}" />\n</head>`);
    }

    // 5. Update OpenGraph tags
    if (meta.ogType) {
      html = html.replace(/(<meta\s+property=["']og:type["']\s+content=)[^>]*>/i, `<meta property="og:type" content="${escapeAttr(meta.ogType)}" />`);
    }
    html = html.replace(/(<meta\s+property=["']og:title["']\s+content=)[^>]*>/i, `<meta property="og:title" content="${escapeAttr(meta.title)}" />`);
    html = html.replace(/(<meta\s+property=["']og:description["']\s+content=)[^>]*>/i, `<meta property="og:description" content="${escapeAttr(meta.description)}" />`);
    html = html.replace(/(<meta\s+property=["']og:url["']\s+content=)[^>]*>/i, `<meta property="og:url" content="${escapeAttr(meta.canonical)}" />`);
    html = html.replace(/(<meta\s+property=["']og:image["']\s+content=)[^>]*>/i, `<meta property="og:image" content="${escapeAttr(meta.image)}" />`);
    html = html.replace(/(<meta\s+property=["']og:image:secure_url["']\s+content=)[^>]*>/i, `<meta property="og:image:secure_url" content="${escapeAttr(meta.image)}" />`);

    // 6. Update Twitter Card tags
    html = html.replace(/(<meta\s+name=["']twitter:title["']\s+content=)[^>]*>/i, `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`);
    html = html.replace(/(<meta\s+name=["']twitter:description["']\s+content=)[^>]*>/i, `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`);
    html = html.replace(/(<meta\s+name=["']twitter:url["']\s+content=)[^>]*>/i, `<meta name="twitter:url" content="${escapeAttr(meta.canonical)}" />`);
    html = html.replace(/(<meta\s+name=["']twitter:image["']\s+content=)[^>]*>/i, `<meta name="twitter:image" content="${escapeAttr(meta.image)}" />`);

    // 7. Inject Meta Domain Verification if configured
    const metaDomainToken = (process.env.META_DOMAIN_VERIFICATION || process.env.VITE_META_DOMAIN_VERIFICATION || '').trim();
    if (metaDomainToken && !html.includes('facebook-domain-verification')) {
      html = html.replace(
        /<head>/i,
        `<head>\n  <meta name="facebook-domain-verification" content="${escapeAttr(metaDomainToken)}" />`
      );
    }

    // 8. Robots directives if noindex
    if (meta.noindex) {
      html = html.replace(/(<meta\s+name=["']robots["']\s+content=)[^>]*>/i, `<meta name="robots" content="noindex, nofollow" />`);
      html = html.replace(/(<meta\s+name=["']googlebot["']\s+content=)[^>]*>/i, `<meta name="googlebot" content="noindex, nofollow" />`);
      html = html.replace(/(<meta\s+name=["']bingbot["']\s+content=)[^>]*>/i, `<meta name="bingbot" content="noindex, nofollow" />`);
    }

    // 9. Inject Meta OpenGraph Product microdata tags (ensures exact ID match with Pixel content_ids & Catalog Feed)
    if (meta.productMeta) {
      const pm = meta.productMeta;
      const productMetaTags = [
        `  <meta property="product:retailer_item_id" content="${escapeAttr(pm.retailerItemId)}" />`,
        `  <meta property="product:price:amount" content="${escapeAttr(pm.priceAmount)}" />`,
        `  <meta property="product:price:currency" content="${escapeAttr(pm.priceCurrency)}" />`,
        `  <meta property="product:availability" content="${escapeAttr(pm.availability)}" />`,
        `  <meta property="product:condition" content="${escapeAttr(pm.condition)}" />`,
        `  <meta property="product:brand" content="${escapeAttr(pm.brand)}" />`,
      ].join('\n');
      html = html.replace(/<\/head>/i, `\n${productMetaTags}\n</head>`);
    }

    // 10. Inject structured data schema
    if (meta.schema) {
      const schemaScript = `\n  <!-- Googlebot Structured Data (Auto-Injected) -->\n  <script type="application/ld+json">\n${JSON.stringify(meta.schema, null, 2)}\n  </script>\n`;
      html = html.replace(/<\/head>/i, `${schemaScript}</head>`);
    }

    // 10. Inject server-rendered nav snapshot into <div id="root">
    // Visible only to crawlers; React replaces it on mount.
    // Skipped on noindex routes (admin, checkout, etc.) where we don't want links crawled.
    if (!meta.noindex) {
      try {
        const cats = await getCachedCategories();
        const navHtml = buildNavSnapshot(cats);
        // Insert snapshot as the first child of <div id="root">
        html = html.replace(
          /(<div\s+id=["']root["'][^>]*>)/i,
          `$1${navHtml}`
        );
      } catch {
        // non-fatal — React will render the real nav anyway
      }
    }

    // 11. Inject server-rendered product listing on homepage and /store
    if (!meta.noindex) {
      const reqPath = req.path.toLowerCase().replace(/\/+$/, '') || '/';
      let snippetPage: 'home' | 'store' | null = null;
      if (reqPath === '/' || reqPath === '' || reqPath === '/home') snippetPage = 'home';
      else if (reqPath === '/store' || reqPath === '/products' || reqPath === '/shop') snippetPage = 'store';

      if (snippetPage && !req.query.product && !req.query.category) {
        try {
          const snippet = await getProductSnippet(snippetPage);
          if (snippet) {
            // Append snippet before closing </div> of #root so it's inside root
            html = html.replace(
              /(<div\s+id=["']root["'][^>]*>)/i,
              `$1${snippet}`
            );
          }
        } catch {
          // non-fatal
        }
      }
    }

    return { html, status: 200 };
  } catch {
    return { html: rawHtml, status: 200 };
  }
}

export default router;
