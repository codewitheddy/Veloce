/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Product In-Memory Caching and Normalization Service
 */

import { getMysqlProducts } from '../../src/lib/mysql-db';
import type { Product, ProductOption, ProductVariant } from '../types/product';
import {
  parseBool,
  parseJsonArray,
  parseJsonObject,
  pickFirst,
  dedupeUrls,
} from '../utils/product-utils';

// Primary cache maps keyed by canonical UUID with secondary index maps
const productsCacheById = new Map<string, Product>();
const productsBySlug = new Map<string, string>(); // slug -> id
const productsBySku = new Map<string, string>();   // sku -> id

let isCacheLoaded = false;
let cacheLoadPromise: Promise<Product[]> | null = null;

/**
 * Checks whether a product category/name represents apparel/clothing.
 */
function isApparelProduct(category: string, name: string): boolean {
  const combined = `${category} ${name}`.toLowerCase();
  return (
    combined.includes('apparel') ||
    combined.includes('clothing') ||
    combined.includes('shirt') ||
    combined.includes('dress') ||
    combined.includes('pant') ||
    combined.includes('trousers') ||
    combined.includes('jacket') ||
    combined.includes('coat') ||
    combined.includes('hoodie') ||
    combined.includes('sweater') ||
    combined.includes('fashion') ||
    combined.includes('wear') ||
    combined.includes('shoe') ||
    combined.includes('footwear') ||
    combined.includes('suit') ||
    combined.includes('jeans') ||
    combined.includes('skirt')
  );
}

/**
 * Canonical product normalizer. Executed once at load/mutation time so list endpoints
 * do not need to re-normalize thousands of products on every request.
 */
export function normalizeProduct(raw: unknown): Product {
  if (!raw || typeof raw !== 'object') {
    return {
      id: '',
      sku: '',
      name: '',
      price: 0,
      stock: 0,
      category: '',
      status: 'Active',
      images: [],
      hasVariants: false,
      has_variants: false,
      options: [],
      variants: [],
      variantMatrix: [],
      variant_matrix: [],
      hasSizeGuide: false,
      has_size_guide: false,
      sizeGuideType: null,
      size_guide_type: null,
    };
  }

  const p = raw as Record<string, any>;
  const pCat = String(p.category || '').toLowerCase();
  const pName = String(p.name || '').toLowerCase();
  const isFoodOrBeverage =
    pCat.includes('food') ||
    pCat.includes('beverage') ||
    pCat.includes('drink') ||
    pCat.includes('snack') ||
    pCat.includes('grocery') ||
    pName.includes('pepero');

  let opts: ProductOption[] = parseJsonArray<ProductOption>(p.options);
  const matrix: ProductVariant[] = parseJsonArray<ProductVariant>(p.variantMatrix || p.variant_matrix);
  const vars: ProductVariant[] = parseJsonArray<ProductVariant>(p.variants);
  const variations: any[] = parseJsonArray<any>(p.variations);
  let availSizes: string[] = parseJsonArray<string>(p.availableSizes || p.available_sizes);
  let colorOpts: string[] = parseJsonArray<string>(p.colorOptions || p.color_options);
  const colorImgs: Record<string, string> = parseJsonObject<Record<string, string>>(p.colorImages || p.color_images);

  if (isFoodOrBeverage) {
    availSizes = [];
    colorOpts = [];
  }

  const hasRealMatrix = matrix.length > 0 && matrix.some(v => v && v.attributes && Object.keys(v.attributes).length > 0);

  // Synthesize options from legacy variations if options are empty
  if (opts.length === 0 && variations.length > 0 && (!isFoodOrBeverage || hasRealMatrix)) {
    opts = variations
      .filter((v: any) => v && v.name && Array.isArray(v.options) && v.options.length > 0)
      .map((v: any, idx: number) => ({
        id: `opt-${idx}`,
        name: v.name,
        position: idx,
        values: v.options.map((val: any, vIdx: number) => ({
          id: `val-${idx}-${vIdx}`,
          name: typeof val === 'string' ? val : String(val.name || val),
          position: vIdx,
        })),
      }));
  }

  const explicitFalseVariants = (
    p.hasVariants === false ||
    p.has_variants === false ||
    p.hasVariants === 0 ||
    p.has_variants === 0 ||
    p.hasVariants === 'false' ||
    p.has_variants === 'false'
  );

  let hasVar = false;
  if (explicitFalseVariants || isFoodOrBeverage) {
    hasVar = hasRealMatrix;
  } else {
    hasVar = Boolean(
      hasRealMatrix ||
      opts.length > 0 ||
      matrix.length > 0 ||
      vars.length > 0 ||
      variations.some((v: any) => v && Array.isArray(v.options) && v.options.length > 0) ||
      parseBool(pickFirst(p.hasVariants, p.has_variants))
    );
  }

  if (!hasVar) {
    opts = [];
  }

  // Parse images defensively
  const rawImages = parseJsonArray<string>(p.images);
  const primaryImg = String(pickFirst(p.imageUrl, p.image_url, rawImages[0]) || '');
  const cleanImages = dedupeUrls([primaryImg, ...rawImages]);

  // Size guide handling: remove default 'custom_women' for non-apparel products
  const hasApparel = isApparelProduct(pCat, pName);
  const hasSizeGuide = !isFoodOrBeverage && parseBool(pickFirst(p.hasSizeGuide, p.has_size_guide));

  const rawSizeGuideType = pickFirst(p.sizeGuideType, p.size_guide_type);
  const sizeGuideType = isFoodOrBeverage
    ? null
    : (rawSizeGuideType
      ? String(rawSizeGuideType)
      : (hasApparel && hasSizeGuide ? 'custom_women' : null));

  const sizeGuide = isFoodOrBeverage ? '' : String(pickFirst(p.sizeGuide, p.size_guide) || '');

  const id = String(p.id || '').trim();
  const sku = String(p.sku || '').trim();
  const slug = String(p.slug || '').trim();

  const normalizedTags = Array.isArray(p.tags)
    ? p.tags.map((t: any) => String(t ?? '').trim()).filter(Boolean)
    : typeof p.tags === 'string' && p.tags.trim()
    ? (p.tags.trim().startsWith('[')
        ? parseJsonArray<any>(p.tags).map((t: any) => String(t ?? '').trim()).filter(Boolean)
        : p.tags.split(',').map((t: string) => t.trim()).filter(Boolean))
    : [];

  const normalized: Product = {
    ...p,
    id,
    sku,
    name: String(p.name || '').trim(),
    price: Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
    originalPrice: p.originalPrice !== undefined ? p.originalPrice : (p.original_price !== undefined ? p.original_price : p.previousPrice),
    original_price: p.original_price !== undefined ? p.original_price : (p.originalPrice !== undefined ? p.originalPrice : p.previousPrice),
    stock: Math.max(0, parseInt(String(p.stock ?? 0), 10) || 0),
    category: String(p.category || 'Uncategorized').trim(),
    subcategoryId: pickFirst(p.subcategoryId, p.subcategory_id) || null,
    subcategory_id: pickFirst(p.subcategory_id, p.subcategoryId) || null,
    status: p.status || 'Active',
    tags: normalizedTags,
    imageUrl: primaryImg || cleanImages[0] || '',
    image_url: primaryImg || cleanImages[0] || '',
    images: cleanImages,
    gallery_images: cleanImages,
    description: String(p.description || ''),
    hasVariants: hasVar,
    has_variants: hasVar,
    hasSizeGuide,
    has_size_guide: hasSizeGuide,
    sizeGuideType,
    size_guide_type: sizeGuideType,
    sizeGuide,
    size_guide: sizeGuide,
    material: p.material ? String(p.material) : '',
    careInstructions: p.careInstructions || p.care_instructions || '',
    care_instructions: p.care_instructions || p.careInstructions || '',
    options: opts,
    variantMatrix: matrix,
    variant_matrix: matrix,
    variants: vars,
    variations,
    availableSizes: availSizes,
    available_sizes: availSizes,
    colorOptions: colorOpts,
    color_options: colorOpts,
    colorImages: colorImgs,
    color_images: colorImgs,
    slug,
  };

  return normalized;
}

/**
 * Backwards-compatibility alias for normalizeProduct
 */
export const normalizeProductVariants = normalizeProduct;

/**
 * Backwards-compatibility stub for legacy callers.
 * Handlers now persist individual products atomically via saveMysqlProduct.
 */
export async function persistProductsCache(): Promise<void> {
  // Handlers now persist individual products directly via saveMysqlProduct.
}

/**
 * Sets a product in the in-memory cache, indexing it by ID, slug, and SKU.
 * Product is normalized immediately at mutation time.
 */
export function setCachedProduct(product: Product | unknown): Product {
  const normalized = normalizeProduct(product);
  if (!normalized.id) return normalized;

  productsCacheById.set(normalized.id, normalized);

  if (normalized.slug) {
    productsBySlug.set(normalized.slug.toLowerCase(), normalized.id);
  }
  if (normalized.sku) {
    productsBySku.set(normalized.sku.toLowerCase(), normalized.id);
  }

  return normalized;
}

/**
 * Retrieves a product from the in-memory cache by ID, slug, or SKU.
 */
export function getCachedProduct(idOrSlugOrSku: string): Product | undefined {
  if (!idOrSlugOrSku) return undefined;
  const key = String(idOrSlugOrSku).trim();
  const direct = productsCacheById.get(key);
  if (direct) return direct;

  const lowKey = key.toLowerCase();
  const idFromSlug = productsBySlug.get(lowKey);
  if (idFromSlug) {
    const p = productsCacheById.get(idFromSlug);
    if (p) return p;
  }

  const idFromSku = productsBySku.get(lowKey);
  if (idFromSku) {
    const p = productsCacheById.get(idFromSku);
    if (p) return p;
  }

  return undefined;
}

/**
 * Returns all cached products as an array.
 */
export function getAllCachedProducts(): Product[] {
  return Array.from(productsCacheById.values());
}

/**
 * Removes a product from the in-memory cache and its secondary indices.
 */
export function deleteCachedProduct(id: string): void {
  const p = productsCacheById.get(id);
  if (p) {
    if (p.slug) productsBySlug.delete(p.slug.toLowerCase());
    if (p.sku) productsBySku.delete(p.sku.toLowerCase());
    productsCacheById.delete(id);
  }
}

/**
 * Invalidation helper to clear the cache.
 */
export function invalidateProductCache(): void {
  productsCacheById.clear();
  productsBySlug.clear();
  productsBySku.clear();
  isCacheLoaded = false;
  cacheLoadPromise = null;
}

/**
 * Loads products from MySQL into the memory cache.
 * Normalizes all products once at load time, and shares a single in-flight Promise
 * to prevent duplicate concurrent queries on application startup.
 */
export async function loadProductsCache(): Promise<Product[]> {
  if (isCacheLoaded) {
    return getAllCachedProducts();
  }

  if (cacheLoadPromise) {
    return cacheLoadPromise;
  }

  cacheLoadPromise = (async () => {
    try {
      const rows = await getMysqlProducts();
      productsCacheById.clear();
      productsBySlug.clear();
      productsBySku.clear();

      for (const raw of rows) {
        setCachedProduct(raw);
      }

      isCacheLoaded = true;
      return getAllCachedProducts();
    } catch (err: unknown) {
      console.error('[ProductCache] Failed to load products from MySQL into cache:', err);
      return getAllCachedProducts();
    } finally {
      cacheLoadPromise = null;
    }
  })();

  return cacheLoadPromise;
}
