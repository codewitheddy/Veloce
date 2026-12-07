/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Dynamic XML Sitemap Generator
 * Conforms strictly to sitemaps.org protocol & Google Search Console specifications.
 * Queries MySQL directly, extracts absolute image metadata, parses real updated_at timestamps,
 * and maintains a 1-hour in-memory cache to preserve database resources.
 */

import { Router, Request, Response } from 'express';
import { getDbPool } from '../../src/lib/mysql-db';

const router = Router();

// Allowed product statuses for public search engine indexing
export const ALLOWED_PRODUCT_STATUSES = ['Active', 'Out of Stock'] as const;

// Key static storefront pages (excluding cart, checkout, account, admin, and /track)
export const STATIC_PAGES = [
  '/',
  '/store',
  '/services',
  '/blog',
  '/contact',
  '/privacy',
] as const;

// In-Memory Cache with 1-hour TTL (3600000 ms)
interface SitemapCache {
  xml: string;
  timestamp: number;
}

let cachedSitemap: SitemapCache | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 Hour

/**
 * Escapes XML special characters according to XML 1.0 specifications
 */
export function escapeXml(str: string): string {
  return str.replace(/[<>&'"]/g, (char) => {
    switch (char) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case "'": return '&apos;';
      case '"': return '&quot;';
      default: return char;
    }
  });
}

/**
 * Defensively parses VARCHAR / TIMESTAMP date values into ISO 8601 strings.
 * Returns null if missing or invalid so <lastmod> can be cleanly omitted.
 */
export function formatIsoDate(dateVal: any): string | null {
  if (!dateVal) return null;
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  } catch {
    return null;
  }
}

/**
 * Extracts and normalizes valid image URLs (skips data: URIs, resolves relative paths).
 */
export function extractValidImages(imageUrl: any, imagesRaw: any, baseUrl: string): string[] {
  const urls: string[] = [];
  const candidates: any[] = [];

  if (imageUrl && typeof imageUrl === 'string') {
    candidates.push(imageUrl);
  }

  if (imagesRaw) {
    if (Array.isArray(imagesRaw)) {
      candidates.push(...imagesRaw);
    } else if (typeof imagesRaw === 'string') {
      const trimmed = imagesRaw.trim();
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            candidates.push(...parsed);
          }
        } catch {
          candidates.push(...trimmed.split(','));
        }
      } else {
        candidates.push(...trimmed.split(','));
      }
    }
  }

  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('data:')) continue;

    let fullUrl = trimmed;
    if (!fullUrl.startsWith('http://') && !fullUrl.startsWith('https://')) {
      fullUrl = `${baseUrl}${fullUrl.startsWith('/') ? '' : '/'}${fullUrl}`;
    }

    if (!urls.includes(fullUrl)) {
      urls.push(fullUrl);
    }
  }

  return urls;
}

/**
 * Generates the complete UTF-8 XML Sitemap string directly from MySQL
 */
export async function buildDynamicSitemap(baseUrl: string): Promise<string> {
  const pool = await getDbPool();

  // 1. Fetch active/in-stock products with minimal columns
  const [productRows]: any = await pool.query(
    `SELECT id, slug, name, imageUrl, images, status, updated_at, created_at 
     FROM products 
     WHERE status IN (?)
     ORDER BY id ASC`,
    [ALLOWED_PRODUCT_STATUSES as unknown as string[]]
  );

  // 2. Fetch active categories with minimal columns
  const [categoryRows]: any = await pool.query(
    `SELECT id, name, slug, updated_at 
     FROM categories 
     WHERE is_active = 1 
     ORDER BY display_order ASC, name ASC`
  );

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n`;
  xml += `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

  // A. Static Pages
  for (const pagePath of STATIC_PAGES) {
    const pageLoc = pagePath === '/' ? `${baseUrl}/` : `${baseUrl}${pagePath}`;
    xml += `  <url>\n`;
    xml += `    <loc>${escapeXml(pageLoc)}</loc>\n`;
    xml += `  </url>\n`;
  }

  // B. Product Pages (/store?product=<id>)
  if (Array.isArray(productRows)) {
    for (const prod of productRows) {
      if (!prod.id) continue;
      const encodedId = encodeURIComponent(String(prod.id));
      const loc = `${baseUrl}/store?product=${encodedId}`;
      const lastmod = formatIsoDate(prod.updated_at) || formatIsoDate(prod.created_at);

      xml += `  <url>\n`;
      xml += `    <loc>${escapeXml(loc)}</loc>\n`;
      if (lastmod) {
        xml += `    <lastmod>${lastmod}</lastmod>\n`;
      }

      // Images
      const prodImages = extractValidImages(prod.imageUrl, prod.images, baseUrl);
      const prodTitle = prod.name ? escapeXml(String(prod.name)) : 'Product Image';
      for (const imgUrl of prodImages) {
        xml += `    <image:image>\n`;
        xml += `      <image:loc>${escapeXml(imgUrl)}</image:loc>\n`;
        xml += `      <image:title>${prodTitle}</image:title>\n`;
        xml += `    </image:image>\n`;
      }

      xml += `  </url>\n`;
    }
  }

  // C. Category Pages (/store?category=<encoded_name>)
  if (Array.isArray(categoryRows)) {
    for (const cat of categoryRows) {
      if (!cat.name) continue;
      const encodedCatName = encodeURIComponent(String(cat.name));
      const loc = `${baseUrl}/store?category=${encodedCatName}`;
      const lastmod = formatIsoDate(cat.updated_at);

      xml += `  <url>\n`;
      xml += `    <loc>${escapeXml(loc)}</loc>\n`;
      if (lastmod) {
        xml += `    <lastmod>${lastmod}</lastmod>\n`;
      }
      xml += `  </url>\n`;
    }
  }

  xml += `</urlset>`;
  return xml;
}

/**
 * Dynamic Sitemap Route Handler
 * Serves cached XML when available; generates fresh XML on cache miss or ?refresh=1
 */
async function handleSitemapRequest(req: Request, res: Response) {
  try {
    const rawSiteUrl = process.env.SITE_URL || 'https://ropenix.co.ke';
    const baseUrl = rawSiteUrl.replace(/\/+$/, '');
    const isRefreshRequested = req.query.refresh === '1' || req.query.refresh === 'true';

    if (!isRefreshRequested && cachedSitemap && (Date.now() - cachedSitemap.timestamp < CACHE_TTL_MS)) {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-Sitemap-Cache', 'HIT');
      return res.status(200).send(cachedSitemap.xml);
    }

    const xml = await buildDynamicSitemap(baseUrl);
    cachedSitemap = {
      xml,
      timestamp: Date.now(),
    };

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('X-Sitemap-Cache', 'MISS');
    return res.status(200).send(xml);
  } catch (err: any) {
    console.error('[Sitemap Error] Failed to generate dynamic sitemap.xml:', err);
    return res.status(500).type('text/plain; charset=utf-8').send('Error generating dynamic sitemap.xml');
  }
}

// Mount both canonical route and verification test route
router.get(['/sitemap.xml', '/sitemap-test.xml'], handleSitemapRequest);

export default router;
