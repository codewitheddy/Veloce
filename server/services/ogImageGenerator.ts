/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Open Graph Image Generation System (100% Pure Sharp + SVG Compositing)
 * Zero dependency on native `canvas` libraries, ensuring reliable execution
 * on cPanel / Phusion Passenger / Linux / Windows hosts.
 */

import sharp from 'sharp';
import path from 'path';
import fs from 'fs';

export const OG_IMAGE_CONFIG = {
  width: 1200,
  height: 630,
  aspectRatio: 1.91,
} as const;

const CACHE_DIR = path.join(process.cwd(), 'public', 'og-cache');

export function initOGCacheDir(): void {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn('[OG Image Generator] Failed to create cache directory:', err);
  }
}

function escapeSvgText(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxCharsPerLine && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = candidate;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (words.length > 0 && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (last.length > maxCharsPerLine - 3) {
      lines[maxLines - 1] = `${last.slice(0, maxCharsPerLine - 3).trim()}...`;
    }
  }

  return lines;
}

async function downloadImage(url: string | null | undefined): Promise<Buffer | null> {
  if (!url || typeof url !== 'string') return null;

  try {
    // Support local uploads path directly from disk when applicable
    if (url.startsWith('/uploads/') || url.includes('://ropenix.co.ke/uploads/')) {
      const filename = path.basename(url.split('?')[0]);
      const uploadsDir = process.env.UPLOADS_DIR && path.isAbsolute(process.env.UPLOADS_DIR)
        ? process.env.UPLOADS_DIR
        : path.resolve(process.cwd(), 'public', 'uploads');
      const localPath = path.join(uploadsDir, filename);
      if (fs.existsSync(localPath)) {
        return await fs.promises.readFile(localPath);
      }
    }

    const urlObj = new URL(url);
    if (!['http:', 'https:'].includes(urlObj.protocol)) return null;

    const hostname = urlObj.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.startsWith('192.168') || hostname.startsWith('10.')) {
      return null;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RopenixOGBot/1.0)' },
      });
      if (!response.ok) return null;
      const buf = await response.arrayBuffer();
      if (buf.byteLength > 5 * 1024 * 1024) return null;
      return Buffer.from(buf);
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return null;
  }
}

export async function generateHomepageOGImage(): Promise<Buffer> {
  const svg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FAF8F5"/>
        <stop offset="100%" stop-color="#F1EDE6"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect x="0" y="0" width="14" height="630" fill="#B4572F"/>
    <circle cx="130" cy="130" r="44" fill="#1C1917"/>
    <text x="130" y="143" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="38" font-weight="600">R</text>
    <text x="86" y="255" fill="#1C1917" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="68" font-weight="600">Ropenix Collections</text>
    <text x="86" y="320" fill="#6E675F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="28">Curated Luxury Fashion, Bespoke Tailoring &amp; Lifestyle</text>
    <text x="86" y="405" fill="#1C1917" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="24">• Bespoke Tailoring   • Verified Delivery Across Kenya   • M-Pesa &amp; Card</text>
    <rect x="0" y="558" width="1200" height="72" fill="#1C1917"/>
    <text x="600" y="603" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="24" letter-spacing="2">ROPENIX.CO.KE</text>
  </svg>`;

  return await sharp(Buffer.from(svg)).png().toBuffer();
}

export async function generateProductOGImage(
  productName: string,
  productImage: string | null,
  price?: number,
  currency?: string
): Promise<Buffer> {
  const titleLines = wrapTextLines(productName || 'Curated Product', 24, 3);
  const priceText = price !== undefined && !isNaN(Number(price))
    ? `${currency || 'KES'} ${Number(price).toLocaleString()}`
    : '';

  const titleSvg = titleLines
    .map((line, idx) => `<text x="590" y="${155 + idx * 54}" fill="#1C1917" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="42" font-weight="600">${escapeSvgText(line)}</text>`)
    .join('\n');

  const overlaySvg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <rect width="1200" height="630" fill="#FFFFFF"/>
    <rect x="36" y="36" width="490" height="558" rx="18" fill="#F8FAFC" stroke="#E5E7EB" stroke-width="2"/>
    <rect x="590" y="72" width="160" height="32" rx="16" fill="#F9EFEA"/>
    <text x="670" y="93" text-anchor="middle" fill="#B4572F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="14" font-weight="600">ROPENIX STORE</text>
    ${titleSvg}
    <text x="590" y="365" fill="#6E675F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22">Authentic Quality • Fast Delivery Across Kenya</text>
    ${priceText ? `<text x="590" y="445" fill="#B4572F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="44" font-weight="700">${escapeSvgText(priceText)}</text>` : ''}
    <rect x="590" y="505" width="230" height="58" rx="10" fill="#1C1917"/>
    <text x="705" y="542" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600">SHOP NOW</text>
    <text x="1150" y="542" text-anchor="end" fill="#6E675F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18">ropenix.co.ke</text>
  </svg>`;

  const baseImage = sharp(Buffer.from(overlaySvg));

  if (productImage) {
    const rawBuf = await downloadImage(productImage);
    if (rawBuf) {
      try {
        const fittedPhoto = await sharp(rawBuf)
          .rotate()
          .resize(458, 526, {
            fit: 'contain',
            background: { r: 248, g: 250, b: 252, alpha: 1 },
          })
          .png()
          .toBuffer();

        return await baseImage
          .composite([{ input: fittedPhoto, top: 52, left: 52 }])
          .png()
          .toBuffer();
      } catch (err) {
        console.warn('[OG Image Generator] Product photo composite notice:', err);
      }
    }
  }

  return await baseImage.png().toBuffer();
}

export async function generateCategoryOGImage(
  categoryName: string,
  _categoryImage: string | null
): Promise<Buffer> {
  const safeName = escapeSvgText(categoryName || 'Curated Collection');
  const svg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="catbg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1C1917"/>
        <stop offset="100%" stop-color="#3B2B23"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#catbg)"/>
    <rect x="0" y="0" width="1200" height="10" fill="#B4572F"/>
    <text x="600" y="210" text-anchor="middle" fill="#D98A63" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22" letter-spacing="4">ROPENIX COLLECTIONS</text>
    <text x="600" y="315" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="68" font-weight="600">${safeName}</text>
    <text x="600" y="385" text-anchor="middle" fill="#D6D3D1" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="26">Curated Collection • Kenya Delivery &amp; M-Pesa Checkout</text>
    <rect x="480" y="460" width="240" height="60" rx="30" fill="#B4572F"/>
    <text x="600" y="498" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600">EXPLORE COLLECTION</text>
  </svg>`;

  return await sharp(Buffer.from(svg)).png().toBuffer();
}

export async function generateSearchOGImage(query: string): Promise<Buffer> {
  const safeQuery = escapeSvgText(query || 'Search Results');
  const svg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <rect width="1200" height="630" fill="#F8FAFC"/>
    <rect width="1200" height="100" fill="#1C1917"/>
    <text x="60" y="62" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="30" font-weight="600">Ropenix Store Search</text>
    <text x="600" y="295" text-anchor="middle" fill="#1C1917" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="54" font-weight="600">"${safeQuery}"</text>
    <text x="600" y="370" text-anchor="middle" fill="#6E675F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="24">Explore matching items on Ropenix Collections</text>
    <rect x="480" y="455" width="240" height="58" rx="10" fill="#B4572F"/>
    <text x="600" y="492" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600">VIEW RESULTS</text>
  </svg>`;

  return await sharp(Buffer.from(svg)).png().toBuffer();
}

export function getCacheKey(type: string, identifier: string): string {
  const sanitized = identifier
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return `og-${type}-${sanitized}.png`;
}

export function getCachePath(type: string, identifier: string): string {
  return path.join(CACHE_DIR, getCacheKey(type, identifier));
}

export async function getCachedOGImage(type: string, identifier: string): Promise<Buffer | null> {
  try {
    const cachePath = getCachePath(type, identifier);
    if (fs.existsSync(cachePath)) {
      const stats = await fs.promises.stat(cachePath);
      const cacheAge = Date.now() - stats.mtimeMs;
      if (cacheAge < 24 * 60 * 60 * 1000) {
        return await fs.promises.readFile(cachePath);
      }
      try {
        await fs.promises.unlink(cachePath);
      } catch {}
    }
  } catch (err) {
    console.warn('[OG Image Generator] Cache read error:', err);
  }
  return null;
}

export async function setCachedOGImage(type: string, identifier: string, imageBuffer: Buffer): Promise<void> {
  try {
    const cachePath = getCachePath(type, identifier);
    await fs.promises.writeFile(cachePath, imageBuffer);
  } catch (err) {
    console.warn('[OG Image Generator] Cache write error:', err);
  }
}
