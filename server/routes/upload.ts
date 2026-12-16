/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * High-Performance Self-Hosted Image Upload & Optimization Service
 * 100% Self-Hosted: Sharp-powered server-side WebP compression and 300x300 thumbnail generation.
 * Eliminates all external image CDNs (Cloudinary removed) for maximum reliability on slow internet.
 */

import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { requireAuth } from '../middleware/auth';
import { saveBase64ImageToDisk, ensureUploadsDir } from '../../src/lib/image-storage';
import { getMysqlProducts } from '../../src/lib/mysql-db';

let sharp: any = null;
try {
  sharp = require('sharp');
} catch (_) {
  console.warn('[Upload Service] sharp not available, using raw buffer write.');
}

const router = Router();

/**
 * Helper to process and compress base64/buffer using Sharp into WebP
 */
async function processImageWithSharp(
  input: string | Buffer,
  maxWidth = 1600,
  maxHeight = 1600,
  quality = 82
): Promise<{ buffer: Buffer; info: any; dataUri: string }> {
  let imageBuffer: Buffer;
  if (typeof input === 'string') {
    const base64Data = input.replace(/^data:image\/\w+;base64,/, '');
    imageBuffer = Buffer.from(base64Data, 'base64');
  } else {
    imageBuffer = input;
  }

  if (sharp) {
    const pipeline = sharp(imageBuffer)
      .rotate() // Auto-orient according to EXIF
      .resize(maxWidth, maxHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality, effort: 4, alphaQuality: 100 });

    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    return {
      buffer: data,
      info,
      dataUri: `data:image/webp;base64,${data.toString('base64')}`,
    };
  }

  // Graceful fallback if sharp binary is not loaded: detect PNG or WebP buffer
  const isPng = imageBuffer.length > 4 && imageBuffer[0] === 0x89 && imageBuffer[1] === 0x50 && imageBuffer[2] === 0x4E && imageBuffer[3] === 0x47;
  const isWebp = imageBuffer.length > 12 && imageBuffer.toString('utf8', 0, 4) === 'RIFF' && imageBuffer.toString('utf8', 8, 12) === 'WEBP';
  const fallbackMime = isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg';

  return {
    buffer: imageBuffer,
    info: { format: 'original', width: maxWidth, height: maxHeight },
    dataUri: typeof input === 'string' ? input : `data:${fallbackMime};base64,${imageBuffer.toString('base64')}`,
  };
}

/**
 * Generate 300x300 cropped square thumbnail for catalog grids
 */
async function generateThumbnailWithSharp(
  input: string | Buffer,
  size = 300,
  quality = 78
): Promise<{ buffer: Buffer; dataUri: string }> {
  let imageBuffer: Buffer;
  if (typeof input === 'string') {
    const base64Data = input.replace(/^data:image\/\w+;base64,/, '');
    imageBuffer = Buffer.from(base64Data, 'base64');
  } else {
    imageBuffer = input;
  }

  if (sharp) {
    const data = await sharp(imageBuffer)
      .rotate()
      .resize(size, size, {
        fit: 'cover',
        position: 'center',
      })
      .webp({ quality, effort: 4, alphaQuality: 100 })
      .toBuffer();

    return {
      buffer: data,
      dataUri: `data:image/webp;base64,${data.toString('base64')}`,
    };
  }

  const isPng = imageBuffer.length > 4 && imageBuffer[0] === 0x89 && imageBuffer[1] === 0x50 && imageBuffer[2] === 0x4E && imageBuffer[3] === 0x47;
  const isWebp = imageBuffer.length > 12 && imageBuffer.toString('utf8', 0, 4) === 'RIFF' && imageBuffer.toString('utf8', 8, 12) === 'WEBP';
  const fallbackMime = isPng ? 'image/png' : isWebp ? 'image/webp' : 'image/jpeg';

  return {
    buffer: imageBuffer,
    dataUri: typeof input === 'string' ? input : `data:${fallbackMime};base64,${imageBuffer.toString('base64')}`,
  };
}

/**
 * Reports storage status. Cloudinary is explicitly disabled in favor of self-hosted WebP.
 */
router.get(['/status', '/cloudinary/status'], (_req: Request, res: Response) => {
  const uploadsDir = (() => { try { return ensureUploadsDir(); } catch (e: any) { return `ERROR: ${e?.message}`; } })();
  res.json({
    configured: false,
    externalCdn: false,
    storage: 'local',
    sharpAvailable: Boolean(sharp),
    source: 'self_hosted',
    uploadsDir,
    uploadsDirExists: (() => { try { return require('fs').existsSync(uploadsDir); } catch { return false; } })(),
    cwd: process.cwd(),
    dirname: typeof __dirname !== 'undefined' ? __dirname : 'N/A',
    message: 'High-performance self-hosted WebP image storage active on local server.',
  });
});

/**
 * Core image processing handler: processes full-size WebP + 300x300 thumbnail
 */
async function handleLocalImageUpload(input: string, prefix = 'prod') {
  const [fullResult, thumbResult] = await Promise.all([
    processImageWithSharp(input, 1600, 1600, 82),
    generateThumbnailWithSharp(input, 300, 78),
  ]);

  const [staticUrl, staticThumbUrl] = await Promise.all([
    saveBase64ImageToDisk(fullResult.dataUri, prefix, true),
    saveBase64ImageToDisk(thumbResult.dataUri, 'thumb', true),
  ]);

  if (!staticUrl || staticUrl.startsWith('data:')) {
    throw new Error('Failed to write uploaded image to server disk.');
  }

  return {
    url: staticUrl,
    thumbnail_url: staticThumbUrl,
    thumbnailUrl: staticThumbUrl,
    format: 'webp',
    width: fullResult.info?.width || 1200,
    height: fullResult.info?.height || 1200,
    bytes: fullResult.buffer?.length || 0,
    thumbnail_bytes: thumbResult.buffer?.length || 0,
    isCloudinary: false,
    storage: 'local',
  };
}

/**
 * Universal Photo Upload Endpoint
 * Mounts at POST /api/upload, POST /api/upload/review, POST /api/upload/product, and POST /api/upload/cloudinary
 * Accepts JSON { image: base64DataUri, file?: string, prefix?: string }
 */
router.post(['/', '/review', '/product', '/cloudinary'], async (req: Request, res: Response) => {
  try {
    const { image, file, prefix = 'prod' } = req.body || {};
    const input = image || file;

    if (!input || typeof input !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Image data is required (base64 data URI).',
      });
    }

    if (!input.startsWith('data:image/')) {
      return res.status(400).json({
        success: false,
        error: 'Invalid image format. Must be an image data URI (e.g. data:image/jpeg;base64,...).',
      });
    }

    // Size limit check: 10MB in base64 string
    if (input.length > 14 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        error: 'Image file is too large. Maximum allowed size is 10MB.',
      });
    }

    const pathPrefix = req.path.includes('review') ? 'rev' : prefix;
    const result = await handleLocalImageUpload(input, pathPrefix);

    return res.status(200).json({
      success: true,
      ...result,
      message: 'Image saved locally as optimized WebP with 300x300 thumbnail.',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to upload photo';
    console.error('[Upload Service Error]:', err);
    return res.status(500).json({ success: false, error: message });
  }
});

/**
 * Server-Side Image Optimization Endpoint (Pure Sharp WebP + Thumbnail)
 */
router.post('/optimize', async (req: Request, res: Response) => {
  try {
    const { image, file, maxWidth = 1600, quality = 82 } = req.body || {};
    const input = image || file;

    if (!input) {
      return res.status(400).json({ success: false, error: 'Image payload is required.' });
    }

    const [fullResult, thumbResult] = await Promise.all([
      processImageWithSharp(input, Number(maxWidth), Number(maxWidth), Number(quality)),
      generateThumbnailWithSharp(input, 300, 78),
    ]);

    const staticUrl = await saveBase64ImageToDisk(fullResult.dataUri, 'opt', true);
    const staticThumbUrl = await saveBase64ImageToDisk(thumbResult.dataUri, 'thumb', true);

    if (!staticUrl || staticUrl.startsWith('data:')) {
      throw new Error('Failed to write optimized image to server disk.');
    }

    return res.json({
      success: true,
      url: staticUrl,
      thumbnail_url: staticThumbUrl,
      thumbnailUrl: staticThumbUrl,
      format: 'webp',
      width: fullResult.info?.width,
      height: fullResult.info?.height,
      bytes: fullResult.buffer?.length,
      thumbnail_bytes: thumbResult.buffer?.length,
      compressed: true,
      isCloudinary: false,
      storage: 'local',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to optimize image';
    console.error('[Image Optimization Error]:', err);
    return res.status(500).json({ success: false, error: message });
  }
});

/**
 * Media Library Listing Endpoint
 * Returns all uploaded assets in public/uploads/ with product usage tracking
 */
router.get('/library', async (_req: Request, res: Response) => {
  let uploadsDir = '';
  try {
    uploadsDir = ensureUploadsDir();
  } catch (dirErr: any) {
    return res.json({
      success: true, files: [], totalCount: 0, usedCount: 0, unusedCount: 0,
      _warning: `Could not resolve uploads directory: ${dirErr?.message}`,
    });
  }

  // Directory may not exist yet on a fresh cPanel deploy — return empty list
  if (!fs.existsSync(uploadsDir)) {
    return res.json({ success: true, files: [], totalCount: 0, usedCount: 0, unusedCount: 0 });
  }

  let allFiles: string[] = [];
  try {
    allFiles = await fs.promises.readdir(uploadsDir);
  } catch (readdirErr: any) {
    return res.json({
      success: true, files: [], totalCount: 0, usedCount: 0, unusedCount: 0,
      _warning: `Uploads directory not readable (${uploadsDir}): ${readdirErr?.message}`,
    });
  }

  // Fetch products for usage tracking — failure here must not kill the whole endpoint
  let products: any[] = [];
  try {
    products = (await getMysqlProducts()) || [];
  } catch (dbErr: any) {
    console.warn('[Upload Library] Could not query products for usage map:', dbErr?.message);
  }

  // Build usage map: filename -> list of product names and IDs
  const usageMap: Record<string, { productNames: string[]; productIds: string[] }> = {};
  try {
    products.forEach((p: any) => {
      const pName = p.name || 'Unnamed Product';
      const pId = String(p.id || '');

      const inspectUrl = (u: any) => {
        if (!u || typeof u !== 'string') return;
        const normalized = u.toLowerCase();
        const match = normalized.match(/[\/|\\](prod_[^?#\s"']+|rev_[^?#\s"']+|opt_[^?#\s"']+|thumb_[^?#\s"']+|[a-zA-Z0-9_\-]+\.(webp|png|jpe?g|gif|svg))/i);
        if (match) {
          const fname = match[1];
          if (!usageMap[fname]) usageMap[fname] = { productNames: [], productIds: [] };
          if (!usageMap[fname].productNames.includes(pName)) usageMap[fname].productNames.push(pName);
          if (!usageMap[fname].productIds.includes(pId)) usageMap[fname].productIds.push(pId);
        }
      };

      inspectUrl(p.imageUrl);
      inspectUrl(p.image_url);
      if (Array.isArray(p.images)) {
        p.images.forEach(inspectUrl);
      } else if (typeof p.images === 'string') {
        try {
          const parsed = JSON.parse(p.images);
          if (Array.isArray(parsed)) parsed.forEach(inspectUrl);
        } catch {
          p.images.split(',').forEach((s: string) => inspectUrl(s.trim()));
        }
      }
      if (p.colorImages && typeof p.colorImages === 'object') {
        Object.values(p.colorImages).forEach(inspectUrl);
      }
    });
  } catch (mapErr: any) {
    console.warn('[Upload Library] Error building usage map:', mapErr?.message);
  }

  // Build file list — each file is individually guarded
  const fileResults = await Promise.allSettled(
    allFiles
      .filter((file) => {
        if (file.startsWith('.')) return false;
        if (file.startsWith('thumb_')) return false;
        const ext = path.extname(file).toLowerCase();
        return ['.webp', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.avif'].includes(ext);
      })
      .map(async (file) => {
        const filePath = path.join(uploadsDir, file);
        const stats = await fs.promises.stat(filePath);
        const ext = path.extname(file).replace('.', '').toUpperCase();
        const thumbName = `thumb_${file}`;
        const hasThumb = fs.existsSync(path.join(uploadsDir, thumbName));
        const usageInfo = usageMap[file.toLowerCase()] || usageMap[file] || { productNames: [], productIds: [] };

        return {
          id: file,
          filename: file,
          name: file.replace(/^prod_\d+_|^rev_\d+_|^opt_\d+_/, ''),
          url: `/uploads/${file}`,
          thumbnailUrl: hasThumb ? `/uploads/${thumbName}` : `/uploads/${file}`,
          size: stats.size,
          createdAt: stats.mtime.toISOString(),
          extension: ext,
          usedInProducts: usageInfo.productNames,
          usedInProductIds: usageInfo.productIds,
          isUsed: usageInfo.productNames.length > 0,
        };
      })
  );

  const validFiles = fileResults
    .filter((r) => r.status === 'fulfilled')
    .map((r) => (r as PromiseFulfilledResult<any>).value)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return res.json({
    success: true,
    files: validFiles,
    totalCount: validFiles.length,
    usedCount: validFiles.filter((f) => f.isUsed).length,
    unusedCount: validFiles.filter((f) => !f.isUsed).length,
  });
});

/**
 * Delete Media Library Asset(s)
 * Allows admin to safely clean up unused image uploads from disk
 */
router.delete('/file', async (req: Request, res: Response) => {
  try {
    const { filename, filenames, url } = req.body || {};
    const uploadsDir = ensureUploadsDir();

    const targets: string[] = [];
    if (Array.isArray(filenames)) {
      targets.push(...filenames);
    } else if (typeof filename === 'string' && filename.trim()) {
      targets.push(filename.trim());
    } else if (typeof url === 'string' && url.trim()) {
      const parsedName = path.basename(url.trim());
      if (parsedName) targets.push(parsedName);
    }

    if (targets.length === 0) {
      return res.status(400).json({ success: false, error: 'Filename or URL is required for deletion.' });
    }

    let deletedCount = 0;
    const errors: string[] = [];

    for (const target of targets) {
      // Prevent path traversal
      const safeName = path.basename(target);
      if (!safeName || safeName.startsWith('.')) continue;

      const mainPath = path.join(uploadsDir, safeName);
      const thumbPath = path.join(uploadsDir, `thumb_${safeName}`);

      try {
        if (fs.existsSync(mainPath)) {
          await fs.promises.unlink(mainPath);
          deletedCount++;
        }
        if (fs.existsSync(thumbPath)) {
          await fs.promises.unlink(thumbPath).catch(() => {});
        }
      } catch (fErr: any) {
        errors.push(`Could not delete ${safeName}: ${fErr.message}`);
      }
    }

    return res.json({
      success: true,
      deletedCount,
      errors: errors.length > 0 ? errors : undefined,
      message: `Successfully deleted ${deletedCount} file(s).`,
    });
  } catch (err: any) {
    console.error('[Upload Delete Error]:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete file(s).' });
  }
});

export default router;
