/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Categories Management Router
 */

import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import {
  getMysqlCategories,
  saveMysqlCategories,
  syncMysqlCategories,
  deleteMysqlCategory,
  deleteMysqlCategoriesBulk,
  saveMysqlProduct,
} from '../../src/lib/mysql-db';
import { requireAdmin } from '../middleware/auth';
import { cartStreamManager } from '../services/cartStream';
import {
  sanitizeCategorySlug,
  hasParentCycle,
  detectTreeCycle,
} from '../utils/product-utils';
import {
  getAllCachedProducts,
  setCachedProduct,
  loadProductsCache,
} from '../services/productCache';

const router = Router();

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

// Helper to check product category assignment
const isProductAssignedToCategory = (p: any, cId: string, cName: string, cSlug: string) => {
  const pCat = String(p.category || '').trim().toLowerCase();
  const pSub = String(p.subcategoryId || p.subcategory_id || '').trim().toLowerCase();
  const nameLow = cName.toLowerCase();
  const slugLow = cSlug.toLowerCase();
  const idLow = cId.toLowerCase();
  return (
    (cName && pCat === nameLow) ||
    (cSlug && pCat === slugLow) ||
    (cId && pCat === idLow) ||
    (cName && pSub === nameLow) ||
    (cSlug && pSub === slugLow) ||
    (cId && pSub === idLow)
  );
};

// 1. GET all categories
router.get(['/', '', '/categories', '/categories/'], asyncHandler(async (_req: Request, res: Response) => {
  try {
    const cats = await getMysqlCategories();
    res.json(cats);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch categories.';
    res.status(500).json({ success: false, error: message });
  }
}));

// 2. POST Bulk Sync
router.post(['/bulk_sync', '/bulk_sync/', '/categories/bulk_sync', '/categories/bulk_sync/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  try {
    const categoriesData = req.body;
    if (!Array.isArray(categoriesData)) {
      return res.status(400).json({ success: false, error: 'Expected an array of categories.' });
    }

    if (categoriesData.length === 0) {
      if (req.query.confirm !== 'true') {
        return res.status(400).json({
          success: false,
          error: 'Bulk sync with an empty array will delete all categories. Pass ?confirm=true to confirm clearing all categories.',
        });
      }
      await syncMysqlCategories([]);
      return res.json({ success: true, message: 'All categories cleared successfully.', categories: [] });
    }

    if (detectTreeCycle(categoriesData)) {
      return res.status(400).json({
        success: false,
        error: 'Cannot synchronize categories: circular hierarchy loop detected in category tree.',
      });
    }

    // Sanitize slugs and deduplicate incoming categories by name and slug (preserving first occurrence)
    const seenNames = new Set<string>();
    const seenSlugs = new Set<string>();
    const deduplicatedData = categoriesData
      .map((item: any) => ({
        ...item,
        name: String(item.name || '').trim(),
        slug: sanitizeCategorySlug(item.slug, item.name),
      }))
      .filter((item: any) => {
        const nameKey = item.name.toLowerCase();
        const slugKey = item.slug.toLowerCase();
        if (!nameKey) return false;
        if (seenNames.has(nameKey) || (slugKey && seenSlugs.has(slugKey))) {
          return false;
        }
        seenNames.add(nameKey);
        if (slugKey) seenSlugs.add(slugKey);
        return true;
      });

    const fresh = await syncMysqlCategories(deduplicatedData);
    res.json({ success: true, message: `Synchronized ${fresh.length} categories successfully.`, categories: fresh });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to sync categories.';
    res.status(500).json({ success: false, error: message });
  }
}));

// 3. POST Bulk Action
router.post(['/bulk_action', '/bulk_action/', '/categories/bulk_action', '/categories/bulk_action/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  try {
    const { category_ids, ids, category_names, category_slugs, action, status: newStatus, target_parent_id, resolution_mode } = req.body || {};
    const catIds: string[] = (Array.isArray(category_ids) ? category_ids : Array.isArray(ids) ? ids : []).map(id => String(id).trim()).filter(Boolean);
    const catNames: string[] = (Array.isArray(category_names) ? category_names : []).map(n => String(n).trim()).filter(Boolean);
    const catSlugs: string[] = (Array.isArray(category_slugs) ? category_slugs : []).map(s => String(s).trim()).filter(Boolean);

    if (catIds.length === 0 && catNames.length === 0 && catSlugs.length === 0) {
      return res.status(400).json({ success: false, error: 'category_ids or category_names array is required.' });
    }

    let currentCats = await getMysqlCategories();
    let affectedCount = 0;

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

    const targetCats = currentCats.filter(isTarget);
    if (targetCats.length === 0) {
      return res.status(404).json({ success: false, error: 'No matching categories found for target criteria.' });
    }
    const targetIds = Array.from(new Set(targetCats.map(c => String(c.id))));

    await loadProductsCache();
    const allProducts = getAllCachedProducts();
    const isProductInCategories = (p: any, categoryList: any[]) => {
      const pCat = String(p.category || '').trim().toLowerCase();
      const pSub = String(p.subcategoryId || p.subcategory_id || '').trim().toLowerCase();
      const pCatId = String(p.category || '').trim();
      const pSubId = String(p.subcategoryId || p.subcategory_id || '').trim();

      return categoryList.some(c => {
        const cId = String(c.id).trim();
        const cName = String(c.name || '').trim().toLowerCase();
        const cSlug = String(c.slug || '').trim().toLowerCase();
        return (
          pCat === cName || pCat === cSlug || pCatId === cId ||
          pSub === cName || pSub === cSlug || pSubId === cId
        );
      });
    };

    if (action === 'delete') {
      const resolutionMode = resolution_mode || (req.query.cascade === 'true' ? 'cascade' : undefined);

      if (resolutionMode === 'cascade') {
        const toDeleteIds = new Set<string>(targetIds);

        // Recursively add all descendant categories
        let addedNew = true;
        while (addedNew) {
          addedNew = false;
          for (const c of currentCats) {
            const pId = c.parentId ? String(c.parentId).trim() : null;
            if (pId && toDeleteIds.has(pId) && !toDeleteIds.has(String(c.id).trim())) {
              toDeleteIds.add(String(c.id).trim());
              addedNew = true;
            }
          }
        }

        const allDeleteIds = Array.from(toDeleteIds);
        const categoriesToDelete = currentCats.filter(c => toDeleteIds.has(String(c.id).trim()));

        // Unassign products in any deleted categories to avoid orphaned products
        const affectedProducts = allProducts.filter(p => isProductInCategories(p, categoriesToDelete));
        for (const prod of affectedProducts) {
          const updated = {
            ...prod,
            category: 'Uncategorized',
            subcategoryId: null,
            subcategory_id: null,
            updated_at: new Date().toISOString(),
          };
          await saveMysqlProduct(updated);
          setCachedProduct(updated);
          cartStreamManager.broadcastProductChange(prod.id, { category: 'Uncategorized', subcategoryId: null });
        }

        await deleteMysqlCategoriesBulk(allDeleteIds);
        currentCats = await getMysqlCategories();
        affectedCount = allDeleteIds.length;
      } else if (resolutionMode === 'reassign' || resolutionMode === 'reparent') {
        const targetParentVal = target_parent_id ? String(target_parent_id).trim() : null;
        let destCat: any = null;
        if (targetParentVal) {
          destCat = currentCats.find(c =>
            String(c.id) === targetParentVal ||
            c.name?.toLowerCase() === targetParentVal.toLowerCase() ||
            c.slug?.toLowerCase() === targetParentVal.toLowerCase()
          );
        }

        // Reparent child subcategories of targets to targetParentVal
        for (const c of currentCats) {
          if (c.parentId && targetIds.includes(String(c.parentId)) && !targetIds.includes(String(c.id))) {
            await saveMysqlCategories([{ ...c, parentId: destCat ? destCat.id : null, updatedAt: new Date().toISOString() }]);
          }
        }

        // Reassign affected products
        const affectedProducts = allProducts.filter(p => isProductInCategories(p, targetCats));
        const newCategoryName = destCat ? destCat.name : 'Uncategorized';
        for (const prod of affectedProducts) {
          const updated = {
            ...prod,
            category: newCategoryName,
            subcategoryId: null,
            subcategory_id: null,
            updated_at: new Date().toISOString(),
          };
          await saveMysqlProduct(updated);
          setCachedProduct(updated);
          cartStreamManager.broadcastProductChange(prod.id, { category: newCategoryName, subcategoryId: null });
        }

        await deleteMysqlCategoriesBulk(targetIds);
        currentCats = await getMysqlCategories();
        affectedCount = targetIds.length;
      } else {
        // Without explicit resolution mode, verify no products or child subcategories are assigned
        const childCats = currentCats.filter(c => c.parentId && targetIds.includes(String(c.parentId)) && !targetIds.includes(String(c.id)));
        const affectedProducts = allProducts.filter(p => isProductInCategories(p, targetCats));

        if (affectedProducts.length > 0 || childCats.length > 0) {
          return res.status(400).json({
            success: false,
            error: `Cannot delete ${targetIds.length} categories: ${affectedProducts.length} product(s) and ${childCats.length} child subcategory(ies) are currently assigned. Specify resolution_mode as 'cascade' or 'reassign'.`,
            productCount: affectedProducts.length,
            childCategoryCount: childCats.length,
          });
        }

        await deleteMysqlCategoriesBulk(targetIds);
        currentCats = await getMysqlCategories();
        affectedCount = targetIds.length;
      }
    } else if (action === 'status_active' || (action === 'update_status' && newStatus === 'Active')) {
      const toUpdate = targetCats;
      for (const c of toUpdate) {
        await saveMysqlCategories([{ ...c, status: 'Active', is_active: 1, updatedAt: new Date().toISOString() }]);
      }
      currentCats = await getMysqlCategories();
      affectedCount = toUpdate.length;
    } else if (action === 'status_inactive' || (action === 'update_status' && newStatus === 'Inactive')) {
      const toUpdate = targetCats;
      for (const c of toUpdate) {
        await saveMysqlCategories([{ ...c, status: 'Inactive', is_active: 0, updatedAt: new Date().toISOString() }]);
      }
      currentCats = await getMysqlCategories();
      affectedCount = toUpdate.length;
    } else if (action === 'reparent') {
      const parentVal = target_parent_id ? String(target_parent_id).trim() : null;
      for (const c of targetCats) {
        if (hasParentCycle(String(c.id), parentVal, currentCats)) {
          return res.status(400).json({
            success: false,
            error: `Cannot set parent category for "${c.name}": would create a circular dependency loop (cycle detected).`,
          });
        }
      }
      for (const c of targetCats) {
        await saveMysqlCategories([{ ...c, parentId: parentVal, updatedAt: new Date().toISOString() }]);
      }
      currentCats = await getMysqlCategories();
      affectedCount = targetCats.length;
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
}));

// 4. POST Create Category
router.post(['/', '', '/categories', '/categories/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  try {
    const cat = req.body || {};
    if (!cat.name || !String(cat.name).trim()) {
      return res.status(400).json({ success: false, error: 'Category name is required.' });
    }

    const trimmedName = String(cat.name).trim();
    const cleanSlug = sanitizeCategorySlug(cat.slug, trimmedName);

    const current = await getMysqlCategories();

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
      (c) => c.slug && c.slug.trim().toLowerCase() === cleanSlug.toLowerCase()
    );
    if (duplicateBySlug) {
      return res.status(400).json({
        success: false,
        error: `A category with URL slug "${cleanSlug}" already exists (category: "${duplicateBySlug.name}"). Duplicate categories are not allowed.`,
        existingCategory: duplicateBySlug,
      });
    }

    if (cat.parentId && hasParentCycle(cat.id || '', cat.parentId, current)) {
      return res.status(400).json({
        success: false,
        error: 'Cannot set parent category: would create a circular dependency loop (cycle detected).',
      });
    }

    cat.name = trimmedName;
    cat.slug = cleanSlug;
    if (!cat.id) {
      cat.id = `cat-${crypto.randomUUID()}`;
    }
    const updated = [...current.filter(c => String(c.id) !== String(cat.id)), cat];
    const saved = await saveMysqlCategories(updated);
    const createdCat = (Array.isArray(saved) ? saved.find(c => String(c.id) === String(cat.id)) : null) || cat;
    res.status(201).json({ success: true, message: 'Category created successfully.', category: createdCat });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create category.';
    res.status(500).json({ success: false, error: message });
  }
}));

// 5. PUT Update Category
router.put(['/:id', '/:id/', '/categories/:id', '/categories/:id/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const cat = req.body || {};
    cat.id = id;
    const current = await getMysqlCategories();
    const existing = current.find(c => String(c.id) === String(id));
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Category not found.' });
    }

    let trimmedName = existing.name;
    if (cat.name && String(cat.name).trim()) {
      trimmedName = String(cat.name).trim();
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

    if (cat.slug !== undefined || cat.name !== undefined) {
      const cleanSlug = sanitizeCategorySlug(cat.slug !== undefined ? cat.slug : existing.slug, trimmedName);
      const duplicateBySlug = current.find(
        (c) => String(c.id) !== String(id) && c.slug && c.slug.trim().toLowerCase() === cleanSlug.toLowerCase()
      );
      if (duplicateBySlug) {
        return res.status(400).json({
          success: false,
          error: `Another category with URL slug "${cleanSlug}" already exists (category: "${duplicateBySlug.name}").`,
          existingCategory: duplicateBySlug,
        });
      }
      cat.slug = cleanSlug;
    }

    if (cat.parentId !== undefined && cat.parentId !== null && cat.parentId !== '') {
      if (hasParentCycle(id, cat.parentId, current)) {
        return res.status(400).json({
          success: false,
          error: 'Cannot set parent category: would create a circular dependency loop (cycle detected).',
        });
      }
    }

    const updated = current.map(c => String(c.id) === String(id) ? { ...c, ...cat, updatedAt: new Date().toISOString() } : c);
    const saved = await saveMysqlCategories(updated);
    const updatedCat = (Array.isArray(saved) ? saved.find(c => String(c.id) === String(id)) : null) || cat;
    res.json({ success: true, message: 'Category updated successfully.', category: updatedCat });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update category.';
    res.status(500).json({ success: false, error: message });
  }
}));

// 6. DELETE Category
router.delete(['/:id', '/:id/', '/categories/:id', '/categories/:id/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const currentCats = await getMysqlCategories();
    const targetCat = currentCats.find(c =>
      String(c.id) === String(id) ||
      c.name?.toLowerCase() === id.toLowerCase() ||
      c.slug?.toLowerCase() === id.toLowerCase()
    );

    if (!targetCat) {
      return res.status(404).json({ success: false, error: 'Category not found.' });
    }

    const targetId = String(targetCat.id);
    const targetName = String(targetCat.name || '').trim();
    const targetSlug = String(targetCat.slug || '').trim();

    // Find child subcategories
    const childCategories = currentCats.filter(c => c.parentId && String(c.parentId) === targetId);

    // Find assigned products from cache
    await loadProductsCache();
    const allProducts = getAllCachedProducts();
    const assignedProducts = allProducts.filter(p => isProductAssignedToCategory(p, targetId, targetName, targetSlug));

    const cascadeMode = req.query.cascade === 'true' || req.body?.resolution_mode === 'cascade';
    const reassignTarget = (req.query.reassign_to as string) || req.body?.target_parent_id || req.body?.reassign_to;

    if (assignedProducts.length > 0 || childCategories.length > 0) {
      if (!cascadeMode && !reassignTarget) {
        return res.status(400).json({
          success: false,
          error: `Cannot delete category "${targetName}": ${assignedProducts.length} product(s) and ${childCategories.length} subcategory(ies) are currently assigned to it. Pass ?cascade=true or ?reassign_to=<categoryId> to resolve dependencies.`,
          productCount: assignedProducts.length,
          subcategoryCount: childCategories.length,
        });
      }

      if (cascadeMode) {
        // Find all descendant categories recursively
        const descendantIds = new Set<string>();
        const queue: string[] = [targetId];
        while (queue.length > 0) {
          const curr = queue.shift()!;
          for (const c of currentCats) {
            if (c.parentId && String(c.parentId).trim() === curr) {
              const childId = String(c.id).trim();
              if (!descendantIds.has(childId)) {
                descendantIds.add(childId);
                queue.push(childId);
              }
            }
          }
        }

        const allTargetCatIds = [targetId, ...Array.from(descendantIds)];
        const allTargetCats = currentCats.filter(c => allTargetCatIds.includes(String(c.id)));

        // Unassign affected products (set category: 'Uncategorized', subcategoryId: null)
        const affectedProducts = allProducts.filter(p =>
          allTargetCats.some(tc => isProductAssignedToCategory(p, String(tc.id), String(tc.name || ''), String(tc.slug || '')))
        );

        for (const prod of affectedProducts) {
          const updated = {
            ...prod,
            category: 'Uncategorized',
            subcategoryId: null,
            subcategory_id: null,
            updated_at: new Date().toISOString(),
          };
          await saveMysqlProduct(updated);
          setCachedProduct(updated);
          cartStreamManager.broadcastProductChange(prod.id, { category: 'Uncategorized', subcategoryId: null });
        }

        await deleteMysqlCategoriesBulk(allTargetCatIds);
        return res.json({
          success: true,
          message: `Cascade deleted category "${targetName}" and ${descendantIds.size} subcategory(ies). Unassigned ${affectedProducts.length} product(s).`,
          deletedCategoryCount: allTargetCatIds.length,
          unassignedProductCount: affectedProducts.length,
        });
      }

      if (reassignTarget) {
        const destCat = currentCats.find(c =>
          String(c.id) === String(reassignTarget) ||
          c.name?.toLowerCase() === String(reassignTarget).toLowerCase() ||
          c.slug?.toLowerCase() === String(reassignTarget).toLowerCase()
        );
        if (!destCat) {
          return res.status(400).json({ success: false, error: `Reassignment destination category "${reassignTarget}" not found.` });
        }
        if (String(destCat.id) === targetId) {
          return res.status(400).json({ success: false, error: 'Cannot reassign items to the category being deleted.' });
        }

        // Reparent child categories to destination
        for (const child of childCategories) {
          await saveMysqlCategories([{ ...child, parentId: destCat.id, updatedAt: new Date().toISOString() }]);
        }

        // Reassign affected products
        for (const prod of assignedProducts) {
          const isPrimaryMatch = isProductAssignedToCategory(prod, targetId, targetName, targetSlug);
          if (isPrimaryMatch) {
            const updated = {
              ...prod,
              category: destCat.name,
              subcategoryId: null,
              subcategory_id: null,
              updated_at: new Date().toISOString(),
            };
            await saveMysqlProduct(updated);
            setCachedProduct(updated);
            cartStreamManager.broadcastProductChange(prod.id, { category: destCat.name, subcategoryId: null });
          }
        }

        await deleteMysqlCategory(targetId);
        return res.json({
          success: true,
          message: `Deleted category "${targetName}". Reassigned ${childCategories.length} subcategory(ies) and ${assignedProducts.length} product(s) to "${destCat.name}".`,
          reassignedProductCount: assignedProducts.length,
          reassignedSubcategoryCount: childCategories.length,
        });
      }
    }

    // No products or child categories assigned, delete directly
    await deleteMysqlCategory(targetId);
    res.json({ success: true, message: `Category "${targetName}" deleted successfully.` });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete category.';
    res.status(500).json({ success: false, error: message });
  }
}));

export default router;
