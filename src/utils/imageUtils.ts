/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * High-Performance Image Optimization Utilities
 * Generates responsive srcset, format-negotiated WebP/AVIF URLs, and optimized thumbnails.
 */

export interface ImageOptimizationOptions {
  width?: number;
  height?: number;
  quality?: number | 'auto';
  format?: 'auto' | 'webp' | 'avif' | 'jpg' | 'png';
  crop?: 'fill' | 'fit' | 'limit' | 'thumb' | 'scale';
}

/**
 * Detects whether the current device is on a slow or metered connection (2G/3G/SaveData).
 */
export function isSlowConnection(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as any;
  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  const effectiveType = conn.effectiveType;
  return effectiveType === 'slow-2g' || effectiveType === '2g' || effectiveType === '3g';
}

/**
 * Transforms an image URL to deliver optimized format, dimensions, and compression.
 * Works seamlessly with Cloudinary, Unsplash, server-side Sharp dynamic resizing (/uploads/), and local static assets.
 */
export function getOptimizedImageUrl(
  url: string | null | undefined,
  options: ImageOptimizationOptions = {}
): string {
  if (!url || typeof url !== 'string' || !url.trim()) return '';

  let { width = 600, height, quality = 80, format = 'auto', crop = 'limit' } = options;

  // Adaptive low-bandwidth downscaling on 2G/3G or Data Saver
  if (isSlowConnection()) {
    if (width > 420) width = 420;
    if (typeof quality === 'number' && quality > 72) quality = 70;
  }

  // 1. Local uploaded raster assets (/uploads/...) -> resize & serve WebP via Sharp endpoint when width specified
  if (url.includes('/uploads/')) {
    const cleanUploadUrl = url.split('?')[0].split('#')[0];
    if (/\.(png|jpe?g|webp)$/i.test(cleanUploadUrl) && !isSlowConnection()) {
      return `${cleanUploadUrl}?w=${width}&q=${quality}&f=webp`;
    }
    return cleanUploadUrl;
  }

  // 2. Unsplash Images (lightweight dimensions)
  if (url.includes('images.unsplash.com')) {
    const cleanUrl = url.split('?')[0];
    let params = `auto=format&fit=crop&w=${width}&q=${quality}`;
    if (height) {
      params += `&h=${height}`;
    }
    return `${cleanUrl}?${params}`;
  }

  // 3. Cloudinary (pass-through clean URL without external transformation hops)
  if (url.includes('cloudinary.com') || url.includes('res.cloudinary.com')) {
    return url;
  }

  // 4. Local static assets (.png / .jpg -> .webp if standard asset)
  if (url.startsWith('/images/delivery-hero.jpg')) {
    return '/images/delivery-hero.webp';
  }
  if (url.startsWith('/logo.png')) {
    return '/logo.webp';
  }
  if (url.startsWith('/ropenix_logo.png')) {
    return '/ropenix_logo.webp';
  }

  return url;
}

/**
 * Generates standard responsive srcset string for phone, tablet, and desktop display.
 */
export function generateSrcSet(
  url: string | null | undefined,
  widths: number[] = [280, 420, 600, 800]
): string {
  if (!url || typeof url !== 'string' || !url.trim() || url.startsWith('data:')) return '';

  // On slow connections do not generate multiple srcset candidates.
  // This ensures the mobile browser directly downloads a single lightweight asset.
  if (isSlowConnection()) {
    return '';
  }

  // Only generate srcset if the service supports dynamic resizing parameters
  const cleanUrl = url.split('?')[0];
  const isLocalScalableUpload = cleanUrl.includes('/uploads/') && /\.(png|jpe?g|webp)$/i.test(cleanUrl);
  const isDynamicScalable = isLocalScalableUpload || url.includes('images.unsplash.com') || url.includes('cloudinary.com');
  if (!isDynamicScalable) {
    return '';
  }

  return widths
    .map((w) => {
      const optimized = getOptimizedImageUrl(url, { width: w });
      return optimized ? `${optimized} ${w}w` : '';
    })
    .filter(Boolean)
    .join(', ');
}

/**
 * Returns standard responsive sizes attribute for various UI surfaces.
 */
export function getResponsiveSizes(
  type: 'grid_card' | 'hero' | 'thumbnail' | 'detail' | 'carousel' = 'grid_card'
): string {
  switch (type) {
    case 'hero':
      return '(max-width: 640px) 100vw, (max-width: 1024px) 90vw, 1200px';
    case 'thumbnail':
      return '(max-width: 640px) 48px, 64px';
    case 'detail':
      return '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 600px';
    case 'carousel':
      return '(max-width: 640px) 240px, (max-width: 1024px) 280px, 320px';
    case 'grid_card':
    default:
      return '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px';
  }
}

/**
 * Fast, memory-safe client-side image downscaling for mobile phones and desktops.
 * Downscales 12MP-48MP camera photos into standard web dimensions (max 1600px)
 * and outputs an optimized WebP / JPEG / PNG data URL (~150KB-400KB instead of 20MB).
 * Fully preserves alpha channel transparency on transparent PNGs, WebP, and SVGs (prevents black backgrounds).
 * Uses URL.createObjectURL instead of massive base64 FileReader strings to prevent mobile RAM crashes.
 */
export async function compressImageClientSide(
  file: File,
  maxDimension: number = 1600,
  quality: number = 0.85
): Promise<{ dataUrl: string; width: number; height: number; sizeBytes: number; isTransparent?: boolean }> {
  // If SVG or tiny file, read directly
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '')) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    return { dataUrl, width: 800, height: 800, sizeBytes: file.size, isTransparent: true };
  }

  return new Promise((resolve, reject) => {
    let objectUrl: string | null = null;
    let timer: any = null;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch (_) {}
        objectUrl = null;
      }
    };

    // 10-second timeout to prevent infinite hang on mobile devices
    timer = setTimeout(() => {
      cleanup();
      // Fallback to FileReader if objectUrl timed out
      const fallbackReader = new FileReader();
      fallbackReader.onload = () => {
        const res = fallbackReader.result as string;
        resolve({ dataUrl: res, width: 800, height: 800, sizeBytes: file.size });
      };
      fallbackReader.onerror = () => reject(new Error('Image decoding timed out on mobile device.'));
      fallbackReader.readAsDataURL(file);
    }, 10000);

    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      // If createObjectURL fails, use FileReader
      const reader = new FileReader();
      reader.onload = () => {
        const src = reader.result as string;
        cleanup();
        resolve({ dataUrl: src, width: 800, height: 800, sizeBytes: file.size });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      const naturalW = img.naturalWidth || img.width || 800;
      const naturalH = img.naturalHeight || img.height || 800;

      let targetW = naturalW;
      let targetH = naturalH;

      if (naturalW > maxDimension || naturalH > maxDimension) {
        if (naturalW > naturalH) {
          targetW = maxDimension;
          targetH = Math.round((naturalH * maxDimension) / naturalW);
        } else {
          targetH = maxDimension;
          targetW = Math.round((naturalW * maxDimension) / naturalH);
        }
      }

      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          throw new Error('Canvas 2D context unavailable');
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Check if image format is capable of having transparency
        const isTransparentType =
          file.type === 'image/png' ||
          file.type === 'image/webp' ||
          file.type === 'image/gif' ||
          file.type === 'image/avif' ||
          /\.(png|webp|gif|avif)$/i.test(file.name || '');

        // Detect if pixels on canvas actually contain transparent or translucent regions
        let hasAlpha = false;
        if (isTransparentType) {
          try {
            const imgData = ctx.getImageData(0, 0, targetW, targetH);
            const data = imgData.data;
            const len = data.length;
            // Quick sample steps across image
            const step = Math.max(1, Math.floor(len / 40000)) * 4;
            for (let i = 3; i < len; i += step) {
              if (data[i] < 250) {
                hasAlpha = true;
                break;
              }
            }
            // Check the four corners (typical for transparent product cutouts)
            if (!hasAlpha) {
              const corners = [
                3,
                (targetW - 1) * 4 + 3,
                ((targetH - 1) * targetW) * 4 + 3,
                ((targetH - 1) * targetW + (targetW - 1)) * 4 + 3,
              ];
              for (const idx of corners) {
                if (idx < len && data[idx] < 250) {
                  hasAlpha = true;
                  break;
                }
              }
            }
          } catch (_) {
            // If getImageData fails, conservatively preserve transparency for PNG/WebP
            hasAlpha = isTransparentType;
          }
        }

        const isTransparent = isTransparentType && hasAlpha;

        let dataUrl = '';
        if (isTransparent) {
          // Transparent images: use WebP (retains alpha channel with 80% compression)
          // or fallback to lossless PNG (never JPEG, which turns transparent pixels black)
          try {
            dataUrl = canvas.toDataURL('image/webp', quality);
            if (!dataUrl.startsWith('data:image/webp')) {
              dataUrl = canvas.toDataURL('image/png');
            }
          } catch {
            dataUrl = canvas.toDataURL('image/png');
          }
        } else {
          // Opaque images (e.g. standard JPEG camera photos) use JPEG
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        cleanup();
        resolve({
          dataUrl,
          width: targetW,
          height: targetH,
          sizeBytes: Math.round(dataUrl.length * 0.75),
          isTransparent,
        });
      } catch (canvasErr) {
        cleanup();
        // Fallback: read as data URL directly from original file to guarantee integrity
        const reader = new FileReader();
        reader.onload = () => {
          const rawUrl = reader.result as string;
          resolve({
            dataUrl: rawUrl,
            width: naturalW,
            height: naturalH,
            sizeBytes: file.size,
            isTransparent: file.type === 'image/png' || /\.png$/i.test(file.name || ''),
          });
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      }
    };

    img.onerror = () => {
      cleanup();
      // Graceful fallback for non-standard mobile image headers
      const reader = new FileReader();
      reader.onload = () => {
        resolve({
          dataUrl: reader.result as string,
          width: 800,
          height: 800,
          sizeBytes: file.size,
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    };

    img.src = objectUrl;
  });
}
