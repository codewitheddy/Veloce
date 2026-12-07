/**
 * seo-crawlability.test.ts
 *
 * Vitest tests covering:
 *  - Redirect rules (301 for /home, /home/, trailing slashes)
 *  - Sitemap structure and product URL inclusion
 *  - robots.txt required content
 *  - Nav snapshot injection in HTML
 *  - Product snippet injection in HTML
 *
 * Uses the Express app directly (no network). No production DB required.
 * Products/categories are mocked via module stubs.
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import express from 'express';
import request from 'supertest';

// ---------------------------------------------------------------------------
// Mock DB and product cache so the tests are self-contained
// ---------------------------------------------------------------------------
vi.mock('../src/lib/mysql-db', () => ({
  getDbPool: vi.fn().mockResolvedValue({
    query: vi.fn().mockImplementation((sql: string) => {
      if (sql.includes('FROM products')) {
        return [[
          { id: 'prod-1', slug: 'test-shirt', name: 'Test Shirt', imageUrl: '/uploads/shirt.webp', images: null, status: 'Active', price: 2500, currency: 'KES', updated_at: '2026-09-01T10:00:00Z', created_at: '2026-08-01T10:00:00Z' },
          { id: 'prod-2', slug: 'leather-bag', name: 'Leather Bag', imageUrl: '/uploads/bag.webp', images: null, status: 'Active', price: 8500, currency: 'KES', updated_at: '2026-09-15T12:00:00Z', created_at: '2026-07-01T10:00:00Z' },
        ]];
      }
      if (sql.includes('FROM categories')) {
        return [[
          { id: 'cat-1', name: 'Clothing', slug: 'clothing', updated_at: '2026-09-01T00:00:00Z' },
          { id: 'cat-2', name: 'Accessories', slug: 'accessories', updated_at: '2026-09-01T00:00:00Z' },
        ]];
      }
      return [[]];
    }),
  }),
  getDbStatus: vi.fn().mockResolvedValue({ connected: true, message: 'ok', stats: {} }),
  initializeDatabaseSchema: vi.fn().mockResolvedValue(undefined),
  ensureDefaultAdminUser: vi.fn().mockResolvedValue(undefined),
  ensureDefaultCustomers: vi.fn().mockResolvedValue(undefined),
  ensureDefaultProducts: vi.fn().mockResolvedValue(undefined),
  ensureDefaultHeroBanners: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../server/routes/products', async (importOriginal) => {
  const actual = await importOriginal() as any;
  return {
    ...actual,
    loadProductsCache: vi.fn().mockResolvedValue([
      { id: 'prod-1', title: 'Test Shirt', name: 'Test Shirt', price: 2500, currency: 'KES', status: 'Active', isHidden: false, isArchived: false },
      { id: 'prod-2', title: 'Leather Bag', name: 'Leather Bag', price: 8500, currency: 'KES', status: 'Active', isHidden: false, isArchived: false },
    ]),
  };
});

// Also mock productSnippet loadProductsCache
vi.mock('../server/services/productSnippet', async (importOriginal) => {
  const actual = await importOriginal() as any;
  return {
    ...actual,
    getProductSnippet: vi.fn().mockImplementation(async (page: string) => {
      if (page === 'store') return '<div id="rop-ssr-products" aria-hidden="true" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)"><ul aria-label="Featured products"><li><a href="/store?product=prod-1">Test Shirt — KES 2,500</a></li><li><a href="/store?product=prod-2">Leather Bag — KES 8,500</a></li></ul></div>';
      return '<div id="rop-ssr-products" aria-hidden="true" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)"><ul aria-label="Featured products"><li><a href="/store?product=prod-1">Test Shirt — KES 2,500</a></li></ul></div>';
    }),
    invalidateProductSnippetCache: vi.fn(),
  };
});

// ---------------------------------------------------------------------------
// Build a minimal test app
// ---------------------------------------------------------------------------
let app: express.Application;

beforeAll(async () => {
  // Import after mocks are in place
  const { app: mainApp } = await import('../server/index');
  app = mainApp;
});

afterAll(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// TASK 1: Redirect rules
// ---------------------------------------------------------------------------
describe('Redirect rules', () => {
  it('redirects /home → / with 301', async () => {
    const res = await request(app).get('/home').redirects(0);
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/');
  });

  it('redirects /home/ → / with 301', async () => {
    const res = await request(app).get('/home/').redirects(0);
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/');
  });

  it('redirects /store/ → /store with 301', async () => {
    const res = await request(app).get('/store/').redirects(0);
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/store');
  });

  it('redirects /services/ → /services with 301', async () => {
    const res = await request(app).get('/services/').redirects(0);
    expect(res.status).toBe(301);
    expect(res.headers.location).toBe('/services');
  });

  it('preserves query string when removing trailing slash', async () => {
    const res = await request(app).get('/store/?category=Clothing').redirects(0);
    expect(res.status).toBe(301);
    expect(res.headers.location).toMatch(/\/store\?/);
    expect(res.headers.location).toContain('category=Clothing');
  });

  it('does NOT redirect /api/ paths', async () => {
    const res = await request(app).get('/api/health').redirects(0);
    expect(res.status).not.toBe(301);
  });

  it('does NOT redirect root /', async () => {
    const res = await request(app).get('/').redirects(0);
    expect(res.status).not.toBe(301);
  });
});

// ---------------------------------------------------------------------------
// TASK 4: Sitemap
// ---------------------------------------------------------------------------
describe('Sitemap', () => {
  it('returns XML with correct content-type', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/xml/);
  });

  it('contains static page URLs', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.text).toContain('<loc>https://ropenix.co.ke/</loc>');
    expect(res.text).toContain('<loc>https://ropenix.co.ke/store</loc>');
    expect(res.text).toContain('<loc>https://ropenix.co.ke/blog</loc>');
  });

  it('contains product URLs with /store?product= format', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.text).toContain('/store?product=prod-1');
    expect(res.text).toContain('/store?product=prod-2');
  });

  it('contains lastmod from product updated_at', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.text).toContain('<lastmod>2026-09-01T10:00:00.000Z</lastmod>');
  });

  it('does NOT contain changefreq or priority', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.text).not.toContain('<changefreq>');
    expect(res.text).not.toContain('<priority>');
  });

  it('properly escapes & in URLs', async () => {
    // Category query params that contain & must be &amp; in XML
    const res = await request(app).get('/sitemap.xml');
    // If any URL contains a raw & (not &amp;), the XML is malformed
    // Strip out valid XML entity refs first, then check no bare & remains in loc elements
    const locContent = res.text.replace(/&amp;/g, '__AMP__');
    expect(locContent).not.toMatch(/<loc>[^<]*&[^<]*<\/loc>/);
  });

  it('contains category URLs', async () => {
    const res = await request(app).get('/sitemap.xml');
    expect(res.text).toContain('category=Clothing');
    expect(res.text).toContain('category=Accessories');
  });
});

// ---------------------------------------------------------------------------
// TASK 4: robots.txt
// ---------------------------------------------------------------------------
describe('robots.txt', () => {
  it('returns 200 with text/plain', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
  });

  it('contains Sitemap directive pointing to ropenix.co.ke', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.text).toContain('Sitemap: https://ropenix.co.ke/sitemap.xml');
  });

  it('disallows /login, /admin, /cart, /checkout, /account, /api/', async () => {
    const res = await request(app).get('/robots.txt');
    expect(res.text).toContain('Disallow: /login');
    expect(res.text).toContain('Disallow: /admin');
    expect(res.text).toContain('Disallow: /cart');
    expect(res.text).toContain('Disallow: /checkout');
    expect(res.text).toContain('Disallow: /account');
    expect(res.text).toContain('Disallow: /api/');
  });
});

// ---------------------------------------------------------------------------
// TASK 2 & 3: Server-rendered HTML
// ---------------------------------------------------------------------------
describe('Server-rendered HTML', () => {
  it('homepage HTML contains a link to /store', async () => {
    const res = await request(app).get('/').set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.text).toContain('href="/store"');
  });

  it('homepage HTML contains a link to /blog', async () => {
    const res = await request(app).get('/').set('Accept', 'text/html');
    expect(res.text).toContain('href="/blog"');
  });

  it('homepage HTML contains category links', async () => {
    const res = await request(app).get('/').set('Accept', 'text/html');
    expect(res.text).toContain('/store?category=Clothing');
  });

  it('homepage HTML contains at least one product link', async () => {
    const res = await request(app).get('/').set('Accept', 'text/html');
    expect(res.text).toContain('href="/store?product=prod-1"');
  });

  it('/store HTML contains product names and links', async () => {
    const res = await request(app).get('/store').set('Accept', 'text/html');
    expect(res.text).toContain('href="/store?product=prod-1"');
    expect(res.text).toContain('href="/store?product=prod-2"');
    expect(res.text).toContain('Test Shirt');
    expect(res.text).toContain('Leather Bag');
  });

  it('/store HTML includes KES price', async () => {
    const res = await request(app).get('/store').set('Accept', 'text/html');
    expect(res.text).toMatch(/KES[\s\S]*2[,.]?500/);
  });
});
