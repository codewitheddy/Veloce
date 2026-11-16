/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router, Request, Response } from 'express';
import {
  getAllSqliteCategories,
  saveSqliteCategories,
  syncSqliteCategories,
  saveMysqlCategory,
  deleteSqliteCategory,
  deleteSqliteCategoriesBulk,
} from '../../src/lib/mysql-db';
import { requireAdmin } from '../middleware/auth';

const router = Router();

// 1. GET all categories
router.get(['/', '', '/categories', '/categories/'], async (_req: Request, res: Response) => {
  try {
    const cats = await getAllSqliteCategories();
    res.json(cats);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch categories.';
    res.status(500).json({ success: false, error: message });
  }
});

// 2. GET category by ID or slug
router.get(['/:id', '/:id/'], async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const cats = await getAllSqliteCategories();
    const cat = cats.find(c => String(c.id) === String(id) || String(c.slug) === String(id));
    if (!cat) {
      return res.status(404).json({ success: false, error: `Category '${id}' not found.` });
    }
    res.json(cat);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch category.';
    res.status(500).json({ success: false, error: message });
  }
});

// 3. POST Bulk Sync
router.post(['/bulk_sync', '/bulk_sync/'], requireAdmin, async (req: Request, res: Response) => {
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

// 4. POST Bulk Action
router.post(['/bulk_action', '/bulk_action/'], requireAdmin, async (req: Request, res: Response) => {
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

        for (const c of currentCats) {
          if (c.parentId && allTargetIds.includes(String(c.parentId)) && !allTargetIds.includes(String(c.id))) {
            await saveMysqlCategory({ ...c, parentId: targetParentVal });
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
        await saveMysqlCategory({ ...c, is_active: 1, status: 'Active' });
      }
      currentCats = await getAllSqliteCategories();
      affectedCount = toUpdate.length;
    } else if (action === 'status_inactive' || (action === 'update_status' && newStatus === 'Inactive')) {
      const toUpdate = currentCats.filter(isTarget);
      for (const c of toUpdate) {
        await saveMysqlCategory({ ...c, is_active: 0, status: 'Inactive' });
      }
      currentCats = await getAllSqliteCategories();
      affectedCount = toUpdate.length;
    } else if (action === 'reparent') {
      const parentVal = target_parent_id || null;
      const toUpdate = currentCats.filter(isTarget);
      for (const c of toUpdate) {
        await saveMysqlCategory({ ...c, parentId: parentVal });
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

// 5. POST Create Category
router.post(['/', ''], requireAdmin, async (req: Request, res: Response) => {
  try {
    const cat = req.body || {};
    if (!cat.name || !String(cat.name).trim()) {
      return res.status(400).json({ success: false, error: 'Category name is required.' });
    }

    const trimmedName = String(cat.name).trim();
    const trimmedSlug = (cat.slug ? String(cat.slug) : trimmedName.toLowerCase().replace(/\s+/g, '-')).trim().toLowerCase();

    // Query existing categories to check for duplicate name or duplicate slug
    const currentCats = await getAllSqliteCategories();

    const duplicateByName = currentCats.find(
      (c) => c.name && c.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicateByName) {
      return res.status(400).json({
        success: false,
        error: `A category named "${trimmedName}" already exists. Duplicate categories are not allowed.`,
        existingCategory: duplicateByName,
      });
    }

    const duplicateBySlug = currentCats.find(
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
    const createdCat = await saveMysqlCategory(cat);
    res.status(201).json({ success: true, message: 'Category created successfully.', category: createdCat });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create category.';
    res.status(500).json({ success: false, error: message });
  }
});

// 6. PUT Update Category
router.put(['/:id', '/:id/'], requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const cat = req.body || {};
    cat.id = id;

    const currentCats = await getAllSqliteCategories();

    if (cat.name && String(cat.name).trim()) {
      const trimmedName = String(cat.name).trim();
      const duplicateByName = currentCats.find(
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
      const duplicateBySlug = currentCats.find(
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

    const updatedCat = await saveMysqlCategory(cat);
    res.json({ success: true, message: 'Category updated successfully.', category: updatedCat });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update category.';
    res.status(500).json({ success: false, error: message });
  }
});

// 7. DELETE Category
router.delete(['/:id', '/:id/'], requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await deleteSqliteCategory(id);
    res.json({ success: true, message: 'Category deleted successfully.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete category.';
    res.status(500).json({ success: false, error: message });
  }
});

export default router;
