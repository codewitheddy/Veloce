import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { getCategoryType, dedupeUrls } from '../utils/productUtils';

// Retrieve API Base URL from environment variable or default to relative /api endpoint on current server
const getApiBaseUrl = (): string => {
  const envUrl = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env.VITE_API_BASE_URL : undefined;
  if (envUrl && typeof envUrl === 'string' && !envUrl.includes('127.0.0.1:8000') && !envUrl.includes('localhost:8000')) {
    return envUrl;
  }
  return '/api';
};

const API_BASE_URL = getApiBaseUrl();

// Create configured Axios instance with HttpOnly cookie credentials & CSRF protection
const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  withCredentials: true,
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Helper utilities for managing optional memory/fallback tokens
export const TOKEN_KEYS = {
  ACCESS: 'veloce_access_token',
  REFRESH: 'veloce_refresh_token',
};

import { getStoredAuthToken, clearAllStoredAuthTokens } from '../utils/authTokens';

export const getAccessToken = (): string | null => {
  return getStoredAuthToken() || null;
};

export const getRefreshToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('veloce_refresh_token') || localStorage.getItem('refresh_token') || null;
};

export const setAuthTokens = (access?: string, refresh?: string): void => {
  if (typeof window === 'undefined') return;
  try {
    if (access) {
      localStorage.setItem('veloce_auth_token', access);
      localStorage.setItem('access_token', access);
    }
    if (refresh) {
      localStorage.setItem('veloce_refresh_token', refresh);
      localStorage.setItem('refresh_token', refresh);
    }
  } catch {}
};

export const clearAuthTokens = (): void => {
  clearAllStoredAuthTokens();
};

// Request Interceptor: CSRF protection, credentials, and Authorization headers
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    config.withCredentials = true;
    const token = getStoredAuthToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Track token refresh state to prevent loop conditions
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: any) => void;
}> = [];

const processQueue = (error: AxiosError | null, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else if (token) {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

// Response Interceptor: Handle errors, auto refresh JWT via cookies, and standardize error formats
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Handle 401 Unauthorized errors and attempt cookie-based JWT token refresh
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      if (originalRequest.url?.includes('/auth/token/refresh/') || originalRequest.url?.includes('/auth/login/')) {
        clearAuthTokens();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refresh = getRefreshToken();
        if (!refresh) {
          clearAuthTokens();
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('veloce_require_admin_login', { detail: { reason: 'SESSION_EXPIRED' } }));
          }
          return Promise.reject(error);
        }

        const response = await axios.post(
          `${API_BASE_URL}/auth/token/refresh/`,
          { refresh },
          { withCredentials: true }
        );

        const { access, refresh: newRefresh } = response.data || {};
        if (access) {
          setAuthTokens(access, newRefresh || refresh);
        }
        processQueue(null, access || 'ok');
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError as AxiosError, null);
        clearAuthTokens();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('veloce_require_admin_login', { detail: { reason: 'REFRESH_FAILED' } }));
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Standardized log/notification handling for common HTTP errors
    if (error.response) {
      const { status, data } = error.response;
      switch (status) {
        case 400:
          console.warn('[API 400 Bad Request]:', data);
          break;
        case 403:
          console.warn('[API 403 Forbidden]: You do not have permission to perform this action.');
          break;
        case 404:
          console.warn('[API 404 Not Found]: The requested resource was not found.');
          break;
        case 500:
          console.error('[API 500 Server Error]: Internal server error on Django backend.');
          break;
        default:
          console.error(`[API ${status} Error]:`, data);
      }
    } else if (error.request) {
      console.warn('[API Network Warning]: Unable to connect to remote API server. Utilizing local fallback mode.');
    }

    return Promise.reject(error);
  }
);

// Typed API Helper Modules for Django Endpoints
export const mapBackendProductToFrontend = (item: any): any => {
  if (!item) return null;

  const rawImages = item.images || item.gallery_images;
  let parsedImages: string[] = [];
  if (Array.isArray(rawImages)) {
    parsedImages = rawImages.filter((img) => typeof img === 'string' && img.trim().length > 0);
  } else if (typeof rawImages === 'string' && rawImages.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(rawImages);
      if (Array.isArray(parsed)) {
        parsedImages = parsed.filter((img) => typeof img === 'string' && img.trim().length > 0);
      }
    } catch {
      parsedImages = rawImages.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
  } else if (typeof rawImages === 'string' && rawImages.trim()) {
    parsedImages = [rawImages.trim()];
  }

  const primaryImg = item.image_url || item.imageUrl || parsedImages[0] || 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&q=80&w=600';
  parsedImages = dedupeUrls([primaryImg, ...parsedImages]);

  const parseJsonArray = (val: any) => {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string' && val.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const parseJsonObject = (val: any) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) return val;
    if (typeof val === 'string' && val.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(val);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return {};
      }
    }
    return {};
  };

  const catType = getCategoryType(item.category || '');
  const isFoodOrBeverage = catType === 'food' || String(item.name || '').toLowerCase().includes('pepero');

  let parsedOpts = parseJsonArray(item.options);
  const parsedColorImgs = parseJsonObject(item.colorImages || item.color_images);
  const parsedVariations = parseJsonArray(item.variations);
  const parsedMatrix = parseJsonArray(item.variantMatrix || item.variant_matrix || item.variants);
  const parsedVars = parseJsonArray(item.variants || item.variantMatrix || item.variant_matrix);
  let parsedAvailableSizes = parseJsonArray(item.availableSizes || item.available_sizes);
  let parsedColorOptions = parseJsonArray(item.colorOptions || item.color_options);

  if (isFoodOrBeverage) {
    parsedAvailableSizes = [];
    parsedColorOptions = [];
  }

  if (parsedOpts.length === 0 && parsedVariations.length > 0 && (!isFoodOrBeverage || parsedMatrix.length > 0)) {
    parsedOpts = parsedVariations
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

  const explicitFalse = Boolean(
    item.has_variants === false ||
    item.hasVariants === false ||
    item.has_variants === 0 ||
    item.hasVariants === 0 ||
    item.has_variants === 'false' ||
    item.hasVariants === 'false'
  );

  const hasRealMatrix = parsedMatrix.length > 0 && parsedMatrix.some((v: any) => v && v.attributes && Object.keys(v.attributes).length > 0);

  let hasVarComputed = false;
  if (explicitFalse) {
    hasVarComputed = hasRealMatrix;
  } else if (isFoodOrBeverage) {
    hasVarComputed = hasRealMatrix;
  } else {
    hasVarComputed = Boolean(
      hasRealMatrix ||
      parsedOpts.length > 0 ||
      parsedVars.length > 0 ||
      parsedVariations.some((v: any) => v && Array.isArray(v.options) && v.options.length > 0) ||
      item.has_variants === true ||
      item.hasVariants === true ||
      item.has_variants === 1 ||
      item.hasVariants === 1 ||
      item.has_variants === 'true' ||
      item.hasVariants === 'true'
    );
  }

  if (!hasVarComputed) {
    parsedOpts = [];
  }

  return {
    ...item,
    id: String(item.id || ''),
    sku: item.sku || '',
    name: item.name || 'Untitled Product',
    slug: item.slug || (item.name ? item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : ''),
    description: item.description || '',
    shortDescription: item.short_description || item.shortDescription || '',
    detailedDescription: item.detailed_description || item.detailedDescription || item.description || '',
    price: typeof item.price === 'string' ? parseFloat(item.price) : Number(item.price || 0),
    basePrice: item.basePrice || (item.original_price && Number(item.original_price) > Number(item.price) ? Number(item.original_price) : (typeof item.price === 'string' ? parseFloat(item.price) : Number(item.price || 0))),
    salePrice: (item.salePrice !== undefined && item.salePrice !== null && (item.salePrice as any) !== '' && Number(item.salePrice) > 0 && Number(item.salePrice) < Number(item.basePrice || item.price))
      ? Number(item.salePrice)
      : (item.original_price && Number(item.original_price) > Number(item.price))
      ? Number(item.price)
      : null,
    costPrice: item.costPrice !== undefined && item.costPrice !== null && item.costPrice !== ''
      ? (typeof item.costPrice === 'string' ? parseFloat(item.costPrice) : Number(item.costPrice))
      : (item.cost_price !== undefined && item.cost_price !== null && item.cost_price !== ''
        ? (typeof item.cost_price === 'string' ? parseFloat(item.cost_price) : Number(item.cost_price))
        : (item.agreedCostPrice !== undefined && item.agreedCostPrice !== null && item.agreedCostPrice !== ''
          ? Number(item.agreedCostPrice)
          : (item.agreed_cost_price !== undefined && item.agreed_cost_price !== null && item.agreed_cost_price !== ''
            ? Number(item.agreed_cost_price)
            : undefined))),
    cost_price: item.costPrice !== undefined && item.costPrice !== null && item.costPrice !== ''
      ? (typeof item.costPrice === 'string' ? parseFloat(item.costPrice) : Number(item.costPrice))
      : (item.cost_price !== undefined && item.cost_price !== null && item.cost_price !== ''
        ? (typeof item.cost_price === 'string' ? parseFloat(item.cost_price) : Number(item.cost_price))
        : (item.agreedCostPrice !== undefined && item.agreedCostPrice !== null && item.agreedCostPrice !== ''
          ? Number(item.agreedCostPrice)
          : (item.agreed_cost_price !== undefined && item.agreed_cost_price !== null && item.agreed_cost_price !== ''
            ? Number(item.agreed_cost_price)
            : undefined))),
    previousPrice: (item.original_price || item.originalPrice || item.compareAtPrice || item.compare_at_price || item.previousPrice || item.previous_price) !== undefined
      ? Number(item.original_price ?? item.originalPrice ?? item.compareAtPrice ?? item.compare_at_price ?? item.previousPrice ?? item.previous_price)
      : undefined,
    previous_price: (item.original_price || item.originalPrice || item.compareAtPrice || item.compare_at_price || item.previousPrice || item.previous_price) !== undefined
      ? Number(item.original_price ?? item.originalPrice ?? item.compareAtPrice ?? item.compare_at_price ?? item.previousPrice ?? item.previous_price)
      : null,
    originalPrice: (item.original_price || item.originalPrice || item.compareAtPrice || item.compare_at_price || item.previousPrice || item.previous_price) !== undefined
      ? Number(item.original_price ?? item.originalPrice ?? item.compareAtPrice ?? item.compare_at_price ?? item.previousPrice ?? item.previous_price)
      : undefined,
    original_price: (item.original_price || item.originalPrice || item.compareAtPrice || item.compare_at_price || item.previousPrice || item.previous_price) !== undefined
      ? Number(item.original_price ?? item.originalPrice ?? item.compareAtPrice ?? item.compare_at_price ?? item.previousPrice ?? item.previous_price)
      : null,
    compareAtPrice: (item.compareAtPrice || item.compare_at_price || item.original_price || item.originalPrice || item.previousPrice || item.previous_price) !== undefined
      ? Number(item.compareAtPrice ?? item.compare_at_price ?? item.original_price ?? item.originalPrice ?? item.previousPrice ?? item.previous_price)
      : null,
    compare_at_price: (item.compareAtPrice || item.compare_at_price || item.original_price || item.originalPrice || item.previousPrice || item.previous_price) !== undefined
      ? Number(item.compareAtPrice ?? item.compare_at_price ?? item.original_price ?? item.originalPrice ?? item.previousPrice ?? item.previous_price)
      : null,
    category: item.category || 'General',
    brand: item.brand || '',
    countryOfOrigin: item.country_of_origin || item.countryOfOrigin || '',
    country_of_origin: item.country_of_origin || item.countryOfOrigin || '',
    tags: (() => {
      if (Array.isArray(item.tags)) {
        return item.tags.map((t: any) => String(t ?? '').trim()).filter(Boolean);
      }
      if (typeof item.tags === 'string' && item.tags.trim()) {
        const trimmed = item.tags.trim();
        if (trimmed.startsWith('[')) {
          return parseJsonArray(trimmed).map((t: any) => String(t ?? '').trim()).filter(Boolean);
        }
        return trimmed.split(',').map((t: string) => t.trim()).filter(Boolean);
      }
      return ['Catalog'];
    })(),
    type: item.type || 'physical',
    imageUrl: primaryImg,
    images: parsedImages,
    stock: item.stock !== undefined && item.stock !== null ? (Number(item.stock) || 0) : 10,
    lowStockThreshold: item.low_stock_threshold || item.lowStockThreshold || 5,
    rating: item.rating !== undefined && item.rating !== null ? (Number(item.rating) || 0) : 0,
    reviewsCount: Number(item.reviewsCount ?? (Array.isArray(item.reviews) ? item.reviews.length : 0)) || 0,
    reviews: Array.isArray(item.reviews) ? item.reviews : [],
    features: Array.isArray(item.features)
      ? item.features
      : (typeof item.features === 'string' && item.features.trim().startsWith('[')
        ? parseJsonArray(item.features)
        : (typeof item.features === 'string' && item.features.trim() ? item.features.split('\n').map((s: string) => s.trim()).filter(Boolean) : [])),
    status: item.status || 'Active',
    isFeatured: Boolean(item.isFeatured === true || item.is_featured === true || item.isFeatured === 1 || item.is_featured === 1 || item.isFeatured === '1' || item.is_featured === '1'),
    is_featured: Boolean(item.isFeatured === true || item.is_featured === true || item.isFeatured === 1 || item.is_featured === 1 || item.isFeatured === '1' || item.is_featured === '1'),
    hasVariants: hasVarComputed,
    has_variants: hasVarComputed,
    hasSizeGuide: (() => {
      if (isFoodOrBeverage) return false;
      const explicitFalse =
        item.hasSizeGuide === false ||
        item.has_size_guide === false ||
        item.hasSizeGuide === 0 ||
        item.has_size_guide === 0 ||
        item.hasSizeGuide === 'false' ||
        item.has_size_guide === 'false' ||
        item.hasSizeGuide === '0' ||
        item.has_size_guide === '0';
      if (explicitFalse) return false;
      return Boolean(
        item.hasSizeGuide === true ||
        item.has_size_guide === true ||
        item.hasSizeGuide === 1 ||
        item.has_size_guide === 1 ||
        item.hasSizeGuide === '1' ||
        item.has_size_guide === '1'
      );
    })(),
    has_size_guide: (() => {
      if (isFoodOrBeverage) return false;
      const explicitFalse =
        item.hasSizeGuide === false ||
        item.has_size_guide === false ||
        item.hasSizeGuide === 0 ||
        item.has_size_guide === 0 ||
        item.hasSizeGuide === 'false' ||
        item.has_size_guide === 'false' ||
        item.hasSizeGuide === '0' ||
        item.has_size_guide === '0';
      if (explicitFalse) return false;
      return Boolean(
        item.hasSizeGuide === true ||
        item.has_size_guide === true ||
        item.hasSizeGuide === 1 ||
        item.has_size_guide === 1 ||
        item.hasSizeGuide === '1' ||
        item.has_size_guide === '1'
      );
    })(),
    sizeGuideType: isFoodOrBeverage ? undefined : (item.sizeGuideType || item.size_guide_type || 'custom_women'),
    size_guide_type: isFoodOrBeverage ? undefined : (item.sizeGuideType || item.size_guide_type || 'custom_women'),
    sizeGuide: isFoodOrBeverage ? '' : (item.sizeGuide || item.size_guide || ''),
    size_guide: isFoodOrBeverage ? '' : (item.sizeGuide || item.size_guide || ''),
    material: item.material || '',
    careInstructions: item.careInstructions || item.care_instructions || '',
    care_instructions: item.careInstructions || item.care_instructions || '',
    options: parsedOpts,
    colorImages: parsedColorImgs,
    color_images: parsedColorImgs,
    variations: parsedVariations,
    variantMatrix: parsedMatrix,
    variant_matrix: parsedMatrix,
    variants: parsedVars,
    availableSizes: parsedAvailableSizes,
    available_sizes: parsedAvailableSizes,
    colorOptions: parsedColorOptions,
    color_options: parsedColorOptions,
    unitMeasurement: item.unit_measurement || item.unitMeasurement || '',
    unitValue: item.unit_value !== undefined ? item.unit_value : item.unitValue,
    weight: item.weight || '',
    length: item.length || '',
  };
};

export const fetchProducts = async (params?: { 
  status?: string; 
  category?: string; 
  search?: string; 
  type?: string; 
  on_sale?: boolean | string;
  onSale?: boolean | string;
  min_price?: number;
  max_price?: number;
  all?: boolean | string;
  page?: number;
  limit?: number;
  page_size?: number;
}): Promise<any[]> => {
  const effectiveParams: Record<string, any> = { ...(params || {}) };
  if (
    effectiveParams.all === undefined &&
    effectiveParams.page === undefined &&
    effectiveParams.limit === undefined &&
    effectiveParams.page_size === undefined
  ) {
    effectiveParams.all = 'true';
  }
  const response = await api.get('/products/', { params: effectiveParams });
  const rawData = response.data;
  const items = Array.isArray(rawData) ? rawData : (rawData && Array.isArray(rawData.results) ? rawData.results : []);
  const mapped: any[] = [];
  for (const item of items) {
    try {
      const normalized = mapBackendProductToFrontend(item);
      if (normalized && normalized.id) {
        mapped.push(normalized);
      }
    } catch (mapErr) {
      console.warn('[fetchProducts] Skipping malformed product record:', item?.id, mapErr);
    }
  }
  return mapped;
};

export const authService = {
  login: async (credentials: { username?: string; email?: string; password?: string }) => {
    const response = await api.post('/auth/login/', credentials);
    return response.data;
  },

  superuserLogin: async (credentials: { username: string; password: string }) => {
    const response = await api.post('/auth/superuser-login/', credentials);
    return response.data;
  },

  register: async (userData: { username: string; email: string; password?: string; first_name?: string; last_name?: string; phone?: string }) => {
    const response = await api.post('/auth/register/', userData);
    return response.data;
  },

  verifyOtp: async (payload: { email: string; otp: string }) => {
    const response = await api.post('/auth/verify-otp/', payload);
    return response.data;
  },

  resendOtp: async (payload: { email: string }) => {
    const response = await api.post('/auth/resend-otp/', payload);
    return response.data;
  },

  getAuditFlaggedDuplicates: async () => {
    const response = await api.get('/admin/audit-flagged-duplicates/');
    return response.data;
  },

  refreshToken: async (refresh?: string) => {
    const response = await api.post('/auth/token/refresh/', refresh ? { refresh } : {});
    return response.data;
  },

  logout: async () => {
    try {
      await api.post('/auth/logout/');
    } catch {}
    clearAuthTokens();
  },

  getMe: async () => {
    const response = await api.get('/users/me/');
    return response.data;
  },

  updateProfile: async (profileData: any) => {
    const response = await api.put('/users/me/', profileData);
    return response.data;
  }
};

export const productService = {
  getProducts: async (params?: { 
    status?: string; 
    category?: string; 
    search?: string; 
    type?: string; 
    on_sale?: boolean | string;
    onSale?: boolean | string;
  }) => {
    const response = await api.get('/products/', { params });
    return response.data;
  },

  fetchProducts: async (params?: { 
    status?: string; 
    category?: string; 
    search?: string; 
    type?: string; 
    on_sale?: boolean | string;
    onSale?: boolean | string;
  }): Promise<any[]> => {
    return fetchProducts(params);
  },

  getProductById: async (id: string) => {
    const response = await api.get(`/products/${id}/`);
    return response.data;
  },

  createProduct: async (productData: any) => {
    const costVal = productData.costPrice !== undefined && productData.costPrice !== null && productData.costPrice !== ''
      ? Number(productData.costPrice)
      : productData.cost_price !== undefined && productData.cost_price !== null && productData.cost_price !== ''
      ? Number(productData.cost_price)
      : null;

    const originalPriceVal = productData.previousPrice !== undefined && productData.previousPrice !== null
      ? Number(productData.previousPrice)
      : productData.originalPrice !== undefined && productData.originalPrice !== null
      ? Number(productData.originalPrice)
      : productData.original_price !== undefined && productData.original_price !== null
      ? Number(productData.original_price)
      : productData.basePrice && productData.price && Number(productData.basePrice) > Number(productData.price)
      ? Number(productData.basePrice)
      : null;

    const rawImagesList = Array.isArray(productData.images) && productData.images.length > 0
      ? productData.images
      : (productData.imageUrl || productData.image_url ? [productData.imageUrl || productData.image_url] : []);

    const primaryImg = productData.imageUrl || productData.image_url || rawImagesList[0] || '';
    const finalImagesList = dedupeUrls([primaryImg, ...rawImagesList]);

    const payload = {
      id: productData.id,
      sku: productData.sku,
      name: productData.name,
      brand: productData.brand || '',
      countryOfOrigin: productData.countryOfOrigin || productData.country_of_origin || '',
      country_of_origin: productData.country_of_origin || productData.countryOfOrigin || '',
      description: productData.description || '',
      shortDescription: productData.shortDescription || productData.short_description || '',
      detailedDescription: productData.detailedDescription || productData.detailed_description || productData.description || '',
      features: Array.isArray(productData.features) ? productData.features : [],
      specifications: productData.specifications || (Array.isArray(productData.specs) ? productData.specs.map((s: any) => ({ key: s.label, value: s.value })) : []),
      whatsInTheBox: productData.whatsInTheBox || '',
      price: productData.price,
      original_price: originalPriceVal,
      previousPrice: originalPriceVal,
      cost_price: costVal,
      costPrice: costVal,
      category: productData.category || 'General',
      type: productData.type || 'physical',
      status: productData.status || 'Active',
      isFeatured: Boolean(productData.isFeatured ?? productData.is_featured),
      is_featured: Boolean(productData.isFeatured ?? productData.is_featured),
      image_url: primaryImg,
      imageUrl: primaryImg,
      images: finalImagesList,
      gallery_images: finalImagesList,
      stock: productData.stock !== undefined ? productData.stock : 10,
      low_stock_threshold: productData.lowStockThreshold || productData.low_stock_threshold || 5,
      tags: Array.isArray(productData.tags) ? productData.tags.join(', ') : (productData.tags || ''),
      has_variants: productData.hasVariants !== undefined ? productData.hasVariants : productData.has_variants,
      options: productData.options || [],
      color_images: productData.colorImages || productData.color_images || {},
      colorImages: productData.colorImages || productData.color_images || {},
      variations: productData.variations || [],
      variant_matrix: productData.variantMatrix || productData.variant_matrix || productData.variants || [],
      variants: productData.variants || productData.variantMatrix || productData.variant_matrix || [],
      unit_measurement: productData.unitMeasurement || productData.unit_measurement || '',
      unit_value: productData.unitValue !== undefined ? productData.unitValue : productData.unit_value,
      weight: productData.weight || '',
      length: productData.length || '',
    };
    const response = await api.post('/products/', payload);
    return response.data;
  },

  updateProduct: async (id: string, productData: any) => {
    const costVal = productData.costPrice !== undefined && productData.costPrice !== null && productData.costPrice !== ''
      ? Number(productData.costPrice)
      : productData.cost_price !== undefined && productData.cost_price !== null && productData.cost_price !== ''
      ? Number(productData.cost_price)
      : undefined;

    const originalPriceVal = productData.previousPrice !== undefined && productData.previousPrice !== null
      ? Number(productData.previousPrice)
      : productData.originalPrice !== undefined && productData.originalPrice !== null
      ? Number(productData.originalPrice)
      : productData.original_price !== undefined && productData.original_price !== null
      ? Number(productData.original_price)
      : productData.basePrice && productData.price && Number(productData.basePrice) > Number(productData.price)
      ? Number(productData.basePrice)
      : undefined;

    const imagesVal = productData.images !== undefined
      ? (Array.isArray(productData.images) ? productData.images : (typeof productData.images === 'string' ? [productData.images] : []))
      : undefined;

    const primaryImg = productData.imageUrl || productData.image_url || (imagesVal && imagesVal[0]);
    const finalImagesVal = imagesVal !== undefined ? dedupeUrls([primaryImg, ...imagesVal]) : undefined;

    const payload = {
      ...productData,
      ...(costVal !== undefined ? { cost_price: costVal, costPrice: costVal } : {}),
      ...(originalPriceVal !== undefined ? { original_price: originalPriceVal, previousPrice: originalPriceVal } : {}),
      ...(finalImagesVal !== undefined ? { images: finalImagesVal, gallery_images: finalImagesVal } : {}),
      ...(primaryImg !== undefined ? { image_url: primaryImg, imageUrl: primaryImg } : {}),
      ...((productData.isFeatured !== undefined || productData.is_featured !== undefined)
        ? {
            isFeatured: Boolean(productData.isFeatured ?? productData.is_featured),
            is_featured: Boolean(productData.isFeatured ?? productData.is_featured),
          }
        : {}),
      options: productData.options !== undefined ? productData.options : undefined,
      color_images: productData.colorImages || productData.color_images || undefined,
      colorImages: productData.colorImages || productData.color_images || undefined,
      variant_matrix: productData.variantMatrix || productData.variant_matrix || productData.variants || [],
      variants: productData.variants || productData.variantMatrix || productData.variant_matrix || [],
      unit_measurement: productData.unitMeasurement || productData.unit_measurement || '',
      unit_value: productData.unitValue !== undefined ? productData.unitValue : productData.unit_value,
      has_variants: productData.hasVariants !== undefined ? productData.hasVariants : productData.has_variants,
    };
    const response = await api.put(`/products/${id}/`, payload);
    return response.data;
  },

  deleteProduct: async (id: string) => {
    const response = await api.delete(`/products/${id}/`);
    return response.data;
  },

  bulkAction: async (payload: {
    product_ids: string[];
    action: 'archive' | 'delete' | 'update_status';
    status?: 'Active' | 'Inactive' | 'Draft' | 'Archived';
  }) => {
    const response = await api.post('/products/bulk_action/', payload);
    return response.data;
  },

  bulkImportProducts: async (items: any[], mode: 'create_new' | 'update_existing' = 'create_new') => {
    const response = await api.post('/products/bulk_import', { items, mode });
    return response.data;
  },
};

export const categoriesApi = {
  getCategories: async () => {
    // 1. Try products categories endpoint
    try {
      const res = await api.get('/products/categories/', { validateStatus: () => true });
      if (res.status === 200 && res.data) {
        const data = res.data;
        if (Array.isArray(data)) return data;
        if (Array.isArray(data.results)) return data.results;
        if (Array.isArray(data.categories)) return data.categories;
      }
    } catch {}

    // 2. Try categories endpoint fallback
    try {
      const res2 = await api.get('/categories/', { validateStatus: () => true });
      if (res2.status === 200 && res2.data) {
        const data = res2.data;
        if (Array.isArray(data)) return data;
        if (Array.isArray(data.results)) return data.results;
        if (Array.isArray(data.categories)) return data.categories;
      }
    } catch {}

    return null;
  },

  createCategory: async (categoryData: any) => {
    const payload = {
      id: categoryData.id,
      name: categoryData.name,
      slug: categoryData.slug,
      parentId: categoryData.parentId || null,
      parent_id: categoryData.parentId || null,
      description: categoryData.description || '',
      imageUrl: categoryData.imageUrl || '',
      image_url: categoryData.imageUrl || '',
      status: categoryData.status || 'Active',
      displayOrder: categoryData.displayOrder || 0,
      display_order: categoryData.displayOrder || 0,
      previousSlugs: categoryData.previousSlugs || [],
      previous_slugs: categoryData.previousSlugs || [],
    };

    try {
      const res = await api.post('/products/categories/', payload, { validateStatus: () => true });
      if (res.status === 200 || res.status === 201) return res.data;
    } catch {}

    return { message: 'Category created locally', category: categoryData };
  },

  updateCategory: async (id: string, categoryData: any) => {
    const payload = {
      name: categoryData.name,
      slug: categoryData.slug,
      parentId: categoryData.parentId || null,
      parent_id: categoryData.parentId || null,
      description: categoryData.description || '',
      imageUrl: categoryData.imageUrl || '',
      image_url: categoryData.imageUrl || '',
      status: categoryData.status || 'Active',
      displayOrder: categoryData.displayOrder || 0,
      display_order: categoryData.displayOrder || 0,
      previousSlugs: categoryData.previousSlugs || [],
      previous_slugs: categoryData.previousSlugs || [],
    };

    try {
      const res = await api.put(`/products/categories/${id}/`, payload, { validateStatus: () => true });
      if (res.status === 200) return res.data;
    } catch {}

    return { message: 'Category updated locally', category: categoryData };
  },

  deleteCategory: async (id: string) => {
    try {
      const res = await api.delete(`/products/categories/${id}/`, { validateStatus: () => true });
      if (res.status === 200) return res.data;
    } catch {}

    return { message: 'Category deleted' };
  },

  bulkSyncCategories: async (categories: any[]) => {
    try {
      const res = await api.post('/products/categories/bulk_sync/', categories, { validateStatus: () => true });
      if (res.status === 200) return res.data;
    } catch {}

    return { message: 'Categories synced', categories };
  },

  bulkAction: async (payload: {
    category_ids?: string[];
    ids?: string[];
    category_names?: string[];
    category_slugs?: string[];
    action: string;
    status?: string;
    target_parent_id?: string | null;
    resolution_mode?: 'reassign' | 'cascade';
  }) => {
    try {
      const res = await api.post('/products/categories/bulk_action/', payload, { validateStatus: () => true });
      if (res.status === 200) return res.data;
    } catch {}

    try {
      const res2 = await api.post('/categories/bulk_action/', payload, { validateStatus: () => true });
      if (res2.status === 200) return res2.data;
    } catch {}

    return { success: true, message: 'Bulk action completed' };
  },
};

export const pushOrderToBackend = async (orderData: any) => {
  const payload = {
    id: orderData.id || undefined,
    customerName: (orderData.customerName || orderData.customer_name || 'Customer').trim(),
    customer_name: (orderData.customerName || orderData.customer_name || 'Customer').trim(),
    customerEmail: (orderData.customerEmail || orderData.customer_email || orderData.email || '').trim(),
    customer_email: (orderData.customerEmail || orderData.customer_email || orderData.email || '').trim(),
    email: (orderData.customerEmail || orderData.customer_email || orderData.email || '').trim(),
    customerPhone: (orderData.phone || orderData.customerPhone || orderData.customer_phone || orderData.pickupContactPhone || '').trim(),
    customer_phone: (orderData.phone || orderData.customerPhone || orderData.customer_phone || orderData.pickupContactPhone || '').trim(),
    phone: (orderData.phone || orderData.customerPhone || orderData.customer_phone || orderData.pickupContactPhone || '').trim(),
    subtotal: typeof orderData.subtotal === 'number' ? orderData.subtotal : parseFloat(orderData.subtotal || '0'),
    discount: typeof (orderData.discountAmount ?? orderData.discount) === 'number' ? (orderData.discountAmount ?? orderData.discount) : parseFloat(orderData.discountAmount || orderData.discount || '0'),
    shippingFee: typeof (orderData.shippingFee ?? orderData.shipping_fee) === 'number' ? (orderData.shippingFee ?? orderData.shipping_fee) : parseFloat(orderData.shippingFee || orderData.shipping_fee || '0'),
    shipping_fee: typeof (orderData.shippingFee ?? orderData.shipping_fee) === 'number' ? (orderData.shippingFee ?? orderData.shipping_fee) : parseFloat(orderData.shippingFee || orderData.shipping_fee || '0'),
    tax_amount: typeof (orderData.taxTotal ?? orderData.tax) === 'number' ? (orderData.taxTotal ?? orderData.tax) : parseFloat(orderData.taxTotal || orderData.tax || '0'),
    total: typeof orderData.total === 'number' ? orderData.total : parseFloat(orderData.total || '0'),
    status: orderData.status === 'completed' ? 'Processing' : (orderData.status ? orderData.status.charAt(0).toUpperCase() + orderData.status.slice(1) : 'Pending'),
    checkout_channel: orderData.checkoutChannel || orderData.checkout_channel || (orderData.checkoutMode === 'whatsapp' || orderData.paymentMethod === 'whatsapp' ? 'whatsapp' : 'web'),
    payment_method: orderData.paymentMethod === 'cod' ? 'Cash on Delivery' : (orderData.paymentMethod === 'whatsapp' ? 'M-PESA' : (orderData.paymentMethod || orderData.payment_method || 'M-PESA')),
    paymentMethod: orderData.paymentMethod === 'cod' ? 'cod' : (orderData.paymentMethod === 'whatsapp' ? 'whatsapp' : (orderData.paymentMethod || orderData.payment_method || 'M-PESA')),
    payment_reference: orderData.paymentReference || orderData.stkRef || orderData.mpesaReceipt || orderData.payment_reference || '',
    paymentReference: orderData.paymentReference || orderData.stkRef || orderData.mpesaReceipt || orderData.payment_reference || '',
    mpesaPhone: orderData.mpesaPhone || orderData.phone || orderData.customerPhone || '',
    shipping_address: orderData.shippingAddress || orderData.shipping_address || (orderData.fulfillmentType === 'pickup' ? `Self-Pickup: ${orderData.pickupLocation || 'Main Hub'}` : ''),
    shippingAddress: orderData.shippingAddress || orderData.shipping_address || (orderData.fulfillmentType === 'pickup' ? `Self-Pickup: ${orderData.pickupLocation || 'Main Hub'}` : ''),
    affiliate_code: orderData.couponCode || orderData.affiliate_code || '',
    couponCode: orderData.couponCode || orderData.affiliate_code || '',
    notes: orderData.notes || orderData.customNote || (orderData.fulfillmentType === 'pickup' ? `Fulfillment: Self-Pickup at ${orderData.pickupLocation || 'Station'}. Ready time: ${orderData.pickupEstimatedTime || 'Same Day'}. Collector Phone: ${orderData.pickupContactPhone || orderData.phone || ''}` : ''),
    customNote: orderData.notes || orderData.customNote || '',
    items: Array.isArray(orderData.items)
      ? orderData.items.map((item: any) => ({
          id: item.productId || item.product_id || item.product?.id || item.id || '',
          productId: item.productId || item.product_id || item.product?.id || item.id || '',
          name: item.name || item.product_name || item.product?.name || 'Product',
          product_name: item.name || item.product_name || item.product?.name || 'Product',
          sku: item.sku || item.product_sku || item.productId || '',
          product_sku: item.product_sku || item.sku || item.productId || '',
          quantity: Number(item.quantity || 1),
          price: typeof item.price === 'number' ? item.price : parseFloat(item.unit_price || item.price || '0'),
          unit_price: typeof item.price === 'number' ? item.price : parseFloat(item.unit_price || item.price || '0'),
          selectedVariations: item.selectedVariations || item.selected_variations || {},
          selected_variations: item.selectedVariations || item.selected_variations || {},
        }))
      : [],
  };

  const response = await api.post('/orders/', payload);
  return response.data;
};

export const orderService = {
  getOrders: async (params?: any) => {
    const response = await api.get('/orders/', { params });
    return response.data;
  },

  createOrder: async (orderData: any) => {
    return pushOrderToBackend(orderData);
  },

  syncOrders: async (orders: any[]) => {
    const response = await api.post('/orders/sync', { orders });
    return response.data;
  },

  pushOrderToBackend,
};

export const cartService = {
  getCart: async (userId?: string) => {
    const response = await api.get('/cart', { params: { userId } });
    return response.data;
  },

  syncCart: async (items: any[], userId?: string) => {
    const response = await api.post('/cart/sync', { items, userId });
    return response.data;
  },

  saveCart: async (items: any[], userId?: string) => {
    const response = await api.post('/cart', { items, userId });
    return response.data;
  },

  clearCart: async (userId?: string) => {
    const response = await api.delete('/cart', { params: { userId } });
    return response.data;
  },
};

export const inventoryService = {
  getInventory: async () => {
    const response = await api.get('/inventory');
    return response.data;
  },

  syncInventory: async (inventoryData: Array<{ id: string; stock: number; status?: string }>) => {
    const response = await api.post('/inventory/sync', { inventory: inventoryData });
    return response.data;
  },

  updateStock: async (productId: string, stock: number) => {
    const response = await api.post('/inventory/sync', {
      inventory: [{ id: productId, stock }],
    });
    return response.data;
  },
};

export const stateSyncService = {
  syncStateToBackend: async (payload: {
    cart?: any[];
    orders?: any[];
    inventory?: any[];
    products?: any[];
  }) => {
    const response = await api.post('/state/sync-push', payload);
    return response.data;
  },

  pullStateFromBackend: async () => {
    const response = await api.get('/state/sync-pull');
    return response.data;
  },
};

export const userService = {
  getCurrentUser: async () => {
    const response = await api.get('/users/me/');
    return response.data;
  },
  updateProfile: async (profileData: any) => {
    const response = await api.put('/users/me/', profileData);
    return response.data;
  },
};

export const emailService = {
  getConfig: async () => {
    const response = await api.get('/email/config');
    return response.data;
  },
  sendEmail: async (data: { to: string; subject: string; html?: string; text?: string; category?: string; templateType?: string; isPromotional?: boolean }) => {
    const response = await api.post('/email/send', data);
    return response.data;
  },
  testDiagnostics: async (recipientEmail: string) => {
    const response = await api.post('/email/diagnose-smtp', { to: recipientEmail });
    return response.data;
  },
  validateConfig: async () => {
    const response = await api.get('/email/validate-config');
    return response.data;
  },
  updateConfig: async (configData: { host?: string; port?: number; user?: string; password?: string; defaultFrom?: string; useSsl?: boolean }) => {
    const response = await api.post('/email/update-config', configData);
    return response.data;
  },
  unsubscribe: async (email: string, reason?: string) => {
    const response = await api.post('/email/unsubscribe', { email, reason });
    return response.data;
  },
  resubscribe: async (email: string) => {
    const response = await api.post('/email/resubscribe', { email });
    return response.data;
  },
  getUnsubscribeStatus: async (email: string) => {
    const response = await api.get('/email/unsubscribe-status', { params: { email } });
    return response.data;
  },
  getUnsubscribedList: async () => {
    const response = await api.get('/email/unsubscribed-list');
    return response.data;
  },
  sendPasswordResetEmail: async (email: string) => {
    const response = await api.post('/auth/password-reset', { email });
    return response.data;
  },
};

export const newsletterService = {
  subscribe: async (data: {
    email: string;
    firstName?: string;
    preferences?: string[];
    source?: string;
    forceResubscribe?: boolean;
  }) => {
    const response = await api.post('/newsletter/subscribe', data);
    return response.data;
  },
  getSubscribers: async () => {
    const response = await api.get('/newsletter/subscribers');
    return response.data;
  },
  unsubscribe: async (email: string, reason?: string) => {
    const response = await api.post('/email/unsubscribe', { email, reason });
    return response.data;
  },
};

export const contactService = {
  sendMessage: async (data: {
    name: string;
    email: string;
    phone?: string;
    subject?: string;
    message: string;
    hp_field?: string;
  }) => {
    const response = await api.post('/contact/', data);
    return response.data;
  },
};

export const sqliteService = {
  getStatus: async () => {
    const response = await api.get('/sqlite/status');
    return response.data;
  },
  seedProducts: async (products?: any[]) => {
    const response = await api.post('/sqlite/seed', { products });
    return response.data;
  },
  syncPush: async (payload: any) => {
    const response = await api.post('/sqlite/sync-push', payload);
    return response.data;
  },
  syncPull: async () => {
    const response = await api.get('/sqlite/sync-pull');
    return response.data;
  },
  purgeAll: async () => {
    const response = await api.post('/sqlite/purge-all');
    return response.data;
  },
};

export default api;


