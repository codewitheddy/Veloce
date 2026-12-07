/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Server-side Product Domain Types
 */

export interface ProductOptionValue {
  id?: string;
  name: string;
  position?: number;
}

export interface ProductOption {
  id?: string;
  name: string;
  position?: number;
  values: (string | ProductOptionValue)[];
}

export interface ProductVariant {
  id?: string;
  sku: string;
  attributes?: Record<string, string>;
  price?: number | null;
  priceOverride?: number | null;
  compareAtPrice?: number | null;
  stockQty?: number;
  active?: boolean;
  costPrice?: number | null;
  cost_price?: number | null;
  [key: string]: unknown;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  price: number;
  originalPrice?: number | null;
  original_price?: number | null;
  previousPrice?: number | null;
  stock: number;
  category: string;
  subcategoryId?: string | null;
  subcategory_id?: string | null;
  type?: string;
  status: 'Active' | 'Draft' | 'Archived' | 'Out of Stock' | string;
  imageUrl?: string;
  image_url?: string;
  images: string[];
  gallery_images?: string[];
  description?: string;
  shortDescription?: string;
  short_description?: string;
  tags?: string[] | string;
  material?: string;
  careInstructions?: string;
  care_instructions?: string;
  hasVariants: boolean;
  has_variants: boolean;
  options: ProductOption[];
  variants: ProductVariant[];
  variantMatrix: ProductVariant[];
  variant_matrix: ProductVariant[];
  variations?: unknown[];
  availableSizes?: string[];
  available_sizes?: string[];
  colorOptions?: string[];
  color_options?: string[];
  colorImages?: Record<string, string>;
  color_images?: Record<string, string>;
  hasSizeGuide: boolean;
  has_size_guide: boolean;
  sizeGuideType?: string | null;
  size_guide_type?: string | null;
  sizeGuide?: string;
  size_guide?: string;
  seoTitle?: string;
  seo_title?: string;
  seoDescription?: string;
  seo_description?: string;
  seoKeywords?: string;
  seo_keywords?: string;
  slug?: string;
  views?: number;
  costPrice?: number | null;
  cost_price?: number | null;
  cost_price_kes?: number | null;
  agreedCostPrice?: number | null;
  agreed_cost_price?: number | null;
  supplierId?: string | null;
  supplier_id?: string | null;
  supplierName?: string | null;
  supplier_name?: string | null;
  supplierSku?: string | null;
  supplier_sku?: string | null;
  leadTimeDays?: number | null;
  lead_time_days?: number | null;
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export type PublicProduct = Omit<Product,
  | 'costPrice' | 'cost_price' | 'cost_price_kes'
  | 'agreedCostPrice' | 'agreed_cost_price'
  | 'supplierId' | 'supplier_id'
  | 'supplierName' | 'supplier_name'
  | 'supplierSku' | 'supplier_sku'
  | 'leadTimeDays' | 'lead_time_days'
>;

export const PRODUCT_STATUS_LIST = ['Active', 'Inactive', 'Draft', 'Archived', 'Out of Stock'] as const;
