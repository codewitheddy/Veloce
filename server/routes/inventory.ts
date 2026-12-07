/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Inventory Management Router
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  getMysqlInventoryAuditLogs,
  adjustMysqlProductStockAtomic,
} from '../../src/lib/mysql-db';
import { requireAdmin } from '../middleware/auth';
import { cartStreamManager } from '../services/cartStream';
import { setCachedProduct } from '../services/productCache';

const router = Router();

const asyncHandler = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

const adjustStockSchema = z.object({
  productId: z.string().trim().min(1, 'productId is required'),
  changeQuantity: z.coerce.number().finite().optional(),
  newStock: z.coerce.number().int().min(0, 'New stock quantity cannot be negative').optional(),
  reason: z.string().trim().optional().default('Manual Stock Adjustment'),
  details: z.string().trim().optional().default(''),
}).refine(data => data.changeQuantity !== undefined || data.newStock !== undefined, {
  message: 'Either changeQuantity or newStock must be provided.',
});

// 1. GET Inventory Audit Logs
router.get(['/logs', '/logs/', '/inventory/logs', '/inventory/logs/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  try {
    const limit = req.query.limit ? Math.min(Math.max(Number(req.query.limit), 1), 500) : 100;
    const logs = await getMysqlInventoryAuditLogs(limit);
    res.json({ success: true, logs });
  } catch (err: unknown) {
    console.error('[Inventory API] Failed to fetch inventory audit logs:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch inventory audit logs' });
  }
}));

// 2. POST Adjust Inventory Stock (Atomic)
router.post(['/adjust', '/adjust/', '/inventory/adjust', '/inventory/adjust/'], requireAdmin, asyncHandler(async (req: Request, res: Response) => {
  const parseResult = adjustStockSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || 'Invalid stock adjustment payload.',
      details: parseResult.error.format(),
    });
  }

  const { productId, changeQuantity, newStock, reason, details } = parseResult.data;

  try {
    // Atomic SQL transaction in MySQL (locks row, validates non-negative stock, updates stock, writes audit log)
    const result = await adjustMysqlProductStockAtomic({
      productId,
      changeQuantity,
      newStock,
      reason,
      details,
    });

    // Update in-memory cache only after successful DB transaction commit
    if (result.product) {
      setCachedProduct(result.product);
    }

    // Broadcast real-time stock change to active shopping carts
    cartStreamManager.broadcastProductChange(productId, {
      stock: result.newStock,
    });

    res.json({
      success: true,
      message: 'Inventory stock adjusted successfully.',
      currentStock: result.newStock,
      audit: result.audit,
    });
  } catch (err: unknown) {
    const errCode = (err as any)?.code;
    const message = err instanceof Error ? err.message : 'Failed to adjust inventory stock';

    if (errCode === 'PRODUCT_NOT_FOUND') {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }
    if (errCode === 'INSUFFICIENT_STOCK' || errCode === 'INVALID_PARAMS') {
      return res.status(400).json({ success: false, error: message });
    }

    console.error('[Inventory API] Failed to adjust inventory stock:', err);
    res.status(500).json({ success: false, error: 'Failed to adjust inventory stock' });
  }
}));

export default router;
