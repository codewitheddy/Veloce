/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router, Request, Response } from 'express';
import { loadProductsCache } from './products';
import { renderSsrBodyForRoute } from '../services/productSnippet';
import { getMetaPixelId } from '../services/metaCapi';
import { toPublicProduct } from '../utils/product-utils';
import * as mysqlDb from '../../src/lib/mysql-db';

const router = Router();

router.get('/robots.txt', (_req: Request, res: Response) => {
  const robotsTxt = `# Robots.txt for Ropenix Collections
# https://ropenix.co.ke

User-agent: Googlebot
Allow: /
Allow: /store
Allow: /category/
Allow: /services
Allow: /blog
Allow: /contact
Allow: /shipping-returns
Allow: /privacy
Allow: /terms
Disallow: /admin
Disallow: /admin/
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /user
Disallow: /login
Disallow: /register
Disallow: /orders
Disallow: /wishlist
Disallow: /styleguide
Disallow: /api/
Disallow: /unsubscribe
Disallow: /reset-password
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*page=

User-agent: Bingbot
Allow: /
Allow: /store
Allow: /category/
Allow: /services
Allow: /blog
Allow: /contact
Allow: /shipping-returns
Allow: /privacy
Allow: /terms
Disallow: /admin
Disallow: /admin/
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /user
Disallow: /login
Disallow: /register
Disallow: /orders
Disallow: /wishlist
Disallow: /styleguide
Disallow: /api/
Disallow: /unsubscribe
Disallow: /reset-password
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*page=

# ChatGPT Search Crawler (allowed for public product & category discovery)
User-agent: OAI-SearchBot
Allow: /
Allow: /store
Allow: /category/
Allow: /services
Allow: /blog
Allow: /contact
Allow: /shipping-returns
Allow: /privacy
Allow: /terms
Disallow: /admin
Disallow: /admin/
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /user
Disallow: /login
Disallow: /register
Disallow: /orders
Disallow: /wishlist
Disallow: /styleguide
Disallow: /api/
Disallow: /unsubscribe
Disallow: /reset-password
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*page=

# Keep AI model training crawler permissions separate from OAI-SearchBot search visibility
User-agent: GPTBot
Disallow: /

User-agent: *
Allow: /
Allow: /store
Allow: /category/
Allow: /services
Allow: /blog
Allow: /contact
Allow: /shipping-returns
Allow: /privacy
Allow: /terms
Disallow: /admin
Disallow: /admin/
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /user
Disallow: /login
Disallow: /register
Disallow: /orders
Disallow: /wishlist
Disallow: /styleguide
Disallow: /api/
Disallow: /unsubscribe
Disallow: /reset-password
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*page=

Sitemap: https://ropenix.co.ke/sitemap.xml
`;
  res.header('Content-Type', 'text/plain; charset=utf-8');
  res.header('Cache-Control', 'public, max-age=86400');
  res.send(robotsTxt);
});

router.get('/llms.txt', async (req: Request, res: Response) => {
  const host = req.get('host') || 'ropenix.co.ke';
  const baseUrl = `https://${host.includes('localhost') || host.includes('127.0.0.1') ? 'ropenix.co.ke' : host}`;

  let categories: string[] = [];
  let topProducts: any[] = [];
  try {
    const allProducts = await loadProductsCache();
    const active = (Array.isArray(allProducts) ? allProducts : []).filter(
      (p: any) => p && (p.status || 'Active').toLowerCase() === 'active' && !p.isHidden && !p.isArchived
    );
    categories = Array.from(
      new Set(active.map((p: any) => String(p.category || '').trim()).filter(Boolean))
    ).slice(0, 15);
    topProducts = [...active]
      .sort((a: any, b: any) => {
        const featDiff = (b.isFeatured || b.is_featured ? 1 : 0) - (a.isFeatured || a.is_featured ? 1 : 0);
        if (featDiff !== 0) return featDiff;
        const tA = a.created_at || a.createdAt ? new Date(a.created_at || a.createdAt).getTime() : 0;
        const tB = b.created_at || b.createdAt ? new Date(b.created_at || b.createdAt).getTime() : 0;
        return tB - tA;
      })
      .slice(0, 25);
  } catch {}

  const lines: string[] = [
    '# Ropenix Collections',
    '',
    '> Kenyan online retail and bespoke tailoring store offering electronics, monitors, workspace accessories, curated fashion, beauty, and digital assets priced in Kenyan Shillings (KES / KSh) with delivery across Nairobi and Kenya.',
    '',
    'All public product prices are in Kenyan Shillings (KES). Customers can pay via M-Pesa, card checkout, or Cash on Delivery on eligible orders. Location: Nairobi, Kenya. Support: concierge@ropenix.co.ke | +254 182 180 965.',
    '',
    '## Storefront & Key Pages',
    '',
    `- [Home](${baseUrl}/): Featured collections, trending arrivals, and store overview.`,
    `- [Online Store Catalog](${baseUrl}/store): Browse all active products priced in KES across all categories.`,
    `- [Bespoke Tailoring & Custom Garment Services](${baseUrl}/services): Request custom tailoring measurements and made-to-order garments in Kenya.`,
    `- [Buying Guides & Journal](${baseUrl}/blog): Monitor, laptop, office accessories, and lifestyle guides for Kenyan buyers.`,
    `- [About & Contact Us](${baseUrl}/contact): Verified store contact channels and Nairobi support hours.`,
    '',
    '## Policies',
    '',
    `- [Delivery, Returns & Warranty Policy](${baseUrl}/shipping-returns): Courier coverage across Nairobi & Kenya, return eligibility, and warranty terms.`,
    `- [Privacy Policy](${baseUrl}/privacy): Customer privacy, analytics, and cookie consent controls.`,
    `- [Terms & Conditions](${baseUrl}/terms): Purchase, payment, and dispatch terms in KES.`,
  ];

  if (categories.length > 0) {
    lines.push('', '## Product Categories', '');
    for (const cat of categories) {
      lines.push(`- [${cat}](${baseUrl}/store?category=${encodeURIComponent(cat)}): Browse ${cat} products priced in KES.`);
    }
  }

  if (topProducts.length > 0) {
    lines.push('', '## Featured & Latest Products', '');
    for (const prod of topProducts) {
      const name = String(prod.name || prod.title || 'Product').replace(/[\r\n]+/g, ' ').trim();
      const price = Number(prod.price || 0);
      const priceLabel = price > 0 ? `KSh ${price.toLocaleString('en-KE')}` : 'KES pricing';
      const brandLabel = prod.brand ? ` | Brand: ${String(prod.brand).trim()}` : '';
      const catLabel = prod.category ? ` | Category: ${String(prod.category).trim()}` : '';
      lines.push(`- [${name}](${baseUrl}/store?product=${encodeURIComponent(String(prod.id))}): ${priceLabel}${brandLabel}${catLabel}`);
    }
  }

  lines.push(
    '',
    '## Sitemaps & Product Feeds',
    '',
    `- [XML Sitemap](${baseUrl}/sitemap.xml): Canonical indexable pages, categories, brands, and products.`,
    `- [Robots Directives](${baseUrl}/robots.txt): Search engine and AI crawler permissions (Googlebot, Bingbot, OAI-SearchBot).`,
    `- [Meta & Google XML Catalog Feed](${baseUrl}/feeds/meta.xml): Structured product feed in KES.`
  );

  res.header('Content-Type', 'text/markdown; charset=utf-8');
  res.header('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  res.send(lines.join('\n') + '\n');
});

export interface SeoMetadataResult {
  title: string;
  description: string;
  canonical: string;
  image: string;
  ogType?: string;
  noindex?: boolean;
  schema?: Record<string, any> | Array<Record<string, any>>;
  notFound?: boolean;
  ssrBody?: string;
  productMeta?: {
    retailerItemId: string;
    priceAmount: string;
    priceCurrency: string;
    availability: 'in stock' | 'out of stock';
    condition: 'new';
    brand?: string;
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

function buildProductMerchantSchemas(
  product: any,
  canonicalUrl: string,
  prodImgs: string[],
  cleanDesc: string,
  baseUrl: string
) {
  const prodName = String(product.title || product.name || 'Product');
  const isAvailable =
    product.type === 'digital' ||
    product.type === 'service' ||
    ((product.stock === null || product.stock === undefined || Number(product.stock) > 0) && product.status === 'Active');

  const productSchema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    productID: String(product.id),
    name: prodName,
    image: prodImgs,
    description: cleanDesc,
    url: canonicalUrl,
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: product.currency || 'KES',
      price: Number(product.price || 0),
      itemCondition: 'https://schema.org/NewCondition',
      availability: isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: 'Ropenix Collections',
        url: baseUrl,
      },
    },
  };

  if (product.sku && String(product.sku).trim()) {
    productSchema.sku = String(product.sku).trim();
    productSchema.mpn = String(product.sku).trim();
  }
  if (product.gtin || product.barcode) {
    productSchema.gtin = String(product.gtin || product.barcode).trim();
  }
  if (product.model || product.modelNumber) {
    productSchema.model = String(product.model || product.modelNumber).trim();
  }
  if (product.brand && String(product.brand).trim()) {
    const bName = String(product.brand).trim();
    productSchema.brand = { '@type': 'Brand', name: bName };
    productSchema.manufacturer = { '@type': 'Organization', name: bName };
  }
  if (product.saleEndAt || product.saleEndDate) {
    productSchema.offers.priceValidUntil = String(product.saleEndAt || product.saleEndDate).slice(0, 10);
  }

  // Only emit aggregateRating when genuine verified reviews exist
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

  const hasFacetedQuery = Boolean(req.query.sort || req.query.filter || req.query.minPrice || req.query.maxPrice || (req.query.page && Number(req.query.page) > 1));

  // 1. Individual Product Page: /store?product=... or /store/:slugOrId
  const storeSlugMatch = path.match(/^\/store\/([^/]+)$/);
  const prodParamRaw = req.query.product || req.query.productId || (storeSlugMatch ? decodeURIComponent(storeSlugMatch[1]) : '');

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
      const prodName = String(product.title || product.name || 'Product');
      const priceNum = Number(product.price || 0);
      const priceStr = priceNum > 0 ? `KSh ${priceNum.toLocaleString('en-KE')}` : 'Best Price in KES';
      const cleanDesc =
        String(product.description || product.shortDescription || '')
          .replace(/<[^>]*>?/gm, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 160) ||
        `Buy ${prodName} in Kenya for ${priceStr}. Shop on Ropenix Collections with M-Pesa, card checkout, and delivery across Nairobi & Kenya.`;

      const rawImgs = [
        product.imageUrl || product.image_url || product.image,
        ...(Array.isArray(product.images) ? product.images : []),
      ]
        .filter((u): u is string => typeof u === 'string' && Boolean(u.trim()) && !u.startsWith('data:'))
        .map((u) => (u.startsWith('http') ? u : `${baseUrl}${u.startsWith('/') ? '' : '/'}${u}`));
      const prodImgs = Array.from(new Set(rawImgs.length > 0 ? rawImgs : [defaultImage]));

      const canonicalUrl = `${baseUrl}/store?product=${encodeURIComponent(String(product.id))}`;
      const ogImageUrl = `${baseUrl}/og-images/products/${encodeURIComponent(String(product.id))}.png?name=${encodeURIComponent(prodName)}&image=${encodeURIComponent(prodImgs[0])}&price=${priceNum}&currency=${encodeURIComponent(String(product.currency || 'KES'))}&v=${encodeURIComponent(String(product.updated_at || priceNum || ''))}`;
      const isAvailable =
        product.type === 'digital' ||
        product.type === 'service' ||
        ((product.stock === null || product.stock === undefined || Number(product.stock) > 0) && product.status === 'Active');

      const ssrBody = await renderSsrBodyForRoute({ path: '/store', product });

      return {
        title: `Buy ${prodName} in Kenya | ${priceStr} | Ropenix Collections`,
        description: cleanDesc,
        canonical: canonicalUrl,
        image: ogImageUrl,
        ogType: 'product',
        schema: buildProductMerchantSchemas(product, canonicalUrl, prodImgs, cleanDesc, baseUrl),
        ssrBody,
        productMeta: {
          retailerItemId: String(product.id),
          priceAmount: priceNum.toFixed(2),
          priceCurrency: String(product.currency || 'KES'),
          availability: isAvailable ? 'in stock' : 'out of stock',
          condition: 'new',
          brand: product.brand ? String(product.brand) : undefined,
        },
      };
    }

    return {
      title: 'Product Not Found | Ropenix Collections',
      description: 'The requested product is no longer available in the Ropenix Collections catalog.',
      canonical: `${baseUrl}/store`,
      image: defaultImage,
      notFound: true,
    };
  }

  // 2. Private, Account, Auth, or Checkout routes (Never index in Google/Bing/AI Search)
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

  // 3. Brand Filter: /store?brand=...
  if (path === '/store' && req.query.brand) {
    const brandName = String(req.query.brand).trim();
    const canonical = `${baseUrl}/store?brand=${encodeURIComponent(brandName)}`;
    const ssrBody = await renderSsrBodyForRoute({ path: '/store', brand: brandName });
    return {
      title: `Buy ${brandName} Products in Kenya | ${brandName} Prices | Ropenix Collections`,
      description: `Shop authentic ${brandName} products in Kenya priced in KES on Ropenix Collections. Fast Nairobi & nationwide delivery with M-Pesa and card checkout.`,
      canonical,
      image: defaultImage,
      noindex: hasFacetedQuery,
      ssrBody,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${brandName} Products in Kenya`,
        url: canonical,
      },
    };
  }

  // 4. Category Filter: /store?category=... or /category/:slug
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
    const canonical = `${baseUrl}/store?category=${encodeURIComponent(cat)}`;
    const ssrBody = await renderSsrBodyForRoute({ path: '/store', category: cat });

    return {
      title: `${cat} in Kenya | Shop ${cat} Online (KES) | Ropenix Collections`,
      description: `Shop ${cat} online in Kenya at Ropenix Collections. Compare prices in KES and enjoy M-Pesa checkout with courier delivery across Nairobi and Kenya.`,
      canonical,
      image: ogImageUrl,
      noindex: hasFacetedQuery,
      ssrBody,
    };
  }

  // 5. Standard public routes
  const ssrBody = await renderSsrBodyForRoute({ path });
  switch (path) {
    case '/store':
      return {
        title: 'Store & Online Catalog in Kenya (KES) | Ropenix Collections',
        description: 'Shop electronics, computer monitors, fashion, bespoke tailoring, beauty, and digital assets in Kenyan Shillings (KES) with delivery across Kenya.',
        canonical: `${baseUrl}/store`,
        image: defaultImage,
        noindex: hasFacetedQuery,
        ssrBody,
      };
    case '/services':
      return {
        title: 'Bespoke Tailoring & Custom Garment Services Kenya | Ropenix Collections',
        description: 'Commission custom tailored garments in Nairobi with precision measurements, fabric curation, and consultation via Ropenix Collections.',
        canonical: `${baseUrl}/services`,
        image: defaultImage,
        ssrBody,
      };
    case '/blog':
      return {
        title: 'Buying Guides & Journal for Kenya | Ropenix Collections',
        description: 'Read electronics, 4K monitor, laptop, workspace, and fashion buying guides tailored for shoppers in Kenya.',
        canonical: `${baseUrl}/blog`,
        image: defaultImage,
        ssrBody,
      };
    case '/track':
      return {
        title: 'Real-Time Order Tracking & Courier Transit | Ropenix Collections',
        description: 'Track your Ropenix Kenya orders with live dispatch updates and courier checkpoints.',
        canonical: `${baseUrl}/track`,
        image: defaultImage,
        noindex: true,
        ssrBody,
      };
    case '/contact':
      return {
        title: 'About & Contact Ropenix Collections Kenya',
        description: 'Contact Ropenix Collections in Nairobi, Kenya for customer support, product inquiries, bulk orders, and bespoke services.',
        canonical: `${baseUrl}/contact`,
        image: defaultImage,
        ssrBody,
      };
    case '/shipping-returns':
      return {
        title: 'Delivery, Returns & Warranty Policy | Ropenix Collections Kenya',
        description: 'Read Ropenix Collections shipping, Nairobi & nationwide Kenya courier delivery, return eligibility, and warranty policy.',
        canonical: `${baseUrl}/shipping-returns`,
        image: defaultImage,
        ssrBody,
      };
    case '/privacy':
      return {
        title: 'Privacy Policy & Cookie Controls | Ropenix Collections',
        description: 'Learn how Ropenix Collections protects customer information, consent preferences, and transaction security.',
        canonical: `${baseUrl}/privacy`,
        image: defaultImage,
        ssrBody,
      };
    case '/terms':
      return {
        title: 'Terms & Conditions | Ropenix Collections Kenya',
        description: 'Read the Terms & Conditions governing KES pricing, orders, M-Pesa/card payments, delivery, and returns on Ropenix Collections.',
        canonical: `${baseUrl}/terms`,
        image: defaultImage,
        ssrBody,
      };
    default:
      return {
        title: 'Ropenix Collections | Online Shopping Store in Kenya (KES)',
        description: 'Discover electronics, 4K monitors, curated fashion, bespoke tailoring, and everyday essentials in Kenya priced in KES with fast delivery.',
        canonical: `${baseUrl}/`,
        image: defaultImage,
        ssrBody,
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

    // 7. Inject Verification Tokens (Meta, Google Search Console, Bing Webmaster Tools) if set in env
    const verifications: string[] = [];
    const metaDomainToken = (process.env.META_DOMAIN_VERIFICATION || process.env.VITE_META_DOMAIN_VERIFICATION || '').trim();
    if (metaDomainToken && !html.includes('facebook-domain-verification')) {
      verifications.push(`  <meta name="facebook-domain-verification" content="${escapeAttr(metaDomainToken)}" />`);
    }
    const googleVerifyToken = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
    if (googleVerifyToken && !html.includes('google-site-verification')) {
      verifications.push(`  <meta name="google-site-verification" content="${escapeAttr(googleVerifyToken)}" />`);
    }
    const bingVerifyToken = (process.env.BING_SITE_VERIFICATION || process.env.MSVALIDATE_01 || '').trim();
    if (bingVerifyToken && !html.includes('msvalidate.01')) {
      verifications.push(`  <meta name="msvalidate.01" content="${escapeAttr(bingVerifyToken)}" />`);
    }
    if (verifications.length > 0) {
      html = html.replace(/<head>/i, `<head>\n${verifications.join('\n')}`);
    }

    // 7b. Sync runtime Meta Pixel ID from DB/env so Browser Pixel and CAPI never diverge
    try {
      const activePixelId = await getMetaPixelId();
      if (activePixelId && /^\d{8,24}$/.test(activePixelId) && activePixelId !== '1146121417764208') {
        html = html.replace(/1146121417764208/g, activePixelId);
      }
      if (activePixelId) {
        html = html.replace(
          /<\/head>/i,
          `  <script>window.__activeMetaPixelId = ${JSON.stringify(activePixelId)};</script>\n</head>`
        );
      }
    } catch {}

    // 8. Robots directives (noindex for private or paginated/faceted filters)
    if (meta.noindex) {
      const directive = req.query.page || req.query.sort || req.query.filter ? 'noindex, follow' : 'noindex, nofollow';
      html = html.replace(/(<meta\s+name=["']robots["']\s+content=)[^>]*>/i, `<meta name="robots" content="${directive}" />`);
      html = html.replace(/(<meta\s+name=["']googlebot["']\s+content=)[^>]*>/i, `<meta name="googlebot" content="${directive}" />`);
      html = html.replace(/(<meta\s+name=["']bingbot["']\s+content=)[^>]*>/i, `<meta name="bingbot" content="${directive}" />`);
    }

    // 9. Inject Meta OpenGraph Product microdata tags
    if (meta.productMeta) {
      const pm = meta.productMeta;
      const productMetaTags = [
        `  <meta property="product:retailer_item_id" content="${escapeAttr(pm.retailerItemId)}" />`,
        `  <meta property="product:price:amount" content="${escapeAttr(pm.priceAmount)}" />`,
        `  <meta property="product:price:currency" content="${escapeAttr(pm.priceCurrency)}" />`,
        `  <meta property="product:availability" content="${escapeAttr(pm.availability)}" />`,
        `  <meta property="product:condition" content="${escapeAttr(pm.condition)}" />`,
        ...(pm.brand ? [`  <meta property="product:brand" content="${escapeAttr(pm.brand)}" />`] : []),
      ].join('\n');
      html = html.replace(/<\/head>/i, `\n${productMetaTags}\n</head>`);
    }

    // 10. Inject structured data schema
    if (meta.schema) {
      const schemaScript = `\n  <!-- Search Engine Structured Data (Auto-Injected) -->\n  <script type="application/ld+json">\n${JSON.stringify(meta.schema, null, 2)}\n  </script>\n`;
      html = html.replace(/<\/head>/i, `${schemaScript}</head>`);
    }

    // 11. Inject visible SSR semantic body HTML inside <div id="root"> for Search & AI crawlers (replaced cleanly by React hydration)
    if (meta.ssrBody && html.includes('<div id="root"></div>')) {
      html = html.replace('<div id="root"></div>', `<div id="root">${meta.ssrBody}</div>`);
    }

    // 12. Inject slim SSR Bootstrap JSON (products + hero banners/settings) so Cold Page Load renders real Hero & Cards on Frame 0 with zero Preloader CLS
    if (!meta.noindex) {
      try {
        const cleanPath = req.path.toLowerCase().replace(/\/+$/, '') || '/';
        if (cleanPath === '/' || cleanPath === '/store' || cleanPath.startsWith('/category/')) {
          const allProds = await loadProductsCache();
          const activeProds = (Array.isArray(allProds) ? allProds : [])
            .filter((p: any) => p && (p.status || 'Active').toLowerCase() === 'active' && !p.isHidden && !p.isArchived)
            .sort((a: any, b: any) => {
              const tA = a.created_at || a.createdAt ? new Date(a.created_at || a.createdAt).getTime() : 0;
              const tB = b.created_at || b.createdAt ? new Date(b.created_at || b.createdAt).getTime() : 0;
              if (tA !== tB) return tB - tA;
              return String(b.id || '').localeCompare(String(a.id || ''));
            });

          const stripBootstrapProduct = (rawProd: any) => {
            const p = toPublicProduct(rawProd) as any;
            const cleanImgs = (Array.isArray(p.images) ? p.images : [])
              .filter((u: any) => typeof u === 'string' && !u.startsWith('data:'))
              .slice(0, 2);
            const primaryImg =
              typeof p.imageUrl === 'string' && !p.imageUrl.startsWith('data:')
                ? p.imageUrl
                : cleanImgs[0] || '';
            const rawDesc = typeof p.description === 'string' ? p.description : '';
            return {
              ...p,
              imageUrl: primaryImg,
              images: cleanImgs,
              description: rawDesc.length > 600 ? rawDesc.slice(0, 600) : rawDesc,
            };
          };

          const prodQueryParam = String(req.query.product || req.query.productId || '').trim().toLowerCase();
          const topList = activeProds.slice(0, 24);
          if (prodQueryParam) {
            const matched = activeProds.find(
              (p: any) =>
                String(p.id).toLowerCase() === prodQueryParam ||
                (p.slug && String(p.slug).toLowerCase() === prodQueryParam) ||
                (p.sku && String(p.sku).toLowerCase() === prodQueryParam)
            );
            if (matched && !topList.some((x: any) => String(x.id) === String(matched.id))) {
              topList.unshift(matched);
            }
          }

          let heroSettings: any = { disableOnMobile: false, enabled: true };
          let heroBanners: any[] = [];
          try {
            if (typeof (mysqlDb as any).getAppSetting === 'function') {
              const s = await (mysqlDb as any).getAppSetting('hero_slider_settings', { disableOnMobile: false, enabled: true });
              if (s) heroSettings = { disableOnMobile: Boolean(s.disableOnMobile), enabled: s.enabled !== false };
            }
            if (typeof (mysqlDb as any).getAllSqliteHeroBanners === 'function') {
              const rawBanners = await (mysqlDb as any).getAllSqliteHeroBanners();
              const now = Date.now();
              heroBanners = (Array.isArray(rawBanners) ? rawBanners : [])
                .filter((b: any) => {
                  const isAct = b.is_active !== undefined ? b.is_active : b.active !== false;
                  if (!isAct) return false;
                  if (b.start_date && new Date(b.start_date).getTime() > now) return false;
                  if (b.end_date && new Date(b.end_date).getTime() < now) return false;
                  return true;
                })
                .sort((a: any, b: any) => (a.display_order ?? a.displayOrder ?? 0) - (b.display_order ?? b.displayOrder ?? 0))
                .map((b: any) => {
                  const copy = { ...b };
                  for (const k of ['background_image_url', 'backgroundImage', 'bgImageUrl', 'hero_image_url', 'heroImage', 'hero_image', 'background_image']) {
                    if (typeof copy[k] === 'string' && copy[k].startsWith('data:') && copy[k].length > 4096) {
                      copy[k] = '';
                    }
                  }
                  return copy;
                });
            }
          } catch {}

          let preloadTag = '';
          const firstSlide = heroBanners[0];
          if (firstSlide && heroSettings.enabled !== false && !heroSettings.disableOnMobile) {
            const bgCandidate = firstSlide.background_image_url || firstSlide.backgroundImage || '';
            const sideCandidate = firstSlide.hero_image_url || firstSlide.heroImage || '';
            const isBgPreload = Boolean(bgCandidate && typeof bgCandidate === 'string' && !bgCandidate.startsWith('data:'));
            const heroPreloadCandidate = isBgPreload ? bgCandidate : (typeof sideCandidate === 'string' ? sideCandidate : '');
            if (heroPreloadCandidate && !heroPreloadCandidate.startsWith('data:')) {
              const targetWidth = isBgPreload ? 1200 : 800;
              const optimizedPreloadHref = heroPreloadCandidate.includes('/uploads/')
                ? `${heroPreloadCandidate.split('?')[0]}?w=${targetWidth}&q=80&f=webp`
                : heroPreloadCandidate;
              preloadTag = `  <link rel="preload" as="image" href="${escapeAttr(optimizedPreloadHref)}" fetchpriority="high" />\n`;
            }
          }

          const bootstrapPayload = JSON.stringify({
            products: topList.map(stripBootstrapProduct),
            heroSettings,
            heroBanners,
          }).replace(/</g, '\\u003c');

          html = html.replace(
            /<\/head>/i,
            `${preloadTag}  <script id="ropenix-bootstrap">window.__INITIAL_BOOTSTRAP__=${bootstrapPayload};</script>\n</head>`
          );
        }
      } catch {}
    }

    return { html, status: 200 };
  } catch {
    return { html: rawHtml, status: 200 };
  }
}

export default router;
