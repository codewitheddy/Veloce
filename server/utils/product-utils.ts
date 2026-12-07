/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Server Product Utilities & Helpers
 */

import type { Product, PublicProduct } from '../types/product';

/**
 * Parses boolean inputs defensively across booleans, numbers (0/1), and string representations.
 */
export function parseBool(v: unknown, defaultValue = false): boolean {
  if (v === undefined || v === null) return defaultValue;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'yes') return true;
    if (s === 'false' || s === '0' || s === 'no') return false;
  }
  return defaultValue;
}

/**
 * Parses JSON arrays defensively. Accepts already parsed arrays, or string JSON arrays.
 */
export function parseJsonArray<T>(v: unknown, defaultValue: T[] = []): T[] {
  if (Array.isArray(v)) return v as T[];
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? (parsed as T[]) : defaultValue;
      } catch {
        return defaultValue;
      }
    }
    if (trimmed.length > 0) {
      return [trimmed as unknown as T];
    }
  }
  return defaultValue;
}

/**
 * Parses JSON objects defensively. Accepts already parsed objects, or string JSON objects.
 */
export function parseJsonObject<T extends Record<string, unknown> = Record<string, unknown>>(
  v: unknown,
  defaultValue: T = {} as T
): T {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v as T;
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? (parsed as T) : defaultValue;
      } catch {
        return defaultValue;
      }
    }
  }
  return defaultValue;
}

/**
 * Returns the first defined, non-null value from a list of candidates.
 */
export function pickFirst<T>(...values: (T | null | undefined)[]): T | undefined {
  for (const val of values) {
    if (val !== undefined && val !== null) return val;
  }
  return undefined;
}

/**
 * Deduplicates image URLs preserving first occurrence and stripping empties.
 */
export function dedupeUrls(urls: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of urls) {
    if (typeof u === 'string') {
      const trimmed = u.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
      }
    }
  }
  return out;
}

/**
 * Validates an image URL against permitted protocols, character lengths, and rejects data: URIs.
 */
export const isValidImageUrl = (url: unknown): boolean => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith('data:')) return false;
  if (/^javascript:/i.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/')) return true;
  return false;
};

/**
 * Basic server-side sanitization for product rich-text descriptions.
 * Strips script tags, style tags, javascript: protocols, and inline event handlers.
 */
export const sanitizeRichText = (html: unknown): string => {
  if (typeof html !== 'string') return '';
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/on\w+\s*=\s*(["'])[\s\S]*?\1/gi, '')
    .replace(/on\w+\s*=\s*[^>\s]+/gi, '')
    .replace(/href\s*=\s*(["'])\s*javascript:[\s\S]*?\1/gi, 'href="#"');
};

/**
 * Sanitizes category URL slugs down to strictly lowercase [a-z0-9-].
 */
export const sanitizeCategorySlug = (input: unknown, fallbackName?: string): string => {
  const raw = (typeof input === 'string' && input.trim())
    ? input
    : (typeof fallbackName === 'string' ? fallbackName : '');
  const clean = raw
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-')       // convert spaces and underscores to hyphens first
    .replace(/[^a-z0-9-]/g, '')    // strictly keep [a-z0-9-]
    .replace(/-+/g, '-')           // collapse consecutive hyphens
    .replace(/^-+|-+$/g, '');      // strip leading/trailing hyphens
  return clean || 'category';
};

/**
 * Checks whether setting a category parent would create a circular hierarchy loop.
 */
export const hasParentCycle = (
  catId: string,
  proposedParentId: string | null | undefined,
  allCategories: Array<{ id: string | number; parentId?: string | number | null }>
): boolean => {
  if (!proposedParentId) return false;
  const targetId = String(catId).trim();
  const parentIdStr = String(proposedParentId).trim();

  if (targetId === parentIdStr) return true; // Cannot be own parent

  let currentId: string | null = parentIdStr;
  const visited = new Set<string>();

  while (currentId) {
    if (currentId === targetId) {
      return true; // Cycle detected: proposedParent is a descendant of catId
    }
    if (visited.has(currentId)) {
      break;
    }
    visited.add(currentId);

    const parentCat = allCategories.find(c => String(c.id).trim() === currentId);
    currentId = parentCat && parentCat.parentId ? String(parentCat.parentId).trim() : null;
  }

  return false;
};

/**
 * Verifies that an entire category tree has zero circular dependency loops.
 */
export const detectTreeCycle = (
  categories: Array<{ id: string | number; parentId?: string | number | null }>
): boolean => {
  for (const cat of categories) {
    if (cat.parentId && hasParentCycle(String(cat.id), String(cat.parentId), categories)) {
      return true;
    }
  }
  return false;
};

/**
 * Strips internal financial and supplier fields before serving product data to public storefront visitors.
 */
export function toPublicProduct(product: Product): PublicProduct {
  const {
    costPrice: _cp,
    cost_price: _cp_snake,
    cost_price_kes: _cp_kes,
    agreedCostPrice: _acp,
    agreed_cost_price: _acp_snake,
    supplierId: _sid,
    supplier_id: _sid_snake,
    supplierName: _sname,
    supplier_name: _sname_snake,
    supplierSku: _ssku,
    supplier_sku: _ssku_snake,
    leadTimeDays: _ltd,
    lead_time_days: _ltd_snake,
    ...rest
  } = product;

  // Also strip costPrice from individual variant records if present
  if (Array.isArray(rest.variants)) {
    rest.variants = rest.variants.map(v => {
      if (!v || typeof v !== 'object') return v;
      const { costPrice: _vcp, cost_price: _vcp_snake, ...vRest } = v as Product['variants'][number];
      return vRest;
    });
  }

  if (Array.isArray(rest.variantMatrix)) {
    rest.variantMatrix = rest.variantMatrix.map(v => {
      if (!v || typeof v !== 'object') return v;
      const { costPrice: _vcp, cost_price: _vcp_snake, ...vRest } = v as Product['variantMatrix'][number];
      return vRest;
    });
    rest.variant_matrix = rest.variantMatrix;
  }

  return rest as PublicProduct;
}
