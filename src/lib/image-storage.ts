/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Image Storage & Optimization Service
 * Offloads base64 image data URIs to local disk in public/uploads/ as optimized WebP files
 * and ensures database records store lightweight static URLs rather than multi-megabyte payloads.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createRequire } from 'module';

let sharp: any = null;
try {
  const reqFn = typeof require === 'function' ? require : createRequire(import.meta.url);
  sharp = reqFn('sharp');
} catch (_) {
  console.warn('[Image Storage] sharp not available, using raw buffer write.');
}

export function resolveAppRootDir(): string {
  try {
    if (typeof __dirname === 'string' && __dirname) {
      let current = __dirname;
      const base = path.basename(current).toLowerCase();
      if (base === 'dist' || base === 'routes' || base === 'lib' || base === 'services') {
        current = path.resolve(current, '..');
      }
      if (path.basename(current).toLowerCase() === 'src' || path.basename(current).toLowerCase() === 'server') {
        current = path.resolve(current, '..');
      }
      return current;
    }
  } catch (_) { }
  return process.cwd();
}

function isPlaceholderUploadPath(p: string): boolean {
  const normalized = p.replace(/\\/g, '/').toLowerCase();
  return (
    normalized.includes('/home/cpaneluser/') ||
    normalized.includes('/home/username/') ||
    normalized.includes('/home/your_cpanel_user/')
  );
}

function isWritableDir(dirPath: string): boolean {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves upload directory path with the following precedence:
 * 1. UPLOADS_DIR environment variable (if absolute, non-placeholder, and writable) -> Production cPanel support
 * 2. Existing writable ../persistent_uploads outside appRoot -> Survives cPanel redeployments automatically
 * 3. Canonical <appRoot>/public/uploads (handles both dist/server.cjs and root server.cjs)
 * 4. Default: public/uploads relative to process.cwd()
 */
const UPLOADS_DIR = (() => {
  const appRoot = resolveAppRootDir();
  const candidates: { label: string; dir: string }[] = [];

  const envPath = (process.env.UPLOADS_DIR || '').trim();
  if (envPath && path.isAbsolute(envPath) && !isPlaceholderUploadPath(envPath)) {
    candidates.push({ label: 'UPLOADS_DIR env', dir: envPath });
  } else if (envPath && isPlaceholderUploadPath(envPath)) {
    console.warn('[Image Storage] Ignoring placeholder UPLOADS_DIR value:', envPath);
  }

  const siblingPersistent = path.resolve(appRoot, '..', 'persistent_uploads');
  if (fs.existsSync(siblingPersistent)) {
    candidates.push({ label: 'sibling persistent_uploads', dir: siblingPersistent });
  }

  const appPublicUploads = path.resolve(appRoot, 'public', 'uploads');
  const cwdPublicUploads = path.resolve(process.cwd(), 'public', 'uploads');
  candidates.push({ label: 'appRoot public/uploads', dir: appPublicUploads });
  if (cwdPublicUploads !== appPublicUploads) {
    candidates.push({ label: 'cwd public/uploads', dir: cwdPublicUploads });
  }

  for (const c of candidates) {
    if (isWritableDir(c.dir)) {
      console.log(`[Image Storage] Using uploads directory (${c.label}):`, c.dir);
      return c.dir;
    }
  }

  console.log('[Image Storage] Falling back to uploads directory:', appPublicUploads);
  return appPublicUploads;
})();

export function getSecondaryUploadsDirs(): string[] {
  const appRoot = resolveAppRootDir();
  const all = [
    path.resolve(appRoot, 'public', 'uploads'),
    path.resolve(process.cwd(), 'public', 'uploads'),
    path.resolve(appRoot, '..', 'persistent_uploads'),
  ];
  return Array.from(new Set(all)).filter((d) => d !== UPLOADS_DIR && fs.existsSync(d));
}

export function ensureUploadsDir(): string {
  if (!fs.existsSync(UPLOADS_DIR)) {
    try {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      console.log('[Image Storage] Created uploads directory:', UPLOADS_DIR);
    } catch (err) {
      console.error('[Image Storage] Failed to create uploads directory:', err);
    }
  }
  return UPLOADS_DIR;
}

/**
 * Saves a base64 data URI to a static WebP / image file on disk in public/uploads/
 * Returns the web-accessible URL (e.g. /uploads/prod_1728..._abcd.webp).
 * If the input is already a URL or empty, returns it unchanged.
 */
export async function saveBase64ImageToDisk(input: string, prefix = 'prod', throwOnError = false): Promise<string> {
  if (!input || typeof input !== 'string') return input;
  const trimmed = input.trim();
  if (!trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  ensureUploadsDir();

  try {
    const match = trimmed.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/s);
    if (!match) {
      if (throwOnError) throw new Error('Invalid base64 image header.');
      return trimmed;
    }

    const mimeSubtype = match[1].toLowerCase();
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0) {
      if (throwOnError) throw new Error('Decoded uploaded image payload is empty.');
      return trimmed;
    }
    const randomHex = crypto.randomBytes(4).toString('hex');

    if (sharp && mimeSubtype !== 'svg+xml') {
      const filename = `${prefix}_${Date.now()}_${randomHex}.webp`;
      const filePath = path.join(UPLOADS_DIR, filename);
      await sharp(buffer)
        .rotate()
        .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, effort: 4, alphaQuality: 100 })
        .toFile(filePath);
      return `/uploads/${filename}`;
    }

    let ext = 'png';
    if (mimeSubtype.includes('jpeg') || mimeSubtype.includes('jpg')) ext = 'jpg';
    else if (mimeSubtype.includes('webp')) ext = 'webp';
    else if (mimeSubtype.includes('gif')) ext = 'gif';
    else if (mimeSubtype.includes('svg')) ext = 'svg';

    const filename = `${prefix}_${Date.now()}_${randomHex}.${ext}`;
    const filePath = path.join(UPLOADS_DIR, filename);
    await fs.promises.writeFile(filePath, buffer);
    return `/uploads/${filename}`;
  } catch (err) {
    console.error('[Image Storage] Error offloading base64 image to disk:', err);
    if (throwOnError) {
      throw err;
    }
    return trimmed;
  }
}

/**
 * Sanitizes all image fields in a product object to ensure any base64 data URIs
 * are converted into disk files with lightweight `/uploads/...` URLs.
 */
export async function sanitizeProductImageFields(product: any): Promise<any> {
  if (!product || typeof product !== 'object') return product;

  // 1. Primary image URL
  if (product.imageUrl && typeof product.imageUrl === 'string' && product.imageUrl.startsWith('data:image/')) {
    product.imageUrl = await saveBase64ImageToDisk(product.imageUrl, 'prod');
  }
  if (product.image_url && typeof product.image_url === 'string' && product.image_url.startsWith('data:image/')) {
    product.image_url = product.imageUrl && !product.imageUrl.startsWith('data:image/')
      ? product.imageUrl
      : await saveBase64ImageToDisk(product.image_url, 'prod');
  }
  if (!product.imageUrl && product.image_url) {
    product.imageUrl = product.image_url;
  }
  if (!product.image_url && product.imageUrl) {
    product.image_url = product.imageUrl;
  }

  // 2. Images gallery array
  if (Array.isArray(product.images)) {
    product.images = await Promise.all(
      product.images.map(async (img: any) => {
        if (typeof img === 'string' && img.startsWith('data:image/')) {
          return await saveBase64ImageToDisk(img, 'prod');
        }
        return img;
      })
    );
  }
  if (Array.isArray(product.gallery_images)) {
    product.gallery_images = product.images;
  }

  // 3. Color Images dictionary
  const colorImgs = product.colorImages || product.color_images;
  if (colorImgs && typeof colorImgs === 'object' && !Array.isArray(colorImgs)) {
    const updatedColorImgs: Record<string, string> = {};
    for (const [key, val] of Object.entries(colorImgs)) {
      if (typeof val === 'string' && val.startsWith('data:image/')) {
        updatedColorImgs[key] = await saveBase64ImageToDisk(val, 'color');
      } else {
        updatedColorImgs[key] = String(val);
      }
    }
    product.colorImages = updatedColorImgs;
    product.color_images = updatedColorImgs;
  }

  // 4. Variant matrix images
  const matrix = product.variants || product.variantMatrix || product.variant_matrix;
  if (Array.isArray(matrix)) {
    for (const v of matrix) {
      if (v && typeof v === 'object') {
        if (typeof v.image === 'string' && v.image.startsWith('data:image/')) {
          v.image = await saveBase64ImageToDisk(v.image, 'var');
        }
        if (typeof v.imageUrl === 'string' && v.imageUrl.startsWith('data:image/')) {
          v.imageUrl = await saveBase64ImageToDisk(v.imageUrl, 'var');
        }
      }
    }
  }

  return product;
}
