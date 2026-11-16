/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router, Request, Response } from 'express';
import { z } from 'zod';
import {
  getAllSqliteCategories,
  saveSqliteCategories,
  syncSqliteCategories,
  pullSyncDataSqlite,
  pushSyncDataSqlite,
  getSqliteDb,
  saveSqliteDb,
  getSqliteInventoryAuditLogs,
  addSqliteInventoryAuditLog,
  getSqliteReviewsByProduct,
  deleteSqliteProduct,
  deleteSqliteProductsBulk,
  deleteSqliteCategory,
  deleteSqliteCategoriesBulk,
  updateSqliteCategoriesBulk,
  getMysqlProducts,
  saveMysqlProduct,
  getMysqlReviewsByProduct,
  getMysqlProductReviewsSummary,
  normalizeImageUrl,
  dedupeUrls,
} from '../../src/lib/mysql-db';
import { requireAdmin } from '../middleware/auth';
import { cartStreamManager } from '../services/cartStream';

const router = Router();

// In-Memory cache for low-latency storefront queries, synchronized with MySQL
let productsCache: any[] = [];
let isCacheLoaded = false;

export async function loadProductsCache(force: boolean = false): Promise<any[]> {
  if (isCacheLoaded && !force && productsCache.length > 0) {
    return productsCache;
  }
  try {
    const products = await getMysqlProducts();
    if (products && Array.isArray(products)) {
      productsCache = products;
      isCacheLoaded = true;

      // Auto-repair any accidental leading character cutoff in descriptions or phantom apparel options on food/pepero
      for (const p of productsCache) {
        let modified = false;

        const pCat = String(p.category || '').toLowerCase();
        const pName = String(p.name || '').toLowerCase();
        const isFoodOrBeverage = pCat.includes('food') || pCat.includes('beverage') || pCat.includes('drink') || pCat.includes('snack') || pCat.includes('grocery') || pName.includes('pepero');

        const matrix = Array.isArray(p.variantMatrix || p.variant_matrix) ? (p.variantMatrix || p.variant_matrix) : [];
        const hasRealMatrix = matrix.length > 0 && matrix.some((v: any) => v && v.attributes && Object.keys(v.attributes).length > 0);

        if (isFoodOrBeverage && !hasRealMatrix) {
          if (p.hasVariants || p.has_variants || (Array.isArray(p.options) && p.options.length > 0) || (Array.isArray(p.variations) && p.variations.length > 0) || (Array.isArray(p.availableSizes) && p.availableSizes.length > 0) || (Array.isArray(p.colorOptions) && p.colorOptions.length > 0) || p.hasSizeGuide || p.sizeGuide) {
            p.hasVariants = false;
            p.has_variants = false;
            p.options = [];
            p.variations = [];
            p.variantMatrix = [];
            p.variant_matrix = [];
            p.variants = [];
            p.availableSizes = [];
            p.available_sizes = [];
            p.colorOptions = [];
            p.color_options = [];
            p.colorImages = {};
            p.color_images = {};
            p.hasSizeGuide = false;
            p.has_size_guide = false;
            p.sizeGuide = '';
            p.sizeGuideType = undefined;
            modified = true;
          }
        } else if (p.hasVariants === false || p.has_variants === false || p.hasVariants === 0 || p.has_variants === 0) {
          if (!hasRealMatrix && ((Array.isArray(p.options) && p.options.length > 0) || (Array.isArray(p.variations) && p.variations.length > 0))) {
            p.options = [];
            p.variations = [];
            modified = true;
          }
        }

        if (typeof p.detailedDescription === 'string' && p.detailedDescription.includes('amper your skin')) {
          p.detailedDescription = p.detailedDescription.replace(/\bamper your skin\b/gi, 'Pamper your skin');
          modified = true;
        }
        if (typeof p.description === 'string' && p.description.includes('amper your skin')) {
          p.description = p.description.replace(/\bamper your skin\b/gi, 'Pamper your skin');
          modified = true;
        }

        // Auto-deduplicate product images so single-image items never duplicate on storefront
        if (Array.isArray(p.images) || p.imageUrl || p.image_url) {
          const rawImgs = Array.isArray(p.images)
            ? p.images
            : (typeof p.images === 'string' && p.images.trim().startsWith('[')
                ? (() => { try { return JSON.parse(p.images); } catch { return []; } })()
                : []);
          const primary = p.imageUrl || p.image_url || rawImgs[0] || '';
          const cleaned = dedupeUrls([primary, ...rawImgs]);
          if (!Array.isArray(p.images) || cleaned.length !== p.images.length || cleaned.some((u, i) => u !== p.images[i])) {
            p.images = cleaned;
            p.gallery_images = cleaned;
            if (primary) {
              p.imageUrl = primary;
              p.image_url = primary;
            }
            modified = true;
          }
        }
        if (modified && p.id) {
          saveMysqlProduct(p).catch((err: any) => console.warn('[Products Router] Error auto-updating product:', err));
        }
      }
    }
  } catch (err) {
    console.warn('[Products Router] Error loading products from MySQL:', err);
  }
  return productsCache;
}

export async function persistProductsCache(): Promise<void> {
  try {
    for (const p of productsCache) {
      if (p.id) {
        await saveMysqlProduct(p);
      }
    }
  } catch (err) {
    console.error('[Products Router] Failed to persist products cache:', err);
  }
}

export function normalizeProductVariants(p: any): any {
  if (!p) return p;
  const pCat = String(p.category || '').toLowerCase();
  const pName = String(p.name || '').toLowerCase();
  const isFoodOrBeverage = pCat.includes('food') || pCat.includes('beverage') || pCat.includes('drink') || pCat.includes('snack') || pCat.includes('grocery') || pName.includes('pepero');

  let opts = Array.isArray(p.options)
    ? p.options
    : typeof p.options === 'string' && p.options.trim().startsWith('[')
      ? (() => { try { return JSON.parse(p.options); } catch { return []; } })()
      : [];
  const matrix = Array.isArray(p.variantMatrix || p.variant_matrix)
    ? p.variantMatrix || p.variant_matrix
    : typeof (p.variantMatrix || p.variant_matrix) === 'string' && (p.variantMatrix || p.variant_matrix).trim().startsWith('[')
      ? (() => { try { return JSON.parse(p.variantMatrix || p.variant_matrix); } catch { return []; } })()
      : [];
  const vars = Array.isArray(p.variants)
    ? p.variants
    : typeof p.variants === 'string' && p.variants.trim().startsWith('[')
      ? (() => { try { return JSON.parse(p.variants); } catch { return []; } })()
      : [];
  const variations = Array.isArray(p.variations)
    ? p.variations
    : typeof p.variations === 'string' && p.variations.trim().startsWith('[')
      ? (() => { try { return JSON.parse(p.variations); } catch { return []; } })()
      : [];
  let availSizes = Array.isArray(p.availableSizes || p.available_sizes)
    ? p.availableSizes || p.available_sizes
    : typeof (p.availableSizes || p.available_sizes) === 'string' && (p.availableSizes || p.available_sizes).trim().startsWith('[')
      ? (() => { try { return JSON.parse(p.availableSizes || p.available_sizes); } catch { return []; } })()
      : [];
  let colorOpts = Array.isArray(p.colorOptions || p.color_options)
    ? p.colorOptions || p.color_options
    : typeof (p.colorOptions || p.color_options) === 'string' && (p.colorOptions || p.color_options).trim().startsWith('[')
      ? (() => { try { return JSON.parse(p.colorOptions || p.color_options); } catch { return []; } })()
      : [];
  const colorImgs = (p.colorImages || p.color_images) && typeof (p.colorImages || p.color_images) === 'object'
    ? p.colorImages || p.color_images
    : typeof (p.colorImages || p.color_images) === 'string' && (p.colorImages || p.color_images).trim().startsWith('{')
      ? (() => { try { return JSON.parse(p.colorImages || p.color_images); } catch { return {}; } })()
      : {};

  if (isFoodOrBeverage) {
    availSizes = [];
    colorOpts = [];
  }

  const hasRealMatrix = matrix.length > 0 && matrix.some((v: any) => v && v.attributes && Object.keys(v.attributes).length > 0);

  if (opts.length === 0 && variations.length > 0 && (!isFoodOrBeverage || hasRealMatrix)) {
    opts = variations
      .filter((v: any) => v && v.name && Array.isArray(v.options) && v.options.length > 0)
      .map((v: any, idx: number) => ({
        id: `opt-${idx}`,
        name: v.name,
        position: idx,
        values: v.options.map((val: any, vIdx: number) => ({
          id: `val-${idx}-${vIdx}`,
          name: typeof val === 'string' ? val : String(val.name || val),
          position: vIdx,
        })),
      }));
  }

  const explicitFalse = Boolean(
    p.hasVariants === false ||
    p.has_variants === false ||
    p.hasVariants === 0 ||
    p.has_variants === 0 ||
    p.hasVariants === 'false' ||
    p.has_variants === 'false'
  );

  let hasVar = false;
  if (explicitFalse) {
    hasVar = hasRealMatrix;
  } else if (isFoodOrBeverage) {
    hasVar = hasRealMatrix;
  } else {
    hasVar = Boolean(
      hasRealMatrix ||
      opts.length > 0 ||
      matrix.length > 0 ||
      vars.length > 0 ||
      variations.some((v: any) => v && Array.isArray(v.options) && v.options.length > 0) ||
      p.hasVariants === true ||
      p.has_variants === true ||
      p.hasVariants === 1 ||
      p.has_variants === 1 ||
      p.hasVariants === 'true' ||
      p.has_variants === 'true'
    );
  }

  if (!hasVar) {
    opts = [];
  }

  const rawImages = Array.isArray(p.images)
    ? p.images
    : typeof p.images === 'string' && p.images.trim().startsWith('[')
      ? (() => { try { return JSON.parse(p.images); } catch { return []; } })()
      : typeof p.images === 'string' && p.images.trim()
        ? [p.images.trim()]
        : [];
  const primaryImg = p.imageUrl || p.image_url || rawImages[0] || '';
  const cleanImages = dedupeUrls([primaryImg, ...rawImages]);

  return {
    ...p,
    imageUrl: primaryImg || cleanImages[0] || '',
    image_url: primaryImg || cleanImages[0] || '',
    images: cleanImages,
    gallery_images: cleanImages,
    hasVariants: hasVar,
    has_variants: hasVar,
    hasSizeGuide: (() => {
      if (isFoodOrBeverage) return false;
      const explicitFalse =
        p.hasSizeGuide === false ||
        p.has_size_guide === false ||
        p.hasSizeGuide === 0 ||
        p.has_size_guide === 0 ||
        p.hasSizeGuide === 'false' ||
        p.has_size_guide === 'false' ||
        p.hasSizeGuide === '0' ||
        p.has_size_guide === '0';
      if (explicitFalse) return false;
      return Boolean(
        p.hasSizeGuide === true ||
        p.has_size_guide === true ||
        p.hasSizeGuide === 1 ||
        p.has_size_guide === 1 ||
        p.hasSizeGuide === '1' ||
        p.has_size_guide === '1'
      );
    })(),
    has_size_guide: (() => {
      if (isFoodOrBeverage) return false;
      const explicitFalse =
        p.hasSizeGuide === false ||
        p.has_size_guide === false ||
        p.hasSizeGuide === 0 ||
        p.has_size_guide === 0 ||
        p.hasSizeGuide === 'false' ||
        p.has_size_guide === 'false' ||
        p.hasSizeGuide === '0' ||
        p.has_size_guide === '0';
      if (explicitFalse) return false;
      return Boolean(
        p.hasSizeGuide === true ||
        p.has_size_guide === true ||
        p.hasSizeGuide === 1 ||
        p.has_size_guide === 1 ||
        p.hasSizeGuide === '1' ||
        p.has_size_guide === '1'
      );
    })(),
    sizeGuideType: isFoodOrBeverage ? undefined : (p.sizeGuideType || p.size_guide_type || 'custom_women'),
    size_guide_type: isFoodOrBeverage ? undefined : (p.sizeGuideType || p.size_guide_type || 'custom_women'),
    sizeGuide: isFoodOrBeverage ? '' : (p.sizeGuide || p.size_guide || ''),
    size_guide: isFoodOrBeverage ? '' : (p.sizeGuide || p.size_guide || ''),
    material: p.material || '',
    careInstructions: p.careInstructions || p.care_instructions || '',
    care_instructions: p.careInstructions || p.care_instructions || '',
    options: opts,
    variantMatrix: matrix,
    variant_matrix: matrix,
    variants: vars,
    variations: variations,
    availableSizes: availSizes,
    available_sizes: availSizes,
    colorOptions: colorOpts,
    color_options: colorOpts,
    colorImages: colorImgs,
    color_images: colorImgs,
  };
}

// ==========================================
// Category Endpoints
// ==========================================
router.get(['/categories', '/categories/'], async (_req: Request, res: Response) => {
  try {
    const cats = await getAllSqliteCategories();
    res.json(cats);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch categories.';
    res.status(500).json({ success: false, error: message });
  }
});

router.post(['/categories/bulk_sync', '/categories/bulk_sync/'], requireAdmin, async (req: Request, res: Response) => {
  try {
    const categoriesData = req.body;
    if (!Array.isArray(categoriesData)) {
      return res.status(400).json({ success: false, error: 'Expected an array of categories.' });
    }

    if (categoriesData.length === 0) {
      await syncSqliteCategories([]);
      return res.json({ success: true, message: 'All categories cleared successfully.', categories: [] });
    }

    // Deduplicate incoming categories by name and slug (preserving first occurrence)
    const seenNames = new Set<string>();
    const seenSlugs = new Set<string>();
    const deduplicatedData = categoriesData.filter((item: any) => {
      const nameKey = String(item.name || '').trim().toLowerCase();
      const slugKey = String(item.slug || '').trim().toLowerCase();
      if (!nameKey) return false;
      if (seenNames.has(nameKey) || (slugKey && seenSlugs.has(slugKey))) {
        return false;
      }
      seenNames.add(nameKey);
      if (slugKey) seenSlugs.add(slugKey);
      return true;
    });

    const fresh = await syncSqliteCategories(deduplicatedData);
    res.json({ success: true, message: `Synchronized ${fresh.length} categories successfully.`, categories: fresh });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to sync categories.';
    res.status(500).json({ success: false, error: message });
  }
});

router.post(['/categories/bulk_action', '/categories/bulk_action/'], requireAdmin, async (req: Request, res: Response) => {
  try {
    const { category_ids, ids, category_names, category_slugs, action, status: newStatus, target_parent_id, resolution_mode } = req.body || {};
    const catIds: string[] = (Array.isArray(category_ids) ? category_ids : Array.isArray(ids) ? ids : []).map(id => String(id).trim()).filter(Boolean);
    const catNames: string[] = (Array.isArray(category_names) ? category_names : []).map(n => String(n).trim()).filter(Boolean);
    const catSlugs: string[] = (Array.isArray(category_slugs) ? category_slugs : []).map(s => String(s).trim()).filter(Boolean);

    if (catIds.length === 0 && catNames.length === 0 && catSlugs.length === 0) {
      return res.status(400).json({ success: false, error: 'category_ids or category_names array is required.' });
    }

    let currentCats = await getAllSqliteCategories();
    let affectedCount = 0;

    // Helper to test if a category matches the targets by ID, name, or slug
    const isTarget = (c: any) => {
      const cId = String(c.id).trim();
      const cName = String(c.name || '').trim().toLowerCase();
      const cSlug = String(c.slug || '').trim().toLowerCase();
      return (
        catIds.includes(cId) ||
        catNames.some(n => n.toLowerCase() === cName) ||
        (cSlug && catSlugs.some(s => s.toLowerCase() === cSlug))
      );
    };

    if (action === 'delete') {
      if (resolution_mode === 'cascade') {
        const toDeleteIds = new Set<string>();
        const toDeleteNames = new Set<string>();
        const toDeleteSlugs = new Set<string>();

        // Seed initial targets
        for (const c of currentCats) {
          if (isTarget(c)) {
            toDeleteIds.add(String(c.id));
            if (c.name) toDeleteNames.add(String(c.name).trim().toLowerCase());
            if (c.slug) toDeleteSlugs.add(String(c.slug).trim().toLowerCase());
          }
        }
        for (const id of catIds) toDeleteIds.add(id);
        for (const n of catNames) toDeleteNames.add(n.toLowerCase());
        for (const s of catSlugs) toDeleteSlugs.add(s.toLowerCase());

        // Recursively add all descendant categories
        let addedNew = true;
        while (addedNew) {
          addedNew = false;
          for (const c of currentCats) {
            const pId = c.parentId ? String(c.parentId) : null;
            if (pId && (toDeleteIds.has(pId) || toDeleteNames.has(pId.toLowerCase()) || toDeleteSlugs.has(pId.toLowerCase()))) {
              if (!toDeleteIds.has(String(c.id))) {
                toDeleteIds.add(String(c.id));
                if (c.name) toDeleteNames.add(String(c.name).trim().toLowerCase());
                if (c.slug) toDeleteSlugs.add(String(c.slug).trim().toLowerCase());
                addedNew = true;
              }
            }
          }
        }

        const allIdentifiers = Array.from(new Set([...toDeleteIds, ...toDeleteNames, ...toDeleteSlugs]));
        await deleteSqliteCategoriesBulk(allIdentifiers);
        currentCats = await getAllSqliteCategories();
        affectedCount = toDeleteIds.size;
      } else {
        const targetParentVal = target_parent_id || null;
        const targetIds = currentCats.filter(isTarget).map(c => String(c.id));
        const allTargetIds = Array.from(new Set([...catIds, ...targetIds]));

        // Reparent child subcategories
        for (const c of currentCats) {
          if (c.parentId && allTargetIds.includes(String(c.parentId)) && !allTargetIds.includes(String(c.id))) {
            await saveSqliteCategories([{ ...c, parentId: targetParentVal }]);
          }
        }

        const allIdentifiers = Array.from(new Set([...catIds, ...catNames, ...catSlugs, ...targetIds]));
        await deleteSqliteCategoriesBulk(allIdentifiers);
        currentCats = await getAllSqliteCategories();
        affectedCount = allTargetIds.length;
      }
    } else if (action === 'status_active' || (action === 'update_status' && newStatus === 'Active')) {
      const toUpdate = currentCats.filter(isTarget);
      for (const c of toUpdate) {
        await saveSqliteCategories([{ ...c, status: 'Active', is_active: 1, updatedAt: new Date().toISOString() }]);
      }
      currentCats = await getAllSqliteCategories();
      affectedCount = toUpdate.length;
    } else if (action === 'status_inactive' || (action === 'update_status' && newStatus === 'Inactive')) {
      const toUpdate = currentCats.filter(isTarget);
      for (const c of toUpdate) {
        await saveSqliteCategories([{ ...c, status: 'Inactive', is_active: 0, updatedAt: new Date().toISOString() }]);
      }
      currentCats = await getAllSqliteCategories();
      affectedCount = toUpdate.length;
    } else if (action === 'reparent') {
      const parentVal = target_parent_id || null;
      const toUpdate = currentCats.filter(isTarget);
      for (const c of toUpdate) {
        await saveSqliteCategories([{ ...c, parentId: parentVal, updatedAt: new Date().toISOString() }]);
      }
      currentCats = await getAllSqliteCategories();
      affectedCount = toUpdate.length;
    }

    res.json({
      success: true,
      message: `Category bulk action '${action}' completed successfully for ${affectedCount} categories.`,
      affected_count: affectedCount,
      categories: currentCats,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to execute category bulk action.';
    res.status(500).json({ success: false, error: message });
  }
});

router.post(['/categories', '/categories/'], requireAdmin, async (req: Request, res: Response) => {
  try {
    const cat = req.body || {};
    if (!cat.name || !String(cat.name).trim()) {
      return res.status(400).json({ success: false, error: 'Category name is required.' });
    }

    const trimmedName = String(cat.name).trim();
    const trimmedSlug = (cat.slug ? String(cat.slug) : trimmedName.toLowerCase().replace(/\s+/g, '-')).trim().toLowerCase();

    const current = await getAllSqliteCategories();

    const duplicateByName = current.find(
      (c) => c.name && c.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicateByName) {
      return res.status(400).json({
        success: false,
        error: `A category named "${trimmedName}" already exists. Duplicate categories are not allowed.`,
        existingCategory: duplicateByName,
      });
    }

    const duplicateBySlug = current.find(
      (c) => c.slug && c.slug.trim().toLowerCase() === trimmedSlug.toLowerCase()
    );
    if (duplicateBySlug) {
      return res.status(400).json({
        success: false,
        error: `A category with URL slug "${trimmedSlug}" already exists (category: "${duplicateBySlug.name}"). Duplicate categories are not allowed.`,
        existingCategory: duplicateBySlug,
      });
    }

    cat.name = trimmedName;
    cat.slug = trimmedSlug;
    if (!cat.id) {
      cat.id = `cat-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    }
    const updated = [...current.filter(c => String(c.id) !== String(cat.id)), cat];
    const saved = await saveSqliteCategories(updated);
    const createdCat = (Array.isArray(saved) ? saved.find(c => String(c.id) === String(cat.id)) : null) || cat;
    res.status(201).json({ success: true, message: 'Category created successfully.', category: createdCat });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create category.';
    res.status(500).json({ success: false, error: message });
  }
});

router.put(['/categories/:id', '/categories/:id/'], requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const cat = req.body || {};
    cat.id = id;
    const current = await getAllSqliteCategories();

    if (cat.name && String(cat.name).trim()) {
      const trimmedName = String(cat.name).trim();
      const duplicateByName = current.find(
        (c) => String(c.id) !== String(id) && c.name && c.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicateByName) {
        return res.status(400).json({
          success: false,
          error: `Another category named "${trimmedName}" already exists. Duplicate categories are not allowed.`,
          existingCategory: duplicateByName,
        });
      }
      cat.name = trimmedName;
    }

    if (cat.slug && String(cat.slug).trim()) {
      const trimmedSlug = String(cat.slug).trim().toLowerCase();
      const duplicateBySlug = current.find(
        (c) => String(c.id) !== String(id) && c.slug && c.slug.trim().toLowerCase() === trimmedSlug.toLowerCase()
      );
      if (duplicateBySlug) {
        return res.status(400).json({
          success: false,
          error: `Another category with URL slug "${trimmedSlug}" already exists (category: "${duplicateBySlug.name}").`,
          existingCategory: duplicateBySlug,
        });
      }
      cat.slug = trimmedSlug;
    }

    const updated = current.map(c => String(c.id) === String(id) ? { ...c, ...cat, updatedAt: new Date().toISOString() } : c);
    const saved = await saveSqliteCategories(updated);
    const updatedCat = (Array.isArray(saved) ? saved.find(c => String(c.id) === String(id)) : null) || cat;
    res.json({ success: true, message: 'Category updated successfully.', category: updatedCat });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update category.';
    res.status(500).json({ success: false, error: message });
  }
});

router.delete(['/categories/:id', '/categories/:id/'], requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await deleteSqliteCategory(id);
    const current = await getAllSqliteCategories();
    const updated = current.filter(c => String(c.id) !== String(id) && c.name?.toLowerCase() !== id.toLowerCase() && c.slug?.toLowerCase() !== id.toLowerCase());
    await syncSqliteCategories(updated);
    res.json({ success: true, message: 'Category deleted successfully.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete category.';
    res.status(500).json({ success: false, error: message });
  }
});

// ==========================================
// Bulk Products Actions
// ==========================================
router.post(['/bulk_action', '/bulk_action/'], requireAdmin, async (req: Request, res: Response) => {
  const { product_ids, action, status: newStatus } = req.body || {};
  if (!Array.isArray(product_ids)) {
    return res.status(400).json({ success: false, error: 'product_ids array required.' });
  }

  await loadProductsCache();
  let affectedCount = 0;

  if (action === 'archive') {
    productsCache = productsCache.map(p => {
      if (product_ids.includes(p.id)) {
        affectedCount++;
        return { ...p, status: 'Archived' };
      }
      return p;
    });
  } else if (action === 'delete') {
    const initialLen = productsCache.length;
    const pidsSet = new Set(product_ids.map((id: any) => String(id)));
    productsCache = productsCache.filter(p => !pidsSet.has(String(p.id)));
    affectedCount = initialLen - productsCache.length;

    // Explicitly delete from SQLite table directly too
    try {
      await deleteSqliteProductsBulk(product_ids.map(id => String(id)));
    } catch (dbErr) {
      console.warn('[Products API] Bulk delete SQLite table notice:', dbErr);
    }
  } else if (action === 'update_status' && newStatus) {
    productsCache = productsCache.map(p => {
      if (product_ids.includes(p.id)) {
        affectedCount++;
        return { ...p, status: newStatus };
      }
      return p;
    });
  }

  await persistProductsCache();

  // Broadcast real-time changes to active cart streams
  for (const pid of product_ids) {
    const updatedProd = productsCache.find(p => p.id === pid);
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
});

// ==========================================
// Product Variants Endpoints
// ==========================================
router.get(['/:id/variants', '/:id/variants/'], async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  const product = productsCache.find(p => String(p.id) === pid);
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
});

router.put(['/:id/options', '/:id/options/'], requireAdmin, async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  const idx = productsCache.findIndex(p => String(p.id) === pid);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  const options = req.body.options || [];
  const explicitDisabledOptions = Boolean(
    req.body.hasVariants === false ||
    req.body.has_variants === false ||
    req.body.hasVariants === 0 ||
    req.body.has_variants === 0 ||
    req.body.hasVariants === 'false' ||
    req.body.has_variants === 'false'
  );
  const hasVariants = !explicitDisabledOptions && (
    req.body.hasVariants !== undefined
      ? Boolean(req.body.hasVariants)
      : (req.body.has_variants !== undefined
        ? Boolean(req.body.has_variants)
        : Boolean(productsCache[idx].hasVariants || productsCache[idx].has_variants))
  );

  const optionNames = options.map((opt: any) => (opt.name || '').trim().toLowerCase()).filter(Boolean);
  const uniqueNames = new Set(optionNames);
  if (uniqueNames.size !== optionNames.length) {
    return res.status(400).json({ success: false, error: 'Option names must be unique.' });
  }

  for (const opt of options) {
    const valNames = (opt.values || []).map((v: any) => (typeof v === 'string' ? v : v.name || '').trim().toLowerCase()).filter(Boolean);
    const uniqueVals = new Set(valNames);
    if (uniqueVals.size !== valNames.length) {
      return res.status(400).json({ success: false, error: `Duplicate values found in option "${opt.name}".` });
    }
  }

  productsCache[idx].options = options;
  productsCache[idx].hasVariants = hasVariants;
  productsCache[idx].has_variants = hasVariants;
  productsCache[idx].updated_at = new Date().toISOString();

  await persistProductsCache();
  cartStreamManager.broadcastProductChange(productsCache[idx].id, {
    options,
    hasVariants,
  });
  res.json({ success: true, message: 'Options updated successfully.', options, hasVariants });
});

router.post(['/:id/variants/generate', '/:id/variants/generate/'], requireAdmin, async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  const product = productsCache.find(p => String(p.id) === pid);
  if (!product) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  const options: any[] = req.body.options || product.options || [];
  const validOptions = options.filter(o => o.name && o.values && o.values.length > 0);

  if (validOptions.length === 0) {
    return res.status(400).json({ success: false, error: 'Cannot generate variant matrix without defined options and values.' });
  }

  const optionValueArrays = validOptions.map(opt =>
    opt.values.map((v: any) => ({
      optionKey: opt.name.toLowerCase().trim().replace(/\s+/g, '_'),
      valueName: typeof v === 'string' ? v.trim() : (v.name || '').trim(),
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
  const baseSku = (req.body.baseSku || product.sku || 'SKU').toUpperCase();

  const newVariants = combinations.map(combo => {
    const attributes: Record<string, string> = {};
    combo.forEach(c => {
      attributes[c.optionKey] = c.valueName;
    });

    const existing = existingVariants.find((v: any) => {
      const keysA = Object.keys(v.attributes || {});
      const keysB = Object.keys(attributes);
      if (keysA.length !== keysB.length) return false;
      return keysB.every(k => (v.attributes[k] || '').toLowerCase() === (attributes[k] || '').toLowerCase());
    });

    if (existing) {
      return {
        ...existing,
        attributes,
      };
    }

    const skuSuffix = Object.values(attributes)
      .map(val => val.replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase())
      .join('-');

    return {
      id: `var-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sku: `${baseSku}-${skuSuffix || 'DEF'}`,
      attributes,
      price: basePrice,
      priceOverride: null,
      compareAtPrice: null,
      stockQty: 10,
      active: true,
    };
  });

  res.json({ success: true, variants: newVariants });
});

router.put(['/:id/variants', '/:id/variants/'], requireAdmin, async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  const idx = productsCache.findIndex(p => String(p.id) === pid);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  const variants: any[] = req.body.variants || [];
  const explicitDisabledVariants = Boolean(
    req.body.hasVariants === false ||
    req.body.has_variants === false ||
    req.body.hasVariants === 0 ||
    req.body.has_variants === 0 ||
    req.body.hasVariants === 'false' ||
    req.body.has_variants === 'false'
  );
  const hasVariants = !explicitDisabledVariants && (
    req.body.hasVariants !== undefined
      ? Boolean(req.body.hasVariants)
      : (req.body.has_variants !== undefined
        ? Boolean(req.body.has_variants)
        : Boolean(productsCache[idx].hasVariants || productsCache[idx].has_variants))
  );

  if (hasVariants && variants.length === 0) {
    return res.status(400).json({ success: false, error: 'At least one variant must be created when variants are enabled.' });
  }

  const skus = variants.map(v => (v.sku || '').trim());
  if (skus.some(s => !s)) {
    return res.status(400).json({ success: false, error: 'All variants must have a valid SKU code.' });
  }

  const uniqueSkus = new Set(skus);
  if (uniqueSkus.size !== skus.length) {
    return res.status(400).json({ success: false, error: 'Duplicate SKUs found among variants.' });
  }

  for (const v of variants) {
    if (v.price !== null && v.price !== undefined && Number(v.price) < 0) {
      return res.status(400).json({ success: false, error: `Variant "${v.sku}" has a negative price.` });
    }
    if (v.stockQty !== undefined && Number(v.stockQty) < 0) {
      return res.status(400).json({ success: false, error: `Variant "${v.sku}" has a negative stock quantity.` });
    }
  }

  if (hasVariants && !variants.some(v => v.active !== false)) {
    return res.status(400).json({ success: false, error: 'At least one variant must be active.' });
  }

  productsCache[idx].hasVariants = hasVariants;
  productsCache[idx].has_variants = hasVariants;
  productsCache[idx].variant_matrix = variants;
  productsCache[idx].variantMatrix = variants;
  productsCache[idx].variants = variants;
  productsCache[idx].updated_at = new Date().toISOString();

  await persistProductsCache();
  cartStreamManager.broadcastProductChange(productsCache[idx].id, {
    variants,
    variant_matrix: variants,
    hasVariants,
  });
  res.json({ success: true, message: 'Variants updated successfully.', variants, hasVariants });
});

// ==========================================
// Primary Products CRUD Endpoints
// ==========================================
router.get(['/', ''], async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=120');
  await loadProductsCache();
  let result = productsCache.map(normalizeProductVariants);
  const { status: statusFilter, category, search, type, on_sale, onSale } = req.query;

  if (statusFilter && typeof statusFilter === 'string') {
    result = result.filter(p => p.status?.toLowerCase() === statusFilter.toLowerCase());
  }

  if (category && typeof category === 'string' && category.toLowerCase() !== 'all') {
    try {
      const allCats = await getAllSqliteCategories();
      const matchedCat = allCats.find(c =>
        c.name.toLowerCase() === category.toLowerCase() ||
        c.slug.toLowerCase() === category.toLowerCase() ||
        c.id === category
      );
      if (matchedCat) {
        const subCats = allCats.filter(c => c.parentId === matchedCat.id);
        const validNames = new Set([matchedCat.name.toLowerCase(), ...subCats.map(s => s.name.toLowerCase())]);
        const validSlugs = new Set([matchedCat.slug.toLowerCase(), ...subCats.map(s => s.slug.toLowerCase())]);
        const validIds = new Set([matchedCat.id, ...subCats.map(s => s.id)]);

        result = result.filter(p => {
          const pCat = (p.category || '').toLowerCase();
          const pSub = (p.subcategoryId || '').toLowerCase();
          return validNames.has(pCat) || validSlugs.has(pCat) || validIds.has(p.category) || validIds.has(p.subcategoryId) || validNames.has(pSub);
        });
      } else {
        result = result.filter(p => p.category?.toLowerCase() === category.toLowerCase());
      }
    } catch {
      result = result.filter(p => p.category?.toLowerCase() === category.toLowerCase());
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
    result = result.filter(p =>
      p.name?.toLowerCase().includes(s) ||
      p.sku?.toLowerCase().includes(s) ||
      p.description?.toLowerCase().includes(s) ||
      p.tags?.toLowerCase().includes(s)
    );
  }

  // Ensure categories and catalog always return latest/newest products first by default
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

  // Support pagination parameters (page, limit) for large catalogs (2,000+ items)
  const page = parseInt(req.query.page as string, 10);
  const limit = parseInt(req.query.limit as string, 10);
  if (!isNaN(page) && !isNaN(limit) && page > 0 && limit > 0) {
    const startIndex = (page - 1) * limit;
    const paginatedItems = result.slice(startIndex, startIndex + limit);
    return res.json({
      results: paginatedItems,
      total: result.length,
      page,
      limit,
      totalPages: Math.ceil(result.length / limit),
    });
  }

  res.json(result);
});

// ==========================================
// Public Product Reviews Endpoints
// ==========================================

// Public: Summary of reviews for a product (single aggregate SQL query)
router.get(['/:id/reviews/summary', '/:id/reviews/summary/'], async (req: Request, res: Response) => {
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
});

// Public: Reviews for a product (paginated, sorted, newest first)
router.get(['/:id/reviews', '/:id/reviews/'], async (req: Request, res: Response) => {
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
});

router.get(['/:id', '/:id/'], async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=120');
  await loadProductsCache();
  const pid = String(req.params.id);
  let item = productsCache.find(p => String(p.id) === pid || p.slug === pid || p.sku === pid);
  if (!item) {
    try {
      const dbProduct = await getMysqlProductById(pid);
      if (dbProduct) {
        productsCache.push(dbProduct);
        item = dbProduct;
      }
    } catch {}
  }
  if (!item) {
    return res.status(404).json({ success: false, error: 'Product not found' });
  }
  res.json(normalizeProductVariants(item));
});

router.post(['/', ''], requireAdmin, async (req: Request, res: Response) => {
  await loadProductsCache();
  const rawImages = req.body.images || req.body.gallery_images;
  let parsedImages: string[] = [];
  if (Array.isArray(rawImages)) {
    parsedImages = rawImages.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
  } else if (typeof rawImages === 'string' && rawImages.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(rawImages);
      if (Array.isArray(parsed)) parsedImages = parsed.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
    } catch {
      parsedImages = rawImages.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
  } else if (typeof rawImages === 'string' && rawImages.trim()) {
    parsedImages = [rawImages.trim()];
  }

  const primaryImg = req.body.image_url || req.body.imageUrl || parsedImages[0] || '';
  parsedImages = dedupeUrls([primaryImg, ...parsedImages]);

  const rawOpts = req.body.options || [];
  const rawMatrix = req.body.variant_matrix || req.body.variantMatrix || req.body.variants || [];
  const rawVars = req.body.variants || req.body.variantMatrix || req.body.variant_matrix || [];
  const rawVariations = req.body.variations || [];
  const rawColorImgs = req.body.color_images || req.body.colorImages || {};

  const explicitDisabled = Boolean(
    req.body.has_variants === false ||
    req.body.hasVariants === false ||
    req.body.has_variants === 0 ||
    req.body.hasVariants === 0 ||
    req.body.has_variants === 'false' ||
    req.body.hasVariants === 'false'
  );

  const hasVariantsComputed = !explicitDisabled && Boolean(
    req.body.has_variants === true ||
    req.body.hasVariants === true ||
    req.body.has_variants === 1 ||
    req.body.hasVariants === 1 ||
    req.body.has_variants === 'true' ||
    req.body.hasVariants === 'true' ||
    (Array.isArray(rawOpts) && rawOpts.length > 0) ||
    (Array.isArray(rawMatrix) && rawMatrix.length > 0) ||
    (Array.isArray(rawVars) && rawVars.length > 0) ||
    (Array.isArray(rawVariations) && rawVariations.some((v: any) => v && Array.isArray(v.options) && v.options.length > 0))
  );

  const rawFeatures = req.body.features;
  let parsedFeatures: string[] = [];
  if (Array.isArray(rawFeatures)) {
    parsedFeatures = rawFeatures.map((f: any) => String(f).trim()).filter(Boolean);
  } else if (typeof rawFeatures === 'string' && rawFeatures.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(rawFeatures);
      if (Array.isArray(parsed)) parsedFeatures = parsed.map((f: any) => String(f).trim()).filter(Boolean);
    } catch {
      parsedFeatures = rawFeatures.split('\n').map((s: string) => s.trim()).filter(Boolean);
    }
  } else if (typeof rawFeatures === 'string' && rawFeatures.trim()) {
    parsedFeatures = rawFeatures.split('\n').map((s: string) => s.trim()).filter(Boolean);
  }

  const submittedPrice = Number(req.body.price || req.body.basePrice || 0);
  const submittedCost = req.body.cost_price !== undefined && req.body.cost_price !== null && req.body.cost_price !== ''
    ? Number(req.body.cost_price)
    : req.body.costPrice !== undefined && req.body.costPrice !== null && req.body.costPrice !== ''
      ? Number(req.body.costPrice)
      : null;

  if (submittedCost !== null && submittedCost > 0 && submittedPrice > 0 && submittedPrice < submittedCost) {
    return res.status(400).json({
      success: false,
      error: `Base Selling Price (${submittedPrice}) cannot be lower than Cost Price (${submittedCost}).`,
    });
  }

  const newProduct = {
    ...req.body,
    id: req.body.id || `prod-${Date.now()}`,
    sku: req.body.sku || `SKU-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
    name: req.body.name || 'New Product',
    brand: req.body.brand || '',
    countryOfOrigin: req.body.countryOfOrigin || req.body.country_of_origin || '',
    country_of_origin: req.body.country_of_origin || req.body.countryOfOrigin || '',
    description: req.body.description || '',
    shortDescription: req.body.shortDescription || req.body.short_description || '',
    detailedDescription: req.body.detailedDescription || req.body.detailed_description || req.body.description || '',
    features: parsedFeatures,
    specifications: Array.isArray(req.body.specifications) ? req.body.specifications : (Array.isArray(req.body.specs) ? req.body.specs.map((s: any) => ({ key: s.label, value: s.value })) : []),
    whatsInTheBox: req.body.whatsInTheBox || '',
    price: Number(req.body.price || 0),
    original_price: (req.body.original_price || req.body.originalPrice || req.body.compareAtPrice || req.body.compare_at_price || req.body.previousPrice)
      ? Number(req.body.original_price ?? req.body.originalPrice ?? req.body.compareAtPrice ?? req.body.compare_at_price ?? req.body.previousPrice)
      : null,
    originalPrice: (req.body.original_price || req.body.originalPrice || req.body.compareAtPrice || req.body.compare_at_price || req.body.previousPrice)
      ? Number(req.body.original_price ?? req.body.originalPrice ?? req.body.compareAtPrice ?? req.body.compare_at_price ?? req.body.previousPrice)
      : null,
    compareAtPrice: (req.body.compareAtPrice || req.body.compare_at_price || req.body.original_price || req.body.originalPrice || req.body.previousPrice)
      ? Number(req.body.compareAtPrice ?? req.body.compare_at_price ?? req.body.original_price ?? req.body.originalPrice ?? req.body.previousPrice)
      : null,
    cost_price: req.body.cost_price !== undefined && req.body.cost_price !== null && req.body.cost_price !== ''
      ? Number(req.body.cost_price)
      : req.body.costPrice !== undefined && req.body.costPrice !== null && req.body.costPrice !== ''
        ? Number(req.body.costPrice)
        : null,
    costPrice: req.body.costPrice !== undefined && req.body.costPrice !== null && req.body.costPrice !== ''
      ? Number(req.body.costPrice)
      : req.body.cost_price !== undefined && req.body.cost_price !== null && req.body.cost_price !== ''
        ? Number(req.body.cost_price)
        : null,
    category: req.body.category || 'General',
    type: req.body.type || 'physical',
    status: req.body.status || 'Active',
    image_url: primaryImg,
    imageUrl: primaryImg,
    images: parsedImages,
    gallery_images: parsedImages,
    stock: req.body.stock !== undefined ? Number(req.body.stock) : 10,
    low_stock_threshold: req.body.low_stock_threshold ? Number(req.body.low_stock_threshold) : 5,
    track_stock: req.body.track_stock !== false,
    is_featured: Boolean(req.body.is_featured),
    tags: typeof req.body.tags === 'string' ? req.body.tags : (Array.isArray(req.body.tags) ? req.body.tags.join(', ') : ''),
    has_size_guide: (() => {
      const explicitFalse =
        req.body.has_size_guide === false ||
        req.body.hasSizeGuide === false ||
        req.body.has_size_guide === 0 ||
        req.body.hasSizeGuide === 0 ||
        req.body.has_size_guide === 'false' ||
        req.body.hasSizeGuide === 'false' ||
        req.body.has_size_guide === '0' ||
        req.body.hasSizeGuide === '0';
      if (explicitFalse) return false;
      const v = req.body.has_size_guide !== undefined ? req.body.has_size_guide : req.body.hasSizeGuide;
      return Boolean(v === true || v === 1 || v === '1' || v === 'true');
    })(),
    hasSizeGuide: (() => {
      const explicitFalse =
        req.body.has_size_guide === false ||
        req.body.hasSizeGuide === false ||
        req.body.has_size_guide === 0 ||
        req.body.hasSizeGuide === 0 ||
        req.body.has_size_guide === 'false' ||
        req.body.hasSizeGuide === 'false' ||
        req.body.has_size_guide === '0' ||
        req.body.hasSizeGuide === '0';
      if (explicitFalse) return false;
      const v = req.body.has_size_guide !== undefined ? req.body.has_size_guide : req.body.hasSizeGuide;
      return Boolean(v === true || v === 1 || v === '1' || v === 'true');
    })(),
    size_guide_type: req.body.size_guide_type || req.body.sizeGuideType || 'custom_women',
    sizeGuideType: req.body.size_guide_type || req.body.sizeGuideType || 'custom_women',
    size_guide: req.body.size_guide || req.body.sizeGuide || '',
    sizeGuide: req.body.size_guide || req.body.sizeGuide || '',
    available_sizes: Array.isArray(req.body.available_sizes || req.body.availableSizes) ? (req.body.available_sizes || req.body.availableSizes) : [],
    availableSizes: Array.isArray(req.body.available_sizes || req.body.availableSizes) ? (req.body.available_sizes || req.body.availableSizes) : [],
    color_options: Array.isArray(req.body.color_options || req.body.colorOptions) ? (req.body.color_options || req.body.colorOptions) : [],
    colorOptions: Array.isArray(req.body.color_options || req.body.colorOptions) ? (req.body.color_options || req.body.colorOptions) : [],
    material: req.body.material || '',
    care_instructions: req.body.care_instructions || req.body.careInstructions || '',
    careInstructions: req.body.care_instructions || req.body.careInstructions || '',
    has_variants: hasVariantsComputed,
    hasVariants: hasVariantsComputed,
    options: hasVariantsComputed ? rawOpts : [],
    color_images: hasVariantsComputed ? rawColorImgs : {},
    colorImages: hasVariantsComputed ? rawColorImgs : {},
    variations: hasVariantsComputed ? rawVariations : [],
    variant_matrix: hasVariantsComputed ? rawMatrix : [],
    variantMatrix: hasVariantsComputed ? rawMatrix : [],
    variants: hasVariantsComputed ? rawVars : [],
    unit_measurement: req.body.unit_measurement || req.body.unitMeasurement || '',
    unit_value: req.body.unit_value !== undefined ? req.body.unit_value : req.body.unitValue,
    weight: req.body.weight || '',
    length: req.body.length || '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  let savedProduct = newProduct;
  try {
    const saved = await saveMysqlProduct(newProduct);
    if (saved) savedProduct = saved;
  } catch (dbErr: any) {
    console.error('[Products API] Failed to save product to MySQL database:', dbErr);
    return res.status(500).json({ success: false, error: dbErr?.message || 'Failed to save product to database' });
  }

  const existingIdx = productsCache.findIndex(p => p.id === savedProduct.id);
  if (existingIdx !== -1) {
    productsCache[existingIdx] = savedProduct;
  } else {
    productsCache.unshift(savedProduct);
  }

  // Record initial inventory audit log
  if (savedProduct.stock !== undefined && savedProduct.stock !== null) {
    try {
      await addSqliteInventoryAuditLog({
        productId: savedProduct.id,
        productName: savedProduct.name,
        productSku: savedProduct.sku,
        changeQuantity: Number(savedProduct.stock),
        newStock: Number(savedProduct.stock),
        reason: 'Initial Stock Creation',
        details: `Initial stock of ${savedProduct.stock} units recorded upon product creation.`,
      });
    } catch (auditErr) {
      console.warn('[Products API] Failed to record initial inventory audit log:', auditErr);
    }
  }

  res.status(201).json({ success: true, message: 'Product created successfully.', product: savedProduct });
});

router.put(['/:id', '/:id/'], requireAdmin, async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  let idx = productsCache.findIndex(p => String(p.id) === pid || (p.sku && p.sku === pid) || (p.slug && p.slug === pid));
  if (idx === -1) {
    try {
      const mysqlProduct = await getMysqlProductById(pid);
      if (mysqlProduct) {
        productsCache.push(mysqlProduct);
        idx = productsCache.length - 1;
      }
    } catch (lookupErr) {
      console.warn('[Products API] Fallback MySQL lookup warning for ID:', pid, lookupErr);
    }
  }

  if (idx === -1) {
    const rawImages = req.body.images || req.body.gallery_images;
    let parsedImages: string[] = [];
    if (Array.isArray(rawImages)) {
      parsedImages = rawImages.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
    } else if (typeof rawImages === 'string' && rawImages.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(rawImages);
        if (Array.isArray(parsed)) parsedImages = parsed.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
      } catch {
        parsedImages = rawImages.split(',').map((s: string) => s.trim()).filter(Boolean);
      }
    } else if (typeof rawImages === 'string' && rawImages.trim()) {
      parsedImages = [rawImages.trim()];
    }

    const primaryImg = req.body.image_url || req.body.imageUrl || parsedImages[0] || '';
    parsedImages = dedupeUrls([primaryImg, ...parsedImages]);

    const createdProduct = {
      ...req.body,
      id: pid,
      name: req.body.name || 'Product',
      sku: req.body.sku || `SKU-${pid}`,
      image_url: primaryImg,
      imageUrl: primaryImg,
      images: parsedImages,
      gallery_images: parsedImages,
      updated_at: new Date().toISOString(),
    };

    try {
      const saved = await saveMysqlProduct(createdProduct);
      if (saved) {
        productsCache.unshift(saved);
        return res.json({ success: true, message: 'Product updated successfully.', product: saved });
      }
    } catch (upsertErr) {
      console.error('[Products API] Upsert notice:', upsertErr);
    }
    productsCache.unshift(createdProduct);
    return res.json({ success: true, message: 'Product updated successfully.', product: createdProduct });
  }

  const previousStock = productsCache[idx].stock !== undefined ? Number(productsCache[idx].stock) : 0;
  const rawImages = req.body.images || req.body.gallery_images;
  let parsedImages = productsCache[idx].images;
  if (Array.isArray(rawImages)) {
    parsedImages = rawImages.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
  } else if (typeof rawImages === 'string' && rawImages.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(rawImages);
      if (Array.isArray(parsed)) parsedImages = parsed.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
    } catch {
      parsedImages = rawImages.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
  }

  const primaryImg = req.body.image_url || req.body.imageUrl || (parsedImages && parsedImages[0]) || productsCache[idx].imageUrl;
  if (parsedImages) {
    parsedImages = dedupeUrls([primaryImg, ...parsedImages]);
  }

  const costVal = req.body.cost_price !== undefined && req.body.cost_price !== null && req.body.cost_price !== ''
    ? Number(req.body.cost_price)
    : (req.body.costPrice !== undefined && req.body.costPrice !== null && req.body.costPrice !== ''
      ? Number(req.body.costPrice)
      : (productsCache[idx].costPrice !== undefined && productsCache[idx].costPrice !== null ? productsCache[idx].costPrice : productsCache[idx].cost_price));

  const updatedPrice = req.body.price !== undefined
    ? Number(req.body.price)
    : (req.body.basePrice !== undefined ? Number(req.body.basePrice) : Number(productsCache[idx].price || 0));
  if (costVal !== undefined && costVal !== null && Number(costVal) > 0 && updatedPrice > 0 && updatedPrice < Number(costVal)) {
    return res.status(400).json({
      success: false,
      error: `Base Selling Price (${updatedPrice}) cannot be lower than Cost Price (${costVal}).`,
    });
  }

  const rawOpts = req.body.options !== undefined ? req.body.options : (productsCache[idx].options || []);
  const rawMatrix = req.body.variant_matrix || req.body.variantMatrix || req.body.variants || productsCache[idx].variant_matrix || productsCache[idx].variantMatrix || productsCache[idx].variants || [];
  const rawVars = req.body.variants || req.body.variantMatrix || req.body.variant_matrix || productsCache[idx].variants || productsCache[idx].variantMatrix || productsCache[idx].variant_matrix || [];
  const rawVariations = req.body.variations || productsCache[idx].variations || [];
  const rawColorImgs = req.body.color_images || req.body.colorImages || productsCache[idx].color_images || productsCache[idx].colorImages || {};

  const explicitDisabled = Boolean(
    req.body.has_variants === false ||
    req.body.hasVariants === false ||
    req.body.has_variants === 0 ||
    req.body.hasVariants === 0 ||
    req.body.has_variants === 'false' ||
    req.body.hasVariants === 'false'
  );

  const hasVariantsComputed = !explicitDisabled && Boolean(
    req.body.has_variants === true ||
    req.body.hasVariants === true ||
    req.body.has_variants === 1 ||
    req.body.hasVariants === 1 ||
    req.body.has_variants === 'true' ||
    req.body.hasVariants === 'true' ||
    (Array.isArray(rawOpts) && rawOpts.length > 0) ||
    (Array.isArray(rawMatrix) && rawMatrix.length > 0) ||
    (Array.isArray(rawVars) && rawVars.length > 0) ||
    (Array.isArray(rawVariations) && rawVariations.some((v: any) => v && Array.isArray(v.options) && v.options.length > 0))
  );

  const updatedStock = req.body.stock !== undefined ? Number(req.body.stock) : productsCache[idx].stock;

  let updatedFeatures = productsCache[idx].features || [];
  if (req.body.features !== undefined) {
    const rawF = req.body.features;
    if (Array.isArray(rawF)) {
      updatedFeatures = rawF.map((f: any) => String(f).trim()).filter(Boolean);
    } else if (typeof rawF === 'string' && rawF.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(rawF);
        if (Array.isArray(parsed)) updatedFeatures = parsed.map((f: any) => String(f).trim()).filter(Boolean);
      } catch {
        updatedFeatures = rawF.split('\n').map((s: string) => s.trim()).filter(Boolean);
      }
    } else if (typeof rawF === 'string' && rawF.trim()) {
      updatedFeatures = rawF.split('\n').map((s: string) => s.trim()).filter(Boolean);
    } else {
      updatedFeatures = [];
    }
  }

  productsCache[idx] = {
    ...productsCache[idx],
    ...req.body,
    features: updatedFeatures,
    stock: updatedStock,
    cost_price: costVal !== undefined ? costVal : null,
    costPrice: costVal !== undefined ? costVal : null,
    image_url: primaryImg,
    imageUrl: primaryImg,
    images: parsedImages && parsedImages.length > 0 ? parsedImages : (primaryImg ? [primaryImg] : []),
    gallery_images: parsedImages && parsedImages.length > 0 ? parsedImages : (primaryImg ? [primaryImg] : []),
    has_variants: hasVariantsComputed,
    hasVariants: hasVariantsComputed,
    options: hasVariantsComputed ? rawOpts : [],
    color_images: hasVariantsComputed ? rawColorImgs : {},
    colorImages: hasVariantsComputed ? rawColorImgs : {},
    variations: hasVariantsComputed ? rawVariations : [],
    variant_matrix: hasVariantsComputed ? rawMatrix : [],
    variantMatrix: hasVariantsComputed ? rawMatrix : [],
    variants: hasVariantsComputed ? rawVars : [],
    has_size_guide: (() => {
      const explicitFalse =
        req.body.has_size_guide === false ||
        req.body.hasSizeGuide === false ||
        req.body.has_size_guide === 0 ||
        req.body.hasSizeGuide === 0 ||
        req.body.has_size_guide === 'false' ||
        req.body.hasSizeGuide === 'false' ||
        req.body.has_size_guide === '0' ||
        req.body.hasSizeGuide === '0';
      if (explicitFalse) return false;
      if (req.body.has_size_guide !== undefined) {
        return Boolean(req.body.has_size_guide === true || req.body.has_size_guide === 1 || req.body.has_size_guide === '1' || req.body.has_size_guide === 'true');
      }
      if (req.body.hasSizeGuide !== undefined) {
        return Boolean(req.body.hasSizeGuide === true || req.body.hasSizeGuide === 1 || req.body.hasSizeGuide === '1' || req.body.hasSizeGuide === 'true');
      }
      return Boolean(productsCache[idx].has_size_guide || productsCache[idx].hasSizeGuide);
    })(),
    hasSizeGuide: (() => {
      const explicitFalse =
        req.body.has_size_guide === false ||
        req.body.hasSizeGuide === false ||
        req.body.has_size_guide === 0 ||
        req.body.hasSizeGuide === 0 ||
        req.body.has_size_guide === 'false' ||
        req.body.hasSizeGuide === 'false' ||
        req.body.has_size_guide === '0' ||
        req.body.hasSizeGuide === '0';
      if (explicitFalse) return false;
      if (req.body.has_size_guide !== undefined) {
        return Boolean(req.body.has_size_guide === true || req.body.has_size_guide === 1 || req.body.has_size_guide === '1' || req.body.has_size_guide === 'true');
      }
      if (req.body.hasSizeGuide !== undefined) {
        return Boolean(req.body.hasSizeGuide === true || req.body.hasSizeGuide === 1 || req.body.hasSizeGuide === '1' || req.body.hasSizeGuide === 'true');
      }
      return Boolean(productsCache[idx].has_size_guide || productsCache[idx].hasSizeGuide);
    })(),
    size_guide_type: req.body.size_guide_type || req.body.sizeGuideType || productsCache[idx].size_guide_type || productsCache[idx].sizeGuideType || 'custom_women',
    sizeGuideType: req.body.size_guide_type || req.body.sizeGuideType || productsCache[idx].size_guide_type || productsCache[idx].sizeGuideType || 'custom_women',
    size_guide: req.body.size_guide !== undefined ? req.body.size_guide : req.body.sizeGuide !== undefined ? req.body.sizeGuide : productsCache[idx].size_guide,
    sizeGuide: req.body.size_guide !== undefined ? req.body.size_guide : req.body.sizeGuide !== undefined ? req.body.sizeGuide : productsCache[idx].sizeGuide,
    available_sizes: Array.isArray(req.body.available_sizes || req.body.availableSizes) ? (req.body.available_sizes || req.body.availableSizes) : productsCache[idx].available_sizes,
    availableSizes: Array.isArray(req.body.available_sizes || req.body.availableSizes) ? (req.body.available_sizes || req.body.availableSizes) : productsCache[idx].availableSizes,
    color_options: Array.isArray(req.body.color_options || req.body.colorOptions) ? (req.body.color_options || req.body.colorOptions) : productsCache[idx].color_options,
    colorOptions: Array.isArray(req.body.color_options || req.body.colorOptions) ? (req.body.color_options || req.body.colorOptions) : productsCache[idx].colorOptions,
    material: req.body.material !== undefined ? req.body.material : productsCache[idx].material,
    care_instructions: req.body.care_instructions !== undefined ? req.body.care_instructions : req.body.careInstructions !== undefined ? req.body.careInstructions : productsCache[idx].care_instructions,
    careInstructions: req.body.care_instructions !== undefined ? req.body.care_instructions : req.body.careInstructions !== undefined ? req.body.careInstructions : productsCache[idx].careInstructions,
    unit_measurement: req.body.unit_measurement || req.body.unitMeasurement || productsCache[idx].unit_measurement || '',
    unit_value: req.body.unit_value !== undefined ? req.body.unit_value : (req.body.unitValue !== undefined ? req.body.unitValue : productsCache[idx].unit_value),
    updated_at: new Date().toISOString(),
  };

  try {
    const saved = await saveMysqlProduct(productsCache[idx]);
    if (saved) productsCache[idx] = saved;
  } catch (dbErr) {
    console.error('[Products API] Failed to update product in MySQL:', dbErr);
  }

  // Broadcast real-time changes to active cart streams
  cartStreamManager.broadcastProductChange(productsCache[idx].id, {
    price: productsCache[idx].price,
    original_price: productsCache[idx].original_price,
    stock: productsCache[idx].stock,
    status: productsCache[idx].status,
    name: productsCache[idx].name,
    images: productsCache[idx].images,
    image_url: productsCache[idx].image_url,
    imageUrl: productsCache[idx].imageUrl,
    variants: productsCache[idx].variants,
  });

  // Record inventory change if stock was adjusted
  if (req.body.stock !== undefined && Number(req.body.stock) !== previousStock) {
    const diff = Number(req.body.stock) - previousStock;
    try {
      await addSqliteInventoryAuditLog({
        productId: productsCache[idx].id,
        productName: productsCache[idx].name,
        productSku: productsCache[idx].sku,
        changeQuantity: diff,
        newStock: Number(req.body.stock),
        reason: req.body.stockAdjustmentReason || 'Admin Manual Adjustment',
        details: `Stock changed from ${previousStock} to ${req.body.stock} (${diff > 0 ? `+${diff}` : diff}).`,
      });
    } catch (auditErr) {
      console.warn('[Products API] Failed to record stock change audit log:', auditErr);
    }
  }

  res.json({ success: true, message: 'Product updated successfully.', product: productsCache[idx] });
});

router.delete(['/:id', '/:id/'], requireAdmin, async (req: Request, res: Response) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  let idx = productsCache.findIndex(p => String(p.id) === pid);
  if (idx === -1) {
    try {
      const deletedFromDb = await deleteSqliteProduct(pid);
      if (deletedFromDb) {
        await loadProductsCache(true);
        cartStreamManager.broadcastProductChange(pid, {
          status: 'deleted',
          deleted: true,
          stock: 0,
        });
        return res.json({ success: true, message: 'Product deleted successfully.' });
      }
    } catch { }
    return res.status(404).json({ success: false, error: 'Product not found' });
  }

  const deleted = productsCache.splice(idx, 1)[0];
  try {
    await deleteSqliteProduct(pid);
  } catch (dbErr) {
    console.warn('[Products API] Delete SQLite notice:', dbErr);
  }
  await persistProductsCache();

  // Broadcast deletion to all carts
  cartStreamManager.broadcastProductChange(deleted.id, {
    status: 'deleted',
    deleted: true,
    stock: 0,
  });

  res.json({ success: true, message: `Product "${deleted.name}" deleted successfully.` });
});

// ==========================================
// Inventory Audit Logs & Stock Adjustment Endpoints
// ==========================================
router.get('/inventory/logs', requireAdmin, async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 100;
    const logs = await getSqliteInventoryAuditLogs(limit);
    res.json({ success: true, logs });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch inventory audit logs';
    res.status(500).json({ success: false, error: message });
  }
});

router.post('/inventory/adjust', requireAdmin, async (req: Request, res: Response) => {
  try {
    const { productId, changeQuantity, newStock, reason = 'Manual Stock Adjustment', details = '' } = req.body || {};
    if (!productId) {
      return res.status(400).json({ success: false, error: 'productId is required' });
    }

    await loadProductsCache();
    const idx = productsCache.findIndex(p => p.id === productId);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }

    const currentStock = Number(productsCache[idx].stock || 0);
    let targetStock = currentStock;
    let effectiveChange = 0;

    if (newStock !== undefined && newStock !== null) {
      targetStock = Number(newStock);
      effectiveChange = targetStock - currentStock;
    } else if (changeQuantity !== undefined && changeQuantity !== null) {
      effectiveChange = Number(changeQuantity);
      targetStock = currentStock + effectiveChange;
    } else {
      return res.status(400).json({ success: false, error: 'Either changeQuantity or newStock must be provided.' });
    }

    productsCache[idx].stock = targetStock;
    productsCache[idx].updated_at = new Date().toISOString();
    await persistProductsCache();

    // Broadcast stock change to active carts
    cartStreamManager.broadcastProductChange(productId, {
      stock: targetStock,
    });

    const auditEntry = await addSqliteInventoryAuditLog({
      productId,
      productName: productsCache[idx].name,
      productSku: productsCache[idx].sku,
      changeQuantity: effectiveChange,
      newStock: targetStock,
      reason,
      details: details || `Stock adjusted by ${effectiveChange > 0 ? `+${effectiveChange}` : effectiveChange} to ${targetStock}.`,
    });

    res.json({
      success: true,
      message: 'Inventory stock adjusted successfully.',
      currentStock: targetStock,
      audit: auditEntry,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to adjust inventory stock';
    res.status(500).json({ success: false, error: message });
  }
});


export default router;
