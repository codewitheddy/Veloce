/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Primary Products Router
 */

import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  getMysqlProducts,
  getMysqlProductById,
  saveMysqlProduct,
  deleteMysqlProduct,
  getMysqlCategories,
  getMysqlReviewsByProduct,
  getMysqlProductReviewsSummary,
  getDbPool,
} from '../../src/lib/mysql-db';
import { requireAdmin, optionalAuth } from '../middleware/auth';
import { cartStreamManager } from '../services/cartStream';

// Domain types & utility imports
import type { Product, ProductOption, ProductVariant, PublicProduct } from '../types/product';
import {
  parseBool,
  parseJsonArray,
  parseJsonObject,
  pickFirst,
  dedupeUrls,
  isValidImageUrl,
  sanitizeRichText,
  sanitizeCategorySlug,
  hasParentCycle,
  detectTreeCycle,
  toPublicProduct,
} from '../utils/product-utils';
import {
  loadProductsCache,
  normalizeProduct,
  normalizeProductVariants,
  getCachedProduct,
  getAllCachedProducts,
  setCachedProduct,
  deleteCachedProduct,
  invalidateProductCache,
  persistProductsCache,
} from '../services/productCache';
import { invalidateSeoCache } from '../services/seoCache';

// Subrouters
import categoriesRouter from './categories';
import inventoryRouter from './inventory';

// Re-export helpers, cache, and types for backwards-compatibility with existing tests and scripts
export type {
  Product,
  ProductOption,
  ProductVariant,
  PublicProduct,
};
export {
  parseBool,
  parseJsonArray,
  parseJsonObject,
  pickFirst,
  dedupeUrls,
  isValidImageUrl,
  sanitizeRichText,
  sanitizeCategorySlug,
  hasParentCycle,
  detectTreeCycle,
  toPublicProduct,
  loadProductsCache,
  normalizeProduct,
  normalizeProductVariants,
  getCachedProduct,
  getAllCachedProducts,
  setCachedProduct,
  deleteCachedProduct,
  invalidateProductCache,
  persistProductsCache,
};

const router = Router();

// ==========================================
// Async Handler & Error Handling
// ==========================================
type AsyncRequestHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

export const asyncHandler = (fn: AsyncRequestHandler) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// ==========================================
// Zod Schemas for Product Validation
// ==========================================
const normalizeProductStatus = (val: unknown) => {
  if (typeof val !== 'string') return 'Active';
  const s = val.trim().toLowerCase();
  if (s === 'published' || s === 'active') return 'Active';
  if (s === 'draft' || s === 'scheduled') return 'Draft';
  if (s === 'archived') return 'Archived';
  if (s === 'inactive') return 'Inactive';
  if (s === 'out of stock' || s === 'out_of_stock') return 'Out of Stock';
  return val;
};

const productStatusEnum = z.preprocess(
  (v) => (v === undefined || v === null || v === '' ? 'Active' : normalizeProductStatus(v)),
  z.enum(['Active', 'Inactive', 'Draft', 'Archived', 'Out of Stock'])
);

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(255),
  sku: z.string().trim().max(100).optional().nullable(),
  brand: z.string().trim().max(100).optional().nullable(),
  countryOfOrigin: z.string().trim().max(100).optional().nullable(),
  country_of_origin: z.string().trim().max(100).optional().nullable(),
  description: z.string().optional().nullable(),
  shortDescription: z.string().optional().nullable(),
  short_description: z.string().optional().nullable(),
  detailedDescription: z.string().optional().nullable(),
  detailed_description: z.string().optional().nullable(),
  features: z.union([z.array(z.string()), z.string()]).optional().nullable(),
  specifications: z.union([z.array(z.any()), z.string()]).optional().nullable(),
  specs: z.union([z.array(z.any()), z.string()]).optional().nullable(),
  whatsInTheBox: z.string().optional().nullable(),
  price: z.coerce.number({ message: 'Price must be a valid number' }).finite('Price must be finite').min(0, 'Price must be non-negative'),
  basePrice: z.coerce.number().finite().min(0).optional().nullable(),
  originalPrice: z.coerce.number().finite().min(0).optional().nullable(),
  original_price: z.coerce.number().finite().min(0).optional().nullable(),
  compareAtPrice: z.coerce.number().finite().min(0).optional().nullable(),
  compare_at_price: z.coerce.number().finite().min(0).optional().nullable(),
  previousPrice: z.coerce.number().finite().min(0).optional().nullable(),
  costPrice: z.coerce.number().finite().min(0).optional().nullable(),
  cost_price: z.coerce.number().finite().min(0).optional().nullable(),
  category: z.string().trim().max(100).optional().nullable(),
  subcategoryId: z.string().trim().max(100).optional().nullable(),
  type: z.string().trim().max(50).optional().nullable(),
  status: productStatusEnum.optional().default('Active'),
  imageUrl: z.string().max(4096).optional().nullable(),
  image_url: z.string().max(4096).optional().nullable(),
  images: z.union([z.array(z.string().max(4096)).max(50, 'Cannot exceed 50 images'), z.string()]).optional().nullable(),
  gallery_images: z.union([z.array(z.string().max(4096)).max(50, 'Cannot exceed 50 images'), z.string()]).optional().nullable(),
  stock: z.coerce.number().int('Stock must be an integer').finite().min(0, 'Stock cannot be negative').optional().default(10),
  lowStockThreshold: z.coerce.number().int().finite().min(0).optional().nullable(),
  low_stock_threshold: z.coerce.number().int().finite().min(0).optional().nullable(),
  track_stock: z.union([z.boolean(), z.coerce.number(), z.string()]).optional().nullable(),
  is_featured: z.union([z.boolean(), z.coerce.number(), z.string()]).optional().nullable(),
  isFeatured: z.union([z.boolean(), z.coerce.number(), z.string()]).optional().nullable(),
  tags: z.union([z.string(), z.array(z.string())]).optional().nullable(),
  has_size_guide: z.union([z.boolean(), z.coerce.number(), z.string()]).optional().nullable(),
  hasSizeGuide: z.union([z.boolean(), z.coerce.number(), z.string()]).optional().nullable(),
  size_guide_type: z.string().trim().max(100).optional().nullable(),
  sizeGuideType: z.string().trim().max(100).optional().nullable(),
  size_guide: z.string().optional().nullable(),
  sizeGuide: z.string().optional().nullable(),
  available_sizes: z.array(z.string()).optional().nullable(),
  availableSizes: z.array(z.string()).optional().nullable(),
  color_options: z.array(z.any()).optional().nullable(),
  colorOptions: z.array(z.any()).optional().nullable(),
  material: z.string().trim().max(100).optional().nullable(),
  care_instructions: z.string().optional().nullable(),
  careInstructions: z.string().optional().nullable(),
  has_variants: z.union([z.boolean(), z.coerce.number(), z.string()]).optional().nullable(),
  hasVariants: z.union([z.boolean(), z.coerce.number(), z.string()]).optional().nullable(),
  options: z.array(z.any()).optional().nullable(),
  color_images: z.union([z.record(z.string(), z.any()), z.string()]).optional().nullable(),
  colorImages: z.union([z.record(z.string(), z.any()), z.string()]).optional().nullable(),
  variations: z.array(z.any()).optional().nullable(),
  variant_matrix: z.array(z.any()).optional().nullable(),
  variantMatrix: z.array(z.any()).optional().nullable(),
  variants: z.array(z.any()).optional().nullable(),
  unit_measurement: z.string().trim().max(50).optional().nullable(),
  unitMeasurement: z.string().trim().max(50).optional().nullable(),
  unit_value: z.union([z.number(), z.string()]).optional().nullable(),
  unitValue: z.union([z.number(), z.string()]).optional().nullable(),
  weight: z.union([z.number(), z.string()]).optional().nullable(),
  length: z.union([z.number(), z.string()]).optional().nullable(),
}).strip();

export const updateProductSchema = createProductSchema.partial();

export const bulkActionSchema = z.object({
  product_ids: z.array(z.string().trim().min(1, 'Product ID cannot be empty'))
    .min(1, 'product_ids array required and cannot be empty')
    .max(500, 'Cannot exceed 500 product IDs in a single bulk action'),
  action: z.enum(['archive', 'delete', 'update_status'], {
    message: "Action must be one of: 'archive', 'delete', 'update_status'",
  }),
  status: productStatusEnum.optional(),
});

// ==========================================
// Zod Schemas for Options and Variants
// ==========================================
export const productOptionValueSchema = z.union([
  z.string().trim().min(1, 'Option value cannot be empty'),
  z.object({
    id: z.string().optional(),
    name: z.string().trim().min(1, 'Option value cannot be empty'),
    position: z.number().optional(),
  }),
]);

export const productOptionItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, 'Option name is required'),
  position: z.number().optional(),
  values: z.array(productOptionValueSchema).min(1, 'Each option must have at least one value'),
});

export const updateOptionsSchema = z.object({
  options: z.array(productOptionItemSchema).superRefine((options, ctx) => {
    const names = options.map(o => o.name.trim().toLowerCase());
    const uniqueNames = new Set(names);
    if (uniqueNames.size !== names.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Option names must be unique.',
      });
    }

    for (const opt of options) {
      const valNames = opt.values.map(v => (typeof v === 'string' ? v.trim() : String(v.name || '').trim()).toLowerCase());
      const uniqueVals = new Set(valNames);
      if (uniqueVals.size !== valNames.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate values found in option "${opt.name}".`,
        });
      }
    }
  }),
  hasVariants: z.union([z.boolean(), z.coerce.number(), z.string()]).optional(),
  has_variants: z.union([z.boolean(), z.coerce.number(), z.string()]).optional(),
});

export const productVariantItemSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(1, 'All variants must have a valid SKU code.'),
  attributes: z.record(z.string(), z.string()).optional().default({}),
  price: z.coerce.number({ message: 'Price must be a valid number' }).min(0, 'Variant price cannot be negative.').finite().optional().nullable(),
  priceOverride: z.coerce.number().min(0).finite().optional().nullable(),
  compareAtPrice: z.coerce.number().min(0).finite().optional().nullable(),
  stockQty: z.coerce.number().int('Variant stock must be an integer').min(0, 'Variant stock quantity cannot be negative.').optional().default(10),
  active: z.boolean().optional().default(true),
  costPrice: z.coerce.number().min(0).finite().optional().nullable(),
  cost_price: z.coerce.number().min(0).finite().optional().nullable(),
});

export const updateVariantsSchema = z.object({
  variants: z.array(productVariantItemSchema).superRefine((variants, ctx) => {
    const skus = variants.map(v => v.sku.trim().toLowerCase());
    const uniqueSkus = new Set(skus);
    if (uniqueSkus.size !== skus.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Duplicate SKUs found among variants.',
      });
    }

    if (variants.length > 0 && !variants.some(v => v.active !== false)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one variant must be active.',
      });
    }
  }),
  hasVariants: z.union([z.boolean(), z.coerce.number(), z.string()]).optional(),
  has_variants: z.union([z.boolean(), z.coerce.number(), z.string()]).optional(),
});

// ==========================================
// STATIC ROUTES (DEFINED BEFORE /:id ROUTES)
// ==========================================

// 1. Mount Categories Subrouter
router.use('/categories', categoriesRouter);

// 2. Mount Inventory Subrouter
router.use('/inventory', inventoryRouter);

// 3. POST Bulk Action for Products
router.post(['/bulk_action', '/bulk_action/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const parseResult = bulkActionSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || 'Invalid bulk action payload.',
      details: parseResult.error.issues,
    });
  }

  const { product_ids, action, status: newStatus } = parseResult.data;
  await loadProductsCache();
  const pool = await getDbPool();
  let affectedCount = 0;
  const now = new Date().toISOString();

  try {
    if (action === 'archive') {
      const [res]: any = await pool.query(
        'UPDATE products SET status = ?, updated_at = ? WHERE id IN (?)',
        ['Archived', now, product_ids]
      );
      affectedCount = res.affectedRows || 0;
      for (const pid of product_ids) {
        const p = getCachedProduct(pid);
        if (p) setCachedProduct({ ...p, status: 'Archived', updated_at: now });
      }
    } else if (action === 'delete') {
      const [res]: any = await pool.query(
        'DELETE FROM products WHERE id IN (?)',
        [product_ids]
      );
      affectedCount = res.affectedRows || 0;
      for (const pid of product_ids) {
        deleteCachedProduct(pid);
      }
    } else if (action === 'update_status' && newStatus) {
      const [res]: any = await pool.query(
        'UPDATE products SET status = ?, updated_at = ? WHERE id IN (?)',
        [newStatus, now, product_ids]
      );
      affectedCount = res.affectedRows || 0;
      for (const pid of product_ids) {
        const p = getCachedProduct(pid);
        if (p) setCachedProduct({ ...p, status: newStatus, updated_at: now });
      }
    }
  } catch (dbErr: unknown) {
    console.error('[Products API] Bulk action failed in MySQL:', dbErr);
    return res.status(500).json({ success: false, error: 'Failed to execute bulk action in database.' });
  }

  // Broadcast real-time changes to active cart streams only after DB update succeeds
  for (const pid of product_ids) {
    const updatedProd = getCachedProduct(pid);
    if (updatedProd) {
      cartStreamManager.broadcastProductChange(pid, {
        status: updatedProd.status,
        stock: updatedProd.stock,
      });
    } else if (action === 'delete') {
      cartStreamManager.broadcastProductChange(pid, {
        status: 'deleted',
        deleted: true,
        stock: 0,
      });
    }
  }

  res.json({ success: true, message: `Bulk action '${action}' completed.`, affected_count: affectedCount });
  invalidateSeoCache();
}));

// 3b. POST /bulk_import (Atomic Sequential CSV Product Import — Coexists safely with manual products)
router.post(['/bulk_import', '/bulk_import/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const mode: 'create_new' | 'update_existing' = req.body?.mode === 'update_existing' ? 'update_existing' : 'create_new';

  if (rawItems.length === 0) {
    return res.status(400).json({ success: false, error: 'items array is required and cannot be empty.' });
  }
  if (rawItems.length > 500) {
    return res.status(400).json({ success: false, error: 'Maximum 500 products per bulk CSV batch.' });
  }

  await loadProductsCache();

  const createdProducts: Product[] = [];
  const updatedProducts: Product[] = [];
  const errors: Array<{ index: number; sku?: string; name?: string; error: string }> = [];

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    const parsed = createProductSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push({
        index: i,
        sku: raw?.sku ? String(raw.sku) : undefined,
        name: raw?.name ? String(raw.name) : undefined,
        error: parsed.error.issues[0]?.message || 'Validation failed.',
      });
      continue;
    }

    const data = parsed.data;
    const rawSku = data.sku ? String(data.sku).trim() : '';
    const existingBySku = rawSku ? getCachedProduct(rawSku) : undefined;

    const rawImages = data.images || data.gallery_images;
    const parsedImages = parseJsonArray<string>(rawImages).filter(isValidImageUrl);
    const primaryImg = (data.image_url && isValidImageUrl(data.image_url))
      ? data.image_url.trim()
      : (data.imageUrl && isValidImageUrl(data.imageUrl))
        ? data.imageUrl.trim()
        : (parsedImages[0] || '');
    const cleanImages = dedupeUrls([primaryImg, ...parsedImages].filter(isValidImageUrl)).slice(0, 50);

    const parsedTags = Array.isArray(data.tags)
      ? data.tags.map((t: any) => String(t ?? '').trim()).filter(Boolean)
      : (typeof data.tags === 'string' && data.tags.trim()
          ? data.tags.split(',').map((t: string) => t.trim()).filter(Boolean)
          : []);

    const now = new Date(Date.now() + i).toISOString();

    if (existingBySku && mode === 'update_existing') {
      const merged: Record<string, any> = {
        ...existingBySku,
        name: data.name,
        brand: data.brand ? String(data.brand).trim() : existingBySku.brand,
        countryOfOrigin: data.countryOfOrigin || data.country_of_origin || existingBySku.countryOfOrigin,
        country_of_origin: data.country_of_origin || data.countryOfOrigin || existingBySku.country_of_origin,
        type: data.type || existingBySku.type || 'physical',
        price: Number(data.price || 0),
        costPrice: data.costPrice !== undefined && data.costPrice !== null ? Number(data.costPrice) : (data.cost_price !== undefined && data.cost_price !== null ? Number(data.cost_price) : existingBySku.costPrice),
        cost_price: data.cost_price !== undefined && data.cost_price !== null ? Number(data.cost_price) : (data.costPrice !== undefined && data.costPrice !== null ? Number(data.costPrice) : existingBySku.cost_price),
        category: data.category || existingBySku.category || 'Workspace',
        description: sanitizeRichText(data.description ?? existingBySku.description ?? ''),
        imageUrl: primaryImg || cleanImages[0] || existingBySku.imageUrl || '',
        image_url: primaryImg || cleanImages[0] || existingBySku.image_url || '',
        images: cleanImages.length > 0 ? cleanImages : (existingBySku.images || []),
        gallery_images: cleanImages.length > 0 ? cleanImages : (existingBySku.images || []),
        tags: parsedTags.length > 0 ? parsedTags : (existingBySku.tags || []),
        status: data.status || existingBySku.status || 'Active',
        stock: (data.type || existingBySku.type) === 'physical' ? Number(data.stock ?? existingBySku.stock ?? 0) : 0,
        lowStockThreshold: Number(data.lowStockThreshold ?? data.low_stock_threshold ?? existingBySku.lowStockThreshold ?? 5),
        low_stock_threshold: Number(data.low_stock_threshold ?? data.lowStockThreshold ?? existingBySku.low_stock_threshold ?? 5),
        updated_at: now,
        updatedAt: now,
      };
      try {
        const saved = await saveMysqlProduct(merged);
        const cached = setCachedProduct(saved || merged);
        updatedProducts.push(cached);
      } catch (dbErr: any) {
        errors.push({ index: i, sku: rawSku, name: data.name, error: dbErr?.message || 'Failed updating product in DB.' });
      }
      continue;
    }

    // Create new row (in create_new mode, guarantee a non-colliding SKU if duplicate)
    let finalSku = rawSku || `SKU-${Date.now()}-${i + 1}`;
    if (getCachedProduct(finalSku)) {
      let suffix = 2;
      while (getCachedProduct(`${finalSku}-${suffix}`) && suffix < 1000) {
        suffix++;
      }
      finalSku = `${finalSku}-${suffix}`;
    }

    const newId = `prod-${crypto.randomUUID()}`;
    const newRecord: Record<string, any> = {
      id: newId,
      name: data.name,
      sku: finalSku,
      slug: `${String(data.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'item'}-${newId.slice(-6)}`,
      price: Number(data.price || 0),
      basePrice: Number(data.price || 0),
      costPrice: data.costPrice !== undefined && data.costPrice !== null ? Number(data.costPrice) : (data.cost_price !== undefined && data.cost_price !== null ? Number(data.cost_price) : null),
      cost_price: data.cost_price !== undefined && data.cost_price !== null ? Number(data.cost_price) : (data.costPrice !== undefined && data.costPrice !== null ? Number(data.costPrice) : null),
      category: data.category || 'Workspace',
      type: data.type || 'physical',
      status: data.status || 'Active',
      stock: (data.type || 'physical') === 'physical' ? Number(data.stock ?? 0) : 0,
      lowStockThreshold: Number(data.lowStockThreshold ?? data.low_stock_threshold ?? 5),
      low_stock_threshold: Number(data.low_stock_threshold ?? data.lowStockThreshold ?? 5),
      track_stock: (data.type || 'physical') === 'physical',
      is_featured: false,
      isFeatured: false,
      description: sanitizeRichText(data.description || ''),
      imageUrl: primaryImg || cleanImages[0] || '',
      image_url: primaryImg || cleanImages[0] || '',
      images: cleanImages,
      gallery_images: cleanImages,
      tags: parsedTags,
      hasVariants: false,
      has_variants: false,
      options: [],
      variantMatrix: [],
      variant_matrix: [],
      variants: [],
      variations: [],
      colorImages: {},
      color_images: {},
      hasSizeGuide: false,
      has_size_guide: false,
      brand: data.brand ? String(data.brand).trim() : null,
      countryOfOrigin: data.countryOfOrigin || data.country_of_origin || null,
      country_of_origin: data.country_of_origin || data.countryOfOrigin || null,
      created_at: now,
      createdAt: now,
      updated_at: now,
      updatedAt: now,
    };

    try {
      const saved = await saveMysqlProduct(newRecord);
      const cached = setCachedProduct(saved || newRecord);
      createdProducts.push(cached);
    } catch (dbErr: any) {
      errors.push({ index: i, sku: finalSku, name: data.name, error: dbErr?.message || 'Failed creating product in DB.' });
    }
  }

  invalidateSeoCache();

  return res.status(errors.length > 0 && createdProducts.length === 0 && updatedProducts.length === 0 ? 400 : 200).json({
    success: createdProducts.length > 0 || updatedProducts.length > 0,
    createdCount: createdProducts.length,
    updatedCount: updatedProducts.length,
    errorCount: errors.length,
    created: createdProducts,
    updated: updatedProducts,
    errors,
  });
}));

// 4. GET / (Catalog List with recursive category filtering & standardized pagination)
router.get(['/', ''], optionalAuth, asyncHandler(async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=120');
  await loadProductsCache();
  const isAdmin = Boolean(req.user && (req.user.role === 'admin' || req.user.is_staff || req.user.is_superuser));

  // The cache ALREADY stores pre-normalized Product objects! No need to re-normalize 2,000+ products.
  let result = getAllCachedProducts();
  const { status: statusFilter, category, search, type, on_sale, onSale } = req.query;

  // Non-admins can only see Active products on public endpoints
  if (!isAdmin) {
    result = result.filter(p => (p.status || 'Active').toLowerCase() === 'active');
  } else if (statusFilter && typeof statusFilter === 'string') {
    result = result.filter(p => p.status?.toLowerCase() === statusFilter.toLowerCase());
  }

  if (category && typeof category === 'string' && category.toLowerCase() !== 'all') {
    try {
      const allCats = await getMysqlCategories();
      const catQuery = category.trim().toLowerCase();
      const matchedCat = allCats.find(c =>
        (c.name && c.name.toLowerCase() === catQuery) ||
        (c.slug && c.slug.toLowerCase() === catQuery) ||
        String(c.id).toLowerCase() === catQuery
      );
      if (matchedCat) {
        // Recursively find all descendant category IDs
        const descendantIds = new Set<string>();
        const queue: string[] = [String(matchedCat.id).trim()];
        while (queue.length > 0) {
          const curr = queue.shift()!;
          for (const c of allCats) {
            if (c.parentId && String(c.parentId).trim() === curr) {
              const childId = String(c.id).trim();
              if (!descendantIds.has(childId)) {
                descendantIds.add(childId);
                queue.push(childId);
              }
            }
          }
        }

        const targetCats = [matchedCat, ...allCats.filter(c => descendantIds.has(String(c.id).trim()))];
        const validNames = new Set(targetCats.map(c => (c.name || '').trim().toLowerCase()).filter(Boolean));
        const validSlugs = new Set(targetCats.map(c => (c.slug || '').trim().toLowerCase()).filter(Boolean));
        const validIds = new Set(targetCats.map(c => String(c.id).trim()).filter(Boolean));

        result = result.filter(p => {
          const pCat = String(p.category || '').trim().toLowerCase();
          const pSub = String(p.subcategoryId || p.subcategory_id || '').trim().toLowerCase();
          const pCatId = String(p.category || '').trim();
          const pSubId = String(p.subcategoryId || p.subcategory_id || '').trim();

          return (
            validNames.has(pCat) ||
            validSlugs.has(pCat) ||
            validIds.has(pCatId) ||
            validNames.has(pSub) ||
            validSlugs.has(pSub) ||
            validIds.has(pSubId)
          );
        });
      } else {
        result = result.filter(p => (p.category || '').toLowerCase() === catQuery);
      }
    } catch {
      result = result.filter(p => (p.category || '').toLowerCase() === category.toLowerCase());
    }
  }

  if (type && typeof type === 'string' && type.toLowerCase() !== 'all') {
    result = result.filter(p => p.type?.toLowerCase() === type.toLowerCase());
  }

  const isOnSale = on_sale === 'true' || on_sale === '1' || onSale === 'true' || onSale === '1';
  if (isOnSale) {
    result = result.filter(p => {
      const orig = Number(p.original_price || p.originalPrice || p.previousPrice || 0);
      const pr = Number(p.price || 0);
      return orig > pr && pr > 0;
    });
  }

  if (search && typeof search === 'string') {
    const s = search.toLowerCase();
    result = result.filter(p => {
      const name = String(p.name ?? '').toLowerCase();
      const sku = String(p.sku ?? '').toLowerCase();
      const desc = String(p.description ?? '').toLowerCase();
      const tags = String(Array.isArray(p.tags) ? p.tags.join(',') : (p.tags ?? '')).toLowerCase();
      return name.includes(s) || sku.includes(s) || desc.includes(s) || tags.includes(s);
    });
  }

  // Ensure catalog always returns latest/newest products first by default
  const sortParam = (req.query.sort as string) || (req.query.sortBy as string) || 'latest';
  if (sortParam === 'price-asc') {
    result.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  } else if (sortParam === 'price-desc') {
    result.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  } else if (sortParam === 'alpha-asc') {
    result.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  } else if (sortParam === 'alpha-desc') {
    result.sort((a, b) => String(b.name || '').localeCompare(String(a.name || '')));
  } else {
    // Default: 'latest' / 'newest'
    result.sort((a, b) => {
      const timeA = a.created_at || a.createdAt ? new Date(a.created_at || a.createdAt).getTime() : 0;
      const timeB = b.created_at || b.createdAt ? new Date(b.created_at || b.createdAt).getTime() : 0;
      if (timeA !== timeB) return timeB - timeA;
      const numA = parseInt(String(a.id || '').replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(String(b.id || '').replace(/\D/g, ''), 10) || 0;
      if (numA !== numB) return numB - numA;
      return String(b.id || '').localeCompare(String(a.id || ''));
    });
  }

  // Strip cost price & sensitive supplier data for public unauthenticated visitors
  const finalResults = isAdmin ? result : result.map(toPublicProduct);

  // Support format=bare or all=true for callers that explicitly request the unpaginated list
  const isBare = req.query.format === 'bare' || req.query.all === 'true';
  if (isBare) {
    return res.json(finalResults);
  }

  // Standardized pagination: default limit 50, capped at 100, min 1
  const rawPage = parseInt((req.query.page as string) || '1', 10);
  const page = !isNaN(rawPage) && rawPage > 0 ? rawPage : 1;

  const rawLimit = parseInt((req.query.limit as string) || (req.query.page_size as string) || '50', 10);
  const limit = !isNaN(rawLimit) && rawLimit > 0 ? Math.min(Math.max(rawLimit, 1), 100) : 50;

  const total = finalResults.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const startIndex = (page - 1) * limit;
  const paginatedItems = finalResults.slice(startIndex, startIndex + limit);

  return res.json({
    results: paginatedItems,
    total,
    count: total,
    page,
    limit,
    totalPages,
  });
}));

// 5. POST / (Create Product)
router.post(['/', ''], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const parseResult = createProductSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || 'Product validation failed.',
      details: parseResult.error.issues,
    });
  }
  const data = parseResult.data;
  await loadProductsCache();

  const reqSku = data.sku ? String(data.sku).trim() : null;
  if (reqSku && getCachedProduct(reqSku)) {
    return res.status(409).json({ success: false, error: `Product with SKU '${reqSku}' already exists.`, code: 'DUPLICATE_ENTRY' });
  }

  const rawImages = data.images || data.gallery_images;
  const parsedImages = parseJsonArray<string>(rawImages).filter(isValidImageUrl);
  const primaryImg = (data.image_url && isValidImageUrl(data.image_url))
    ? data.image_url.trim()
    : (data.imageUrl && isValidImageUrl(data.imageUrl))
      ? data.imageUrl.trim()
      : (parsedImages[0] || '');
  const cleanImages = dedupeUrls([primaryImg, ...parsedImages].filter(isValidImageUrl)).slice(0, 50);

  const rawOpts = parseJsonArray<any>(data.options);
  const rawMatrix = parseJsonArray<any>(data.variant_matrix || data.variantMatrix || data.variants);
  const rawVars = parseJsonArray<any>(data.variants || data.variantMatrix || data.variant_matrix);
  const rawVariations = parseJsonArray<any>(data.variations);
  const rawColorImgs = parseJsonObject<Record<string, string>>(data.color_images || data.colorImages);

  const hasVariants = parseBool(pickFirst(data.hasVariants, data.has_variants), false);

  const newId = `prod-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const safePrice = Number(data.price || 0);
  const safeCostPrice = data.costPrice !== undefined && data.costPrice !== null
    ? Number(data.costPrice)
    : (data.cost_price !== undefined && data.cost_price !== null ? Number(data.cost_price) : null);

  if (safeCostPrice !== null && safePrice < safeCostPrice) {
    return res.status(400).json({
      success: false,
      error: `Selling price (${safePrice}) cannot be lower than cost price (${safeCostPrice}).`,
    });
  }

  const newProduct: Record<string, any> = {
    id: newId,
    name: data.name,
    sku: reqSku || `SKU-${Date.now()}`,
    price: safePrice,
    basePrice: data.basePrice !== undefined && data.basePrice !== null ? Number(data.basePrice) : safePrice,
    originalPrice: data.originalPrice !== undefined && data.originalPrice !== null ? Number(data.originalPrice) : (data.previousPrice !== undefined && data.previousPrice !== null ? Number(data.previousPrice) : null),
    original_price: data.original_price !== undefined && data.original_price !== null ? Number(data.original_price) : null,
    compareAtPrice: data.compareAtPrice !== undefined && data.compareAtPrice !== null ? Number(data.compareAtPrice) : null,
    compare_at_price: data.compare_at_price !== undefined && data.compare_at_price !== null ? Number(data.compare_at_price) : null,
    costPrice: safeCostPrice,
    cost_price: safeCostPrice,
    category: data.category || 'Uncategorized',
    subcategoryId: data.subcategoryId || null,
    type: data.type || 'physical',
    status: data.status || 'Active',
    stock: data.stock !== undefined ? Number(data.stock) : 10,
    lowStockThreshold: data.lowStockThreshold !== undefined && data.lowStockThreshold !== null ? Number(data.lowStockThreshold) : 5,
    low_stock_threshold: data.low_stock_threshold !== undefined && data.low_stock_threshold !== null ? Number(data.low_stock_threshold) : 5,
    track_stock: parseBool(data.track_stock, true),
    is_featured: parseBool(data.isFeatured !== undefined ? data.isFeatured : data.is_featured, false),
    isFeatured: parseBool(data.isFeatured !== undefined ? data.isFeatured : data.is_featured, false),
    description: sanitizeRichText(data.description || ''),
    shortDescription: data.shortDescription ? String(data.shortDescription).trim() : null,
    short_description: data.short_description ? String(data.short_description).trim() : (data.shortDescription ? String(data.shortDescription).trim() : null),
    detailedDescription: data.detailedDescription ? sanitizeRichText(data.detailedDescription) : null,
    detailed_description: data.detailed_description ? sanitizeRichText(data.detailed_description) : (data.detailedDescription ? sanitizeRichText(data.detailedDescription) : null),
    features: parseJsonArray<string>(data.features),
    specifications: parseJsonArray<any>(data.specifications || data.specs),
    specs: parseJsonArray<any>(data.specs || data.specifications),
    whatsInTheBox: data.whatsInTheBox ? String(data.whatsInTheBox).trim() : null,
    imageUrl: primaryImg || cleanImages[0] || '',
    image_url: primaryImg || cleanImages[0] || '',
    images: cleanImages,
    gallery_images: cleanImages,
    tags: Array.isArray(data.tags) ? data.tags : (typeof data.tags === 'string' ? data.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : []),
    hasVariants,
    has_variants: hasVariants,
    options: rawOpts,
    variantMatrix: rawMatrix,
    variant_matrix: rawMatrix,
    variants: rawVars,
    variations: rawVariations,
    availableSizes: parseJsonArray<string>(data.availableSizes || data.available_sizes),
    available_sizes: parseJsonArray<string>(data.available_sizes || data.availableSizes),
    colorOptions: parseJsonArray<string>(data.colorOptions || data.color_options),
    color_options: parseJsonArray<string>(data.color_options || data.colorOptions),
    colorImages: rawColorImgs,
    color_images: rawColorImgs,
    hasSizeGuide: parseBool(pickFirst(data.hasSizeGuide, data.has_size_guide), false),
    has_size_guide: parseBool(pickFirst(data.has_size_guide, data.hasSizeGuide), false),
    sizeGuideType: data.sizeGuideType || data.size_guide_type || null,
    size_guide_type: data.size_guide_type || data.sizeGuideType || null,
    sizeGuide: data.sizeGuide || data.size_guide || '',
    size_guide: data.size_guide || data.sizeGuide || '',
    material: data.material ? String(data.material).trim() : '',
    careInstructions: data.careInstructions || data.care_instructions || '',
    care_instructions: data.care_instructions || data.careInstructions || '',
    brand: data.brand ? String(data.brand).trim() : null,
    countryOfOrigin: data.countryOfOrigin || data.country_of_origin || null,
    country_of_origin: data.country_of_origin || data.countryOfOrigin || null,
    unit_measurement: data.unit_measurement || data.unitMeasurement || 'item',
    unitMeasurement: data.unitMeasurement || data.unit_measurement || 'item',
    unit_value: data.unit_value !== undefined ? data.unit_value : (data.unitValue !== undefined ? data.unitValue : 1),
    unitValue: data.unitValue !== undefined ? data.unitValue : (data.unit_value !== undefined ? data.unit_value : 1),
    weight: data.weight !== undefined && data.weight !== null ? Number(data.weight) : null,
    length: data.length !== undefined && data.length !== null ? Number(data.length) : null,
    created_at: now,
    createdAt: now,
    updated_at: now,
    updatedAt: now,
  };

  let savedProduct: Product;
  try {
    const saved = await saveMysqlProduct(newProduct);
    savedProduct = setCachedProduct(saved || newProduct);
  } catch (dbErr: any) {
    if (dbErr?.code === 'ER_DUP_ENTRY' || dbErr?.errno === 1062) {
      return res.status(409).json({ success: false, error: 'A product with this ID or SKU already exists in database.', code: 'DUPLICATE_ENTRY' });
    }
    console.error('[Products API] Failed to save product to MySQL:', dbErr);
    return res.status(500).json({ success: false, error: 'Failed to create product in database.' });
  }

  cartStreamManager.broadcastProductChange(newId, {
    status: savedProduct.status,
    stock: savedProduct.stock,
  });

  res.status(201).json({ success: true, message: 'Product created successfully.', product: savedProduct });
  invalidateSeoCache();
}));

// ==========================================
// DYNAMIC ROUTES (/:id)
// ==========================================

// 6. GET /:id/variants
router.get(['/:id/variants', '/:id/variants/'], asyncHandler(async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  const product = getCachedProduct(pid);
  if (!product) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  res.json({
    productId: product.id,
    hasVariants: product.hasVariants || product.has_variants || false,
    options: product.options || [],
    colorImages: product.colorImages || product.color_images || {},
    variants: product.variants || product.variantMatrix || product.variant_matrix || [],
  });
}));

// 7. PUT /:id/options
router.put(['/:id/options', '/:id/options/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const parseResult = updateOptionsSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || 'Invalid product options payload.',
      details: parseResult.error.format(),
    });
  }

  await loadProductsCache();
  const pid = String(req.params.id);
  const product = getCachedProduct(pid);
  if (!product) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  const { options } = parseResult.data;
  const hasVariants = parseBool(pickFirst(req.body.hasVariants, req.body.has_variants, product.hasVariants), false);

  const updatedProduct = {
    ...product,
    options,
    hasVariants,
    has_variants: hasVariants,
    updated_at: new Date().toISOString(),
  };

  try {
    const saved = await saveMysqlProduct(updatedProduct);
    setCachedProduct(saved || updatedProduct);
  } catch (dbErr: unknown) {
    console.error('[Products API] Failed to update options in MySQL:', dbErr);
    return res.status(500).json({ success: false, error: 'Failed to save product options to database.' });
  }

  cartStreamManager.broadcastProductChange(product.id, {
    options,
    hasVariants,
  });
  res.json({ success: true, message: 'Options updated successfully.', options, hasVariants });
}));

// 8. POST /:id/variants/generate
router.post(['/:id/variants/generate', '/:id/variants/generate/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  const product = getCachedProduct(pid);
  if (!product) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  const options: any[] = req.body.options || product.options || [];
  const validOptions = options.filter(o => o.name && o.values && o.values.length > 0);

  if (validOptions.length === 0) {
    return res.status(400).json({ success: false, error: 'Cannot generate variant matrix without defined options and values.' });
  }

  const totalCombinations = validOptions.reduce((acc, opt) => acc * opt.values.length, 1);
  if (totalCombinations > 250) {
    return res.status(400).json({
      success: false,
      error: `Combination count (${totalCombinations}) exceeds maximum allowed limit of 250. Please reduce options or option values.`,
    });
  }

  const optionValueArrays = validOptions.map(opt =>
    opt.values.map((v: any) => ({
      optionKey: String(opt.name || '').toLowerCase().trim().replace(/[\s-]+/g, '_'),
      valueName: typeof v === 'string' ? v.trim() : String(v.name || '').trim(),
    }))
  );

  const cartesian = (arrays: any[][]): any[][] => {
    return arrays.reduce((acc, curr) =>
      acc.flatMap(d => curr.map(e => [...d, e])),
      [[]] as any[][]
    );
  };

  const combinations = cartesian(optionValueArrays);
  const existingVariants = product.variants || product.variantMatrix || product.variant_matrix || [];
  const basePrice = Number(req.body.basePrice || product.price || 0);
  const baseSku = String(req.body.baseSku || product.sku || 'SKU').toUpperCase().trim();

  // Track all used SKUs to guarantee collision-free generation
  const seenSkus = new Set<string>();
  for (const ev of existingVariants) {
    if (ev.sku) seenSkus.add(String(ev.sku).trim().toUpperCase());
  }

  const newVariants = combinations.map(combo => {
    const attributes: Record<string, string> = {};
    combo.forEach(c => {
      attributes[c.optionKey] = c.valueName;
    });

    const existing = existingVariants.find((v: any) => {
      const keysA = Object.keys(v.attributes || {});
      const keysB = Object.keys(attributes);
      if (keysA.length !== keysB.length) return false;
      return keysB.every(k => String(v.attributes[k] ?? '').toLowerCase() === String(attributes[k] ?? '').toLowerCase());
    });

    if (existing) {
      if (existing.sku) seenSkus.add(String(existing.sku).trim().toUpperCase());
      return {
        ...existing,
        attributes,
      };
    }

    const skuSuffix = Object.values(attributes)
      .map(val => String(val ?? '').replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase())
      .filter(Boolean)
      .join('-');

    const baseCandidate = `${baseSku}-${skuSuffix || 'DEF'}`;
    let candidate = baseCandidate;
    let counter = 1;
    while (seenSkus.has(candidate.toUpperCase())) {
      counter++;
      candidate = `${baseCandidate}-${counter}`;
    }
    seenSkus.add(candidate.toUpperCase());

    return {
      id: `var-${crypto.randomUUID()}`,
      sku: candidate,
      attributes,
      price: basePrice,
      priceOverride: null,
      compareAtPrice: null,
      stockQty: 10,
      active: true,
    };
  });

  res.json({ success: true, variants: newVariants });
}));

// 9. PUT /:id/variants
router.put(['/:id/variants', '/:id/variants/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const parseResult = updateVariantsSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || 'Invalid product variants payload.',
      details: parseResult.error.format(),
    });
  }

  await loadProductsCache();
  const pid = String(req.params.id);
  const product = getCachedProduct(pid);
  if (!product) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  const { variants } = parseResult.data;
  const hasVariants = parseBool(pickFirst(req.body.hasVariants, req.body.has_variants, product.hasVariants), false);

  if (hasVariants && variants.length === 0) {
    return res.status(400).json({ success: false, error: 'At least one variant must be created when variants are enabled.' });
  }

  const updatedProduct = {
    ...product,
    hasVariants,
    has_variants: hasVariants,
    variant_matrix: variants,
    variantMatrix: variants,
    variants,
    updated_at: new Date().toISOString(),
  };

  try {
    const saved = await saveMysqlProduct(updatedProduct);
    setCachedProduct(saved || updatedProduct);
  } catch (dbErr: unknown) {
    console.error('[Products API] Failed to update variants in MySQL:', dbErr);
    return res.status(500).json({ success: false, error: 'Failed to save variants to database.' });
  }

  cartStreamManager.broadcastProductChange(product.id, {
    variants,
    variant_matrix: variants,
    hasVariants,
  });
  res.json({ success: true, message: 'Variants updated successfully.', variants, hasVariants });
}));

// 10. Reviews Endpoints
router.get(['/:id/reviews/summary', '/:id/reviews/summary/'], asyncHandler(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const summary = await getMysqlProductReviewsSummary(id);
    res.json({
      success: true,
      ...summary,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve review summary';
    res.status(500).json({ success: false, error: message });
  }
}));

router.get(['/:id/reviews', '/:id/reviews/'], asyncHandler(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { rating, sort, page, limit } = req.query;

    const result = await getMysqlReviewsByProduct(id, {
      rating: rating ? Number(rating) : undefined,
      sort: typeof sort === 'string' ? sort : undefined,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });

    res.json({
      success: true,
      ...result,
      summary: {
        average: result.averageRating,
        totalCount: result.total,
        distribution: result.ratingDistribution,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve reviews';
    res.status(500).json({ success: false, error: message });
  }
}));

// 11. GET /:id (Single Product Details)
router.get(['/:id', '/:id/'], optionalAuth, asyncHandler(async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=120');
  await loadProductsCache();
  const isAdmin = Boolean(req.user && (req.user.role === 'admin' || req.user.is_staff || req.user.is_superuser));

  let item = getCachedProduct(req.params.id);
  if (!item) {
    try {
      const mysqlProduct = await getMysqlProductById(req.params.id);
      if (mysqlProduct) {
        setCachedProduct(mysqlProduct);
        item = getCachedProduct(req.params.id);
      }
    } catch (lookupErr) {
      console.warn('[Products API] Fallback MySQL lookup warning for ID:', req.params.id, lookupErr);
    }
  }

  if (!item) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  // Non-admins can only see Active products
  if (!isAdmin && (item.status || 'Active').toLowerCase() !== 'active') {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  res.json(isAdmin ? item : toPublicProduct(item));
}));

// 12. PUT /:id (Update Product)
router.put(['/:id', '/:id/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const parseResult = updateProductSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || 'Product validation failed.',
      details: parseResult.error.issues,
    });
  }
  const data = parseResult.data;

  await loadProductsCache();
  const pid = String(req.params.id);
  let existingProduct = getCachedProduct(pid);
  if (!existingProduct) {
    try {
      const mysqlProduct = await getMysqlProductById(pid);
      if (mysqlProduct) {
        setCachedProduct(mysqlProduct);
        existingProduct = getCachedProduct(pid);
      }
    } catch (lookupErr) {
      console.warn('[Products API] Fallback MySQL lookup warning for ID:', pid, lookupErr);
    }
  }

  if (!existingProduct) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  if (data.stock !== undefined && data.stock !== null) {
    const numStock = Number(data.stock);
    if (isNaN(numStock) || numStock < 0) {
      return res.status(400).json({ success: false, error: 'Stock quantity cannot be negative.' });
    }
  }

  const rawImages = data.images || data.gallery_images;
  let parsedImages = existingProduct.images;
  if (rawImages !== undefined) {
    parsedImages = parseJsonArray<string>(rawImages).filter(isValidImageUrl);
  }

  const primaryImg = (data.image_url && isValidImageUrl(data.image_url))
    ? data.image_url.trim()
    : (data.imageUrl && isValidImageUrl(data.imageUrl))
      ? data.imageUrl.trim()
      : (parsedImages[0] || existingProduct.imageUrl || existingProduct.image_url || '');

  const cleanImages = dedupeUrls([primaryImg, ...parsedImages].filter(isValidImageUrl)).slice(0, 50);

  const rawSku = data.sku !== undefined ? (data.sku ? String(data.sku).trim() : null) : existingProduct.sku;
  if (rawSku && rawSku !== existingProduct.sku) {
    const conflict = getCachedProduct(rawSku);
    if (conflict && conflict.id !== existingProduct.id) {
      return res.status(409).json({ success: false, error: `Product with SKU '${rawSku}' already exists.`, code: 'DUPLICATE_ENTRY' });
    }
  }

  const safePrice = data.price !== undefined ? Number(data.price) : Number(existingProduct.price || 0);
  const safeCostPrice = data.costPrice !== undefined
    ? (data.costPrice !== null ? Number(data.costPrice) : null)
    : (data.cost_price !== undefined ? (data.cost_price !== null ? Number(data.cost_price) : null) : (existingProduct.costPrice ?? existingProduct.cost_price ?? null));

  if (safeCostPrice !== null && safePrice < safeCostPrice) {
    return res.status(400).json({
      success: false,
      error: `Selling price (${safePrice}) cannot be lower than cost price (${safeCostPrice}).`,
    });
  }

  const hasVariants = data.hasVariants !== undefined
    ? parseBool(data.hasVariants)
    : (data.has_variants !== undefined ? parseBool(data.has_variants) : existingProduct.hasVariants);

  const updatedProduct: Record<string, any> = {
    ...existingProduct,
    name: data.name !== undefined ? data.name : existingProduct.name,
    sku: rawSku,
    price: safePrice,
    basePrice: data.basePrice !== undefined ? (data.basePrice !== null ? Number(data.basePrice) : null) : existingProduct.basePrice,
    originalPrice: data.originalPrice !== undefined ? data.originalPrice : existingProduct.originalPrice,
    original_price: data.original_price !== undefined ? data.original_price : existingProduct.original_price,
    compareAtPrice: data.compareAtPrice !== undefined ? data.compareAtPrice : existingProduct.compareAtPrice,
    compare_at_price: data.compare_at_price !== undefined ? data.compare_at_price : existingProduct.compare_at_price,
    costPrice: safeCostPrice,
    cost_price: safeCostPrice,
    category: data.category !== undefined ? (data.category || 'Uncategorized') : existingProduct.category,
    subcategoryId: data.subcategoryId !== undefined ? (data.subcategoryId || null) : existingProduct.subcategoryId,
    type: data.type !== undefined ? data.type : existingProduct.type,
    status: data.status !== undefined ? data.status : existingProduct.status,
    stock: data.stock !== undefined ? Number(data.stock) : existingProduct.stock,
    lowStockThreshold: data.lowStockThreshold !== undefined ? data.lowStockThreshold : existingProduct.lowStockThreshold,
    low_stock_threshold: data.low_stock_threshold !== undefined ? data.low_stock_threshold : existingProduct.low_stock_threshold,
    track_stock: data.track_stock !== undefined ? parseBool(data.track_stock) : existingProduct.track_stock,
    is_featured: (data.isFeatured !== undefined || data.is_featured !== undefined)
      ? parseBool(data.isFeatured !== undefined ? data.isFeatured : data.is_featured)
      : existingProduct.is_featured,
    isFeatured: (data.isFeatured !== undefined || data.is_featured !== undefined)
      ? parseBool(data.isFeatured !== undefined ? data.isFeatured : data.is_featured)
      : (existingProduct.isFeatured ?? existingProduct.is_featured ?? false),
    description: data.description !== undefined ? sanitizeRichText(data.description) : existingProduct.description,
    shortDescription: data.shortDescription !== undefined ? (data.shortDescription ? String(data.shortDescription).trim() : null) : existingProduct.shortDescription,
    short_description: data.short_description !== undefined ? (data.short_description ? String(data.short_description).trim() : null) : existingProduct.short_description,
    detailedDescription: data.detailedDescription !== undefined ? (data.detailedDescription ? sanitizeRichText(data.detailedDescription) : null) : existingProduct.detailedDescription,
    detailed_description: data.detailed_description !== undefined ? (data.detailed_description ? sanitizeRichText(data.detailed_description) : null) : existingProduct.detailed_description,
    features: data.features !== undefined ? parseJsonArray<string>(data.features) : existingProduct.features,
    specifications: data.specifications !== undefined ? parseJsonArray<any>(data.specifications) : existingProduct.specifications,
    specs: data.specs !== undefined ? parseJsonArray<any>(data.specs) : existingProduct.specs,
    whatsInTheBox: data.whatsInTheBox !== undefined ? (data.whatsInTheBox ? String(data.whatsInTheBox).trim() : null) : existingProduct.whatsInTheBox,
    imageUrl: primaryImg || cleanImages[0] || '',
    image_url: primaryImg || cleanImages[0] || '',
    images: cleanImages,
    gallery_images: cleanImages,
    tags: data.tags !== undefined ? (Array.isArray(data.tags) ? data.tags : (typeof data.tags === 'string' ? data.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [])) : existingProduct.tags,
    hasVariants,
    has_variants: hasVariants,
    options: data.options !== undefined ? parseJsonArray<any>(data.options) : existingProduct.options,
    variantMatrix: data.variant_matrix !== undefined ? parseJsonArray<any>(data.variant_matrix) : (data.variantMatrix !== undefined ? parseJsonArray<any>(data.variantMatrix) : existingProduct.variantMatrix),
    variant_matrix: data.variant_matrix !== undefined ? parseJsonArray<any>(data.variant_matrix) : (data.variantMatrix !== undefined ? parseJsonArray<any>(data.variantMatrix) : existingProduct.variant_matrix),
    variants: data.variants !== undefined ? parseJsonArray<any>(data.variants) : existingProduct.variants,
    variations: data.variations !== undefined ? parseJsonArray<any>(data.variations) : existingProduct.variations,
    availableSizes: data.availableSizes !== undefined ? parseJsonArray<string>(data.availableSizes) : (data.available_sizes !== undefined ? parseJsonArray<string>(data.available_sizes) : existingProduct.availableSizes),
    available_sizes: data.available_sizes !== undefined ? parseJsonArray<string>(data.available_sizes) : (data.availableSizes !== undefined ? parseJsonArray<string>(data.availableSizes) : existingProduct.available_sizes),
    colorOptions: data.colorOptions !== undefined ? parseJsonArray<string>(data.colorOptions) : (data.color_options !== undefined ? parseJsonArray<string>(data.color_options) : existingProduct.colorOptions),
    color_options: data.color_options !== undefined ? parseJsonArray<string>(data.color_options) : (data.colorOptions !== undefined ? parseJsonArray<string>(data.colorOptions) : existingProduct.color_options),
    colorImages: data.colorImages !== undefined ? parseJsonObject(data.colorImages) : (data.color_images !== undefined ? parseJsonObject(data.color_images) : existingProduct.colorImages),
    color_images: data.color_images !== undefined ? parseJsonObject(data.color_images) : (data.colorImages !== undefined ? parseJsonObject(data.colorImages) : existingProduct.color_images),
    hasSizeGuide: data.hasSizeGuide !== undefined ? parseBool(data.hasSizeGuide) : (data.has_size_guide !== undefined ? parseBool(data.has_size_guide) : existingProduct.hasSizeGuide),
    has_size_guide: data.has_size_guide !== undefined ? parseBool(data.has_size_guide) : (data.hasSizeGuide !== undefined ? parseBool(data.hasSizeGuide) : existingProduct.has_size_guide),
    sizeGuideType: data.sizeGuideType !== undefined ? data.sizeGuideType : existingProduct.sizeGuideType,
    size_guide_type: data.size_guide_type !== undefined ? data.size_guide_type : existingProduct.size_guide_type,
    sizeGuide: data.sizeGuide !== undefined ? data.sizeGuide : existingProduct.sizeGuide,
    size_guide: data.size_guide !== undefined ? data.size_guide : existingProduct.size_guide,
    material: data.material !== undefined ? (data.material ? String(data.material).trim() : '') : existingProduct.material,
    careInstructions: data.careInstructions !== undefined ? data.careInstructions : existingProduct.careInstructions,
    care_instructions: data.care_instructions !== undefined ? data.care_instructions : existingProduct.care_instructions,
    brand: data.brand !== undefined ? (data.brand ? String(data.brand).trim() : null) : existingProduct.brand,
    countryOfOrigin: data.countryOfOrigin !== undefined ? data.countryOfOrigin : (data.country_of_origin !== undefined ? data.country_of_origin : existingProduct.countryOfOrigin),
    country_of_origin: data.country_of_origin !== undefined ? data.country_of_origin : (data.countryOfOrigin !== undefined ? data.countryOfOrigin : existingProduct.country_of_origin),
    unit_measurement: data.unit_measurement !== undefined ? data.unit_measurement : existingProduct.unit_measurement,
    unitMeasurement: data.unitMeasurement !== undefined ? data.unitMeasurement : existingProduct.unitMeasurement,
    unit_value: data.unit_value !== undefined ? data.unit_value : existingProduct.unit_value,
    unitValue: data.unitValue !== undefined ? data.unitValue : existingProduct.unitValue,
    weight: data.weight !== undefined ? (data.weight !== null ? Number(data.weight) : null) : existingProduct.weight,
    length: data.length !== undefined ? (data.length !== null ? Number(data.length) : null) : existingProduct.length,
    updated_at: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  let savedProduct: Product;
  try {
    const saved = await saveMysqlProduct(updatedProduct);
    savedProduct = setCachedProduct(saved || updatedProduct);
  } catch (dbErr: any) {
    if (dbErr?.code === 'ER_DUP_ENTRY' || dbErr?.errno === 1062) {
      return res.status(409).json({ success: false, error: 'A product with this SKU already exists in database.', code: 'DUPLICATE_ENTRY' });
    }
    console.error('[Products API] Failed to update product in MySQL:', dbErr);
    return res.status(500).json({ success: false, error: 'Failed to update product in database.' });
  }

  cartStreamManager.broadcastProductChange(pid, {
    status: savedProduct.status,
    stock: savedProduct.stock,
  });

  res.json({ success: true, message: 'Product updated successfully.', product: savedProduct });
  invalidateSeoCache();
}));

// 13. DELETE /:id (Delete Product)
router.delete(['/:id', '/:id/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  let existing = getCachedProduct(pid);
  if (!existing) {
    try {
      const mysqlProduct = await getMysqlProductById(pid);
      if (mysqlProduct) existing = mysqlProduct;
    } catch {}
  }
  if (!existing) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  try {
    const deleted = await deleteMysqlProduct(existing.id);
    if (!deleted) {
      return res.status(500).json({ success: false, error: 'Failed to delete product from database.' });
    }
  } catch (dbErr: unknown) {
    console.error('[Products API] Failed to delete product in MySQL:', dbErr);
    return res.status(500).json({ success: false, error: 'Failed to delete product from database.' });
  }

  deleteCachedProduct(existing.id);

  cartStreamManager.broadcastProductChange(existing.id, {
    status: 'deleted',
    deleted: true,
    stock: 0,
  });

  res.json({ success: true, message: `Product "${existing.name}" deleted successfully.` });
  invalidateSeoCache();
}));

// ==========================================
// Central Products Error Handling Middleware
// ==========================================
router.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  console.error(`[Products API Error] ${req.method} ${req.originalUrl}:`, err);

  if (err instanceof z.ZodError) {
    return res.status(400).json({
      success: false,
      error: err.issues[0]?.message || 'Validation error',
      details: err.format(),
    });
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' ? 'An unexpected server error occurred.' : message,
  });
});

export default router;
