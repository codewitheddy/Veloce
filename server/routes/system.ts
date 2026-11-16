/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { 
  getDbStatus, 
  pushSyncData, 
  pullSyncData, 
  purgeAllMysqlData,
  getAppSetting,
  setAppSetting 
} from '../../src/lib/mysql-db';
import { performExpiryBackgroundCheck } from '../services/expiryChecker';
import { processReviewReminders } from '../services/reviewReminderService';
import { requireAdmin, optionalAuth } from '../middleware/auth';
import { loadProductsCache } from './products';

const router = Router();

// ============================================================================
// 1. Health & Status Endpoints
// ============================================================================
router.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'healthy', brand: 'Ropenix', timestamp: new Date().toISOString(), database: 'MySQL' });
});

router.get('/sqlite/status', async (_req: Request, res: Response) => {
  try {
    const status = await getDbStatus();
    res.json({
      ...status,
      dbEngine: 'MySQL',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to retrieve database status.';
    res.status(500).json({ error: message });
  }
});

router.get('/mysql/status', async (_req: Request, res: Response) => {
  try {
    const status = await getDbStatus();
    res.json(status);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'MySQL status error';
    res.status(500).json({ error: message });
  }
});

router.get('/postgres/status', async (_req: Request, res: Response) => {
  try {
    const status = await getDbStatus();
    res.json({
      ...status,
      dbEngine: 'MySQL',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Database status error';
    res.status(500).json({ error: message });
  }
});

// ============================================================================
// 2. Database Sync & Admin Maintenance Endpoints
// ============================================================================
router.post('/sqlite/purge-all', requireAdmin, async (_req: Request, res: Response) => {
  try {
    await purgeAllMysqlData();
    await loadProductsCache(true);
    res.json({ success: true, message: 'All data purged cleanly from backend database.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to purge database data.';
    res.status(500).json({ success: false, error: message });
  }
});

router.post('/sqlite/sync-push', requireAdmin, async (req: Request, res: Response) => {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ error: 'Invalid sync payload format.' });
    }
    await pushSyncData(payload);
    try {
      await loadProductsCache(true);
    } catch (_) {}
    res.json({ success: true, message: 'Database state successfully synchronized.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Database push sync failed.';
    res.status(500).json({ success: false, error: message });
  }
});

// ============================================================================
// 2b. Centralized Multi-Device Database Backup Status & Verification
// ============================================================================
router.get(['/system/backup-status', '/backup-status'], async (_req: Request, res: Response) => {
  try {
    let lastBackupTime = await getAppSetting('last_database_backup_time', null);
    let lastBackupAt = await getAppSetting('last_database_backup_at', null);

    // If no explicit timestamp recorded yet, check backup_snapshots list
    if (!lastBackupTime) {
      const snapshots = await getAppSetting('backup_snapshots', null);
      if (Array.isArray(snapshots) && snapshots.length > 0) {
        const sorted = snapshots
          .filter((s: any) => s && s.created_at)
          .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        if (sorted[0]) {
          lastBackupAt = sorted[0].created_at;
          lastBackupTime = new Date(sorted[0].created_at).getTime();
        }
      }
    }

    const numericTime = Number(lastBackupTime) || 0;
    const now = Date.now();
    const diffMs = numericTime > 0 ? now - numericTime : null;
    const diffDays = diffMs !== null ? Math.floor(diffMs / (1000 * 60 * 60 * 24)) : null;
    const isOverdue = !numericTime || (diffMs !== null && diffMs >= 7 * 24 * 60 * 60 * 1000);

    res.json({
      success: true,
      lastBackupTime: numericTime,
      lastBackupAt: lastBackupAt || (numericTime > 0 ? new Date(numericTime).toISOString() : null),
      diffDays,
      isOverdue,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to retrieve backup status.';
    res.status(500).json({ success: false, error: message });
  }
});

router.post(['/system/record-backup', '/record-backup'], async (req: Request, res: Response) => {
  try {
    const { timestamp, type, notes, adminEmail, meta } = req.body || {};
    const parsedTime = Number(timestamp) || Date.now();
    const isoString = new Date(parsedTime).toISOString();

    await setAppSetting('last_database_backup_time', parsedTime);
    await setAppSetting('last_database_backup_at', isoString);

    // Append to backup_snapshots registry
    const existingSnapshots = await getAppSetting('backup_snapshots', []);
    const newSnapshot = {
      id: `bkp-${parsedTime}`,
      filename: `veloce_database_backup_${isoString.slice(0, 10)}_${parsedTime.toString().slice(-4)}.json`,
      backup_type: type || 'manual_json',
      status: 'completed',
      created_by: adminEmail || 'admin',
      notes: notes || 'Platform database backup downloaded',
      created_at: isoString,
      meta: meta || {},
    };

    const updatedSnapshots = [newSnapshot, ...(Array.isArray(existingSnapshots) ? existingSnapshots.slice(0, 49) : [])];
    await setAppSetting('backup_snapshots', updatedSnapshots);

    res.json({
      success: true,
      message: 'Backup timestamp recorded and synchronized across all admin sessions and devices.',
      lastBackupTime: parsedTime,
      lastBackupAt: isoString,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unable to record backup status.';
    res.status(500).json({ success: false, error: message });
  }
});

router.get('/sqlite/sync-pull', optionalAuth, async (_req: Request, res: Response) => {
  try {
    const data = await pullSyncData();
    res.json({ success: true, data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Database pull sync failed.';
    res.status(500).json({ success: false, error: message });
  }
});

router.post('/admin/expiry-check', requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await performExpiryBackgroundCheck(true);
    res.json({ success: true, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to perform expiry check';
    res.status(500).json({ success: false, error: message });
  }
});

// ============================================================================
// 3. Diagnostics & Telemetry
// ============================================================================
router.post('/logs/client-error', (req: Request, res: Response) => {
  const { message, stack, url, userAgent } = req.body || {};
  console.warn(`[Client-Side Error Logged]: "${message}" at URL: ${url} (Agent: ${userAgent})`);
  if (stack) {
    console.warn(`[Client Stack Trace]: ${stack.split('\n').slice(0, 3).join(' | ')}`);
  }
  res.json({ success: true, received: true });
});

router.get('/courier/track', (req: Request, res: Response) => {
  try {
    const lookupId = (req.query.id || req.query.orderId || req.query.trackingNumber || '').toString().trim();
    if (!lookupId) {
      return res.status(400).json({ success: false, error: 'Missing tracking ID or Order ID.' });
    }

    const cleanId = lookupId.toUpperCase();
    const hash = cleanId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

    const couriers = [
      { name: 'Sarah Jenkins', phone: '+254 712 345 678', vehicle: 'Ropenix Electric Cargo Van', vehicleNo: 'KDA 892V', rating: '4.95 ★', deliveries: 1240, avatarBg: 'bg-indigo-600' },
      { name: 'Marcus Chen', phone: '+254 722 987 654', vehicle: 'Fargo Express E-Bike #402', vehicleNo: 'EB-904', rating: '4.88 ★', deliveries: 890, avatarBg: 'bg-emerald-600' },
      { name: 'Elena Rostova', phone: '+254 733 112 233', vehicle: 'G4S Hybrid Cargo Truck', vehicleNo: 'KCY 402B', rating: '4.98 ★', deliveries: 2150, avatarBg: 'bg-violet-600' }
    ];
    const driver = couriers[hash % couriers.length];

    const progressPercent = hash % 2 === 0 ? 85 : (hash % 3 === 0 ? 100 : 65);
    const status = progressPercent === 100 ? 'delivered' : (progressPercent >= 85 ? 'out_for_delivery' : 'in_transit');
    const statusLabel = progressPercent === 100 ? 'Delivered & Handed Over' : (progressPercent >= 85 ? 'Out for Last-Mile Delivery' : 'In Transit to Regional Sorting Terminal');

    res.json({
      success: true,
      orderId: cleanId,
      trackingNumber: cleanId.startsWith('ROP-TRK-') ? cleanId : `ROP-TRK-${cleanId.replace(/[^A-Z0-9]/g, '').slice(-8)}`,
      carrier: 'Ropenix Express Logistics / Fargo Courier',
      status,
      statusLabel,
      progressPercent,
      estimatedDelivery: 'Today, by 5:30 PM',
      driver,
      checkpoints: [
        { title: 'Order Picked Up & Inspected', location: 'Ropenix Fulfillment Hub, Industrial Area, Nairobi', timestamp: new Date(Date.now() - 3600000 * 4).toISOString(), completed: true },
        { title: 'Sorted at Regional Terminal', location: 'Nairobi Central Sorting Hub', timestamp: new Date(Date.now() - 3600000 * 2).toISOString(), completed: true },
        { title: 'Out for Last-Mile Courier Delivery', location: 'En route to delivery address', timestamp: progressPercent >= 85 ? new Date(Date.now() - 1800000).toISOString() : null, completed: progressPercent >= 85 },
        { title: 'Package Handed Over & Signed', location: 'Recipient Address', timestamp: progressPercent === 100 ? new Date().toISOString() : null, completed: progressPercent === 100 }
      ]
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Tracking lookup error';
    res.status(500).json({ success: false, error: message });
  }
});

// ============================================================================
// 4. Internal Secured Review Reminders Endpoint (for External Cron / cPanel)
// ============================================================================
export function verifyInternalCronToken(req: Request): boolean {
  const configuredToken = (
    process.env.REMINDER_CRON_TOKEN ||
    process.env.INTERNAL_API_SECRET ||
    process.env.CRON_SECRET ||
    process.env.JWT_SECRET ||
    ''
  ).trim();

  if (!configuredToken) return false;

  let providedToken = (
    req.headers['x-cron-token'] ||
    req.headers['x-internal-secret'] ||
    req.headers['x-api-key'] ||
    ''
  ).toString().trim();

  if (!providedToken && req.headers.authorization) {
    const parts = req.headers.authorization.split(' ');
    if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
      providedToken = parts[1].trim();
    }
  }

  if (!providedToken) return false;

  const bufProvided = Buffer.from(providedToken);
  const bufConfigured = Buffer.from(configuredToken);

  if (bufProvided.length !== bufConfigured.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufProvided, bufConfigured);
}

router.post(['/internal/send-review-reminders', '/internal/send-review-reminders/'], async (req: Request, res: Response) => {
  if (!verifyInternalCronToken(req)) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or missing cron security token in header (x-cron-token or Bearer token required).',
    });
  }

  try {
    const { days, batchSize, delayMs, dryRun } = req.body || {};
    const stats = await processReviewReminders({
      days: days ? Number(days) : undefined,
      batchSize: batchSize ? Number(batchSize) : undefined,
      delayMs: delayMs !== undefined ? Number(delayMs) : undefined,
      dryRun: Boolean(dryRun || req.query.dryRun === 'true'),
    });

    return res.json({
      success: true,
      message: 'Review reminder execution finished successfully.',
      stats,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to execute review reminders',
    });
  }
});

export default router;
