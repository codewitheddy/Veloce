/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Open Graph Image Routes
 * Serves dynamically generated OG images for social media sharing
 */

import { Router, Request, Response } from 'express';
import {
  generateHomepageOGImage,
  generateProductOGImage,
  generateCategoryOGImage,
  generateSearchOGImage,
  OG_IMAGE_CONFIG,
  getCachedOGImage,
  setCachedOGImage,
  getCacheKey,
  initOGCacheDir,
} from '../services/ogImageGenerator';
import { loadProductsCache } from './products';
import { getMysqlCategories } from '../../src/lib/mysql-db';

const router = Router();

// Initialize cache on startup
initOGCacheDir();

// ============================================================================
// Utility Functions
// ============================================================================

function setOGImageHeaders(res: Response): void {
  res.set({
    'Content-Type': 'image/png',
    'Cache-Control': 'public, max-age=86400, immutable', // 24 hours
    'ETag': `"og-${Date.now()}"`,
  });
}

function escapeSlug(slug: string): string {
  return slug
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

// ============================================================================
// Routes
// ============================================================================

/**
 * GET /og-images/home.png
 * Homepage OG image
 */
router.get('/home.png', async (_req: Request, res: Response) => {
  try {
    setOGImageHeaders(res);

    // Check cache
    const cached = await getCachedOGImage('home', 'homepage');
    if (cached) {
      return res.send(cached);
    }

    // Generate
    const image = await generateHomepageOGImage();

    // Cache
    await setCachedOGImage('home', 'homepage', image);

    res.send(image);
  } catch (err) {
    console.error('[OG Image Routes] Error generating homepage OG image:', err);
    res.status(500).json({ error: 'Failed to generate OG image' });
  }
});

/**
 * GET /og-images/products/:productId.png
 * Product-specific OG image
 * Query params:
 *   - name: Product name (overrides from DB)
 *   - image: Product image URL (overrides from DB)
 *   - price: Product price (overrides from DB)
 *   - currency: Currency code (default: KES)
 */
router.get('/products/:productId.png', async (req: Request, res: Response) => {
  try {
    setOGImageHeaders(res);

    const { productId } = req.params;
    const versionSuffix = req.query.v || req.query.price || '';
    const sanitizedId = escapeSlug(`${productId}${versionSuffix ? `-${String(versionSuffix)}` : ''}`);

    // Check cache
    const cached = await getCachedOGImage('product', sanitizedId);
    if (cached) {
      return res.send(cached);
    }

    // Get product data
    let productName = req.query.name ? String(req.query.name) : 'Product';
    let productImage = req.query.image ? String(req.query.image) : null;
    let price = req.query.price ? parseFloat(String(req.query.price)) : undefined;
    const currency = req.query.currency ? String(req.query.currency) : 'KES';

    // If no overrides, try to fetch from cache
    if (!req.query.name || !req.query.image) {
      try {
        const products = await loadProductsCache();
        const activeProducts = Array.isArray(products)
          ? products.filter((p: any) => p.status !== 'Draft' && !p.isHidden && !p.isArchived)
          : [];
        const product = activeProducts.find((p: any) =>
          String(p.id) === productId ||
          String(p.sku).toLowerCase() === productId.toLowerCase()
        );

        if (product) {
          productName = String(product.name || product.title || productName);
          productImage = String(product.imageUrl || product.image_url || product.image || productImage);
          if (product.price && !req.query.price) {
            price = product.price;
          }
        }
      } catch (err) {
        console.warn('[OG Image Routes] Error loading product data:', err);
      }
    }

    // Generate
    const image = await generateProductOGImage(productName, productImage, price, currency);

    // Cache
    await setCachedOGImage('product', sanitizedId, image);

    res.send(image);
  } catch (err) {
    console.error('[OG Image Routes] Error generating product OG image:', err);
    res.status(500).json({ error: 'Failed to generate product OG image' });
  }
});

/**
 * GET /og-images/categories/:categorySlug.png
 * Category-specific OG image
 * Query params:
 *   - name: Category name (overrides from DB)
 *   - image: Category image URL (overrides from DB)
 */
router.get('/categories/:categorySlug.png', async (req: Request, res: Response) => {
  try {
    setOGImageHeaders(res);

    const { categorySlug } = req.params;
    const sanitizedSlug = escapeSlug(categorySlug);

    // Check cache
    const cached = await getCachedOGImage('category', sanitizedSlug);
    if (cached) {
      return res.send(cached);
    }

    // Get category data
    let categoryName = req.query.name ? String(req.query.name) : categorySlug;
    let categoryImage = req.query.image ? String(req.query.image) : null;

    // If no overrides, try to fetch from DB
    if (!req.query.name || !req.query.image) {
      try {
        const categories = await getMysqlCategories();
        const category = Array.isArray(categories)
          ? categories.find((c: any) =>
              c.slug === categorySlug ||
              c.slug === sanitizedSlug ||
              c.name.toLowerCase() === categorySlug.toLowerCase()
            )
          : null;

        if (category) {
          categoryName = category.name || categoryName;
          categoryImage = category.imageUrl || category.image_url || category.image || categoryImage;
        }
      } catch (err) {
        console.warn('[OG Image Routes] Error loading category data:', err);
      }
    }

    // Generate
    const image = await generateCategoryOGImage(categoryName, categoryImage);

    // Cache
    await setCachedOGImage('category', sanitizedSlug, image);

    res.send(image);
  } catch (err) {
    console.error('[OG Image Routes] Error generating category OG image:', err);
    res.status(500).json({ error: 'Failed to generate category OG image' });
  }
});

/**
 * GET /og-images/search.png
 * Search results OG image
 * Query params:
 *   - q: Search query
 */
router.get('/search.png', async (req: Request, res: Response) => {
  try {
    setOGImageHeaders(res);

    const query = req.query.q ? String(req.query.q).slice(0, 100) : 'Search Results';
    const sanitizedQuery = escapeSlug(query);

    // Check cache
    const cached = await getCachedOGImage('search', sanitizedQuery);
    if (cached) {
      return res.send(cached);
    }

    // Generate
    const image = await generateSearchOGImage(query);

    // Cache
    await setCachedOGImage('search', sanitizedQuery, image);

    res.send(image);
  } catch (err) {
    console.error('[OG Image Routes] Error generating search OG image:', err);
    res.status(500).json({ error: 'Failed to generate search OG image' });
  }
});

/**
 * GET /og-images/cache-info.json
 * Cache statistics (admin use only)
 */
router.get('/cache-info.json', async (_req: Request, res: Response) => {
  try {
    // In production, check authorization before exposing cache info
    res.json({
      cacheDir: '/public/og-cache',
      maxAge: '24 hours',
      imageFormat: 'PNG',
      dimensions: `${OG_IMAGE_CONFIG.width}x${OG_IMAGE_CONFIG.height}`,
      aspectRatio: OG_IMAGE_CONFIG.aspectRatio,
      generated: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[OG Image Routes] Error getting cache info:', err);
    res.status(500).json({ error: 'Failed to get cache info' });
  }
});

export default router;
