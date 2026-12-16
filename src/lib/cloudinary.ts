/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Image Upload & Storage Service (Self-Hosted Local Engine)
 * Cloudinary removed in favor of 100% self-hosted Sharp WebP storage in public/uploads/.
 * Preserves backwards compatibility with existing UI components.
 */

import { compressImageClientSide } from '../utils/imageUtils';
import { getStoredAuthToken } from '../utils/authTokens';

export interface CloudinaryUploadOptions {
  folder?: string;
  tags?: string[];
  publicId?: string;
  onProgress?: (progress: number) => void;
  allowLocalFallback?: boolean;
}

export interface CloudinaryUploadResult {
  success: boolean;
  url: string;
  secureUrl: string;
  publicId?: string;
  format?: string;
  width?: number;
  height?: number;
  bytes?: number;
  isCloudinary: boolean;
  error?: string;
}

export interface CloudinaryOptimizationOptions {
  width?: number;
  height?: number;
  quality?: 'auto' | 'auto:good' | 'auto:best' | 'auto:eco' | number;
  format?: 'auto' | 'webp' | 'avif' | 'jpg' | 'png';
  crop?: 'limit' | 'fill' | 'fit' | 'thumb' | 'scale';
  gravity?: 'auto' | 'center' | 'face';
}

/**
 * Check if a URL is hosted on Cloudinary (legacy check)
 */
export function isCloudinaryUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  return url.includes('cloudinary.com') || url.includes('res.cloudinary.com');
}

/**
 * Normalizes image delivery URLs to clean static local paths
 */
export function getOptimizedCloudinaryUrl(
  url: string,
  options: CloudinaryOptimizationOptions = {}
): string {
  if (!url || typeof url !== 'string') return url;

  // If local upload, strip any query parameters to ensure instant static asset serving from disk
  if (url.includes('/uploads/')) {
    return url.split('?')[0];
  }

  // If Unsplash, keep light dimensions
  if (url.includes('images.unsplash.com')) {
    const cleanUrl = url.split('?')[0];
    const width = options.width || 800;
    return `${cleanUrl}?auto=format&fit=crop&w=${width}&q=80`;
  }

  return url;
}

/**
 * Reports storage status. Cloudinary is explicitly disabled in favor of self-hosted storage.
 */
export async function checkCloudinaryStatus(): Promise<{
  configured: boolean;
  cloudName?: string;
  source: 'backend' | 'client_preset' | 'none' | 'local';
  message: string;
}> {
  return {
    configured: false,
    source: 'local',
    message: 'Self-hosted local WebP storage active (Cloudinary disabled).',
  };
}

/**
 * Upload an image (File or base64 data URL) directly to the local server (/api/upload).
 * 1. Pre-compresses image on the client canvas (max 1400px, WebP/JPEG) for fast transmission on mobile networks.
 * 2. Transmits payload to local server endpoint /api/upload.
 * 3. Server generates optimized WebP + 300x300 thumbnail and returns direct /uploads/ static URL.
 * 4. Zero external network calls or third-party CDN latency.
 */
export async function uploadImageToCloudinary(
  fileOrBase64: File | string,
  options: CloudinaryUploadOptions = {}
): Promise<CloudinaryUploadResult> {
  let base64Payload = '';
  let compressedWidth = 800;
  let compressedHeight = 800;
  let compressedBytes = 0;

  // 1. Pre-compress image client-side to ensure lightweight transmission over slow networks
  if (typeof fileOrBase64 === 'string') {
    base64Payload = fileOrBase64;
  } else {
    try {
      const compressed = await compressImageClientSide(fileOrBase64, 1400, 0.82);
      base64Payload = compressed.dataUrl;
      compressedWidth = compressed.width;
      compressedHeight = compressed.height;
      compressedBytes = compressed.sizeBytes;
    } catch (compErr) {
      console.warn('[Client Compression Fallback]:', compErr);
      base64Payload = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(fileOrBase64);
      });
    }
  }

  // 2. Transmit to local server endpoint (/api/upload)
  let uploadErrorMsg = 'Failed to upload image to server.';
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);

    const token = getStoredAuthToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-auth-token'] = token;
    }

    const response = await fetch('/api/upload', {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      signal: controller.signal,
      body: JSON.stringify({
        image: base64Payload,
        folder: options.folder || 'products',
        prefix: 'prod',
      }),
    });

    clearTimeout(timeoutId);

    const rawText = await response.text();
    let data: any = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = null;
    }

    if (response.ok && data?.success && typeof data?.url === 'string' && !data.url.startsWith('data:')) {
      return {
        success: true,
        url: data.url,
        secureUrl: data.url,
        format: data.format || 'webp',
        width: data.width || compressedWidth,
        height: data.height || compressedHeight,
        bytes: data.bytes || compressedBytes,
        isCloudinary: false,
      };
    }

    uploadErrorMsg =
      data?.error ||
      `Upload rejected by server (HTTP ${response.status}). Check server upload directory permissions.`;
    console.warn('[Upload Service] Server rejected upload:', response.status, uploadErrorMsg);
  } catch (err: any) {
    uploadErrorMsg =
      err?.name === 'AbortError'
        ? 'Upload timed out. Please try a smaller image or check your connection.'
        : err?.message || 'Network error while uploading image to server.';
    console.warn('[Local Server Upload Notice]:', uploadErrorMsg);
  }

  // 3. Optional local fallback only when explicitly requested
  if (options.allowLocalFallback) {
    return {
      success: true,
      url: base64Payload,
      secureUrl: base64Payload,
      width: compressedWidth,
      height: compressedHeight,
      bytes: compressedBytes,
      isCloudinary: false,
      error: uploadErrorMsg,
    };
  }

  return {
    success: false,
    url: '',
    secureUrl: '',
    width: compressedWidth,
    height: compressedHeight,
    bytes: compressedBytes,
    isCloudinary: false,
    error: uploadErrorMsg,
  };
}

// Aliases for modern naming
export const uploadImageLocal = uploadImageToCloudinary;
export const uploadImageAuto = uploadImageToCloudinary;
