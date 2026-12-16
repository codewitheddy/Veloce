'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck,
  WifiOff,
} from 'lucide-react';
import type { CartItem, Category, Order, Product } from '../types';
import { formatPrice, type CurrencyType } from '../lib/currency';
import {
  loadCategoriesFromStorage,
  fetchCategoriesFromBackend,
  ensureHighQualityCategoryImage,
} from '../utils/categoryUtils';
import {
  getOptimizedImageUrl,
  generateSrcSet,
} from '../utils/imageUtils';
import { HeroBannerSlider } from './HeroBannerSlider';
import BestSellersNewArrivalsCarousel from './BestSellersNewArrivalsCarousel';
import FeaturedProductsSection from './FeaturedProductsSection';
import DailyOffersSection from './DailyOffersSection';
import BestSellingByCategory from './BestSellingByCategory';
import SaleProducts from './SaleProducts';
import BrandPreloader from './BrandPreloader';
import {
  Badge,
  Button,
  Container,
  Heading,
  Icon,
  Image,
  Section,
  Text,
} from './ui';

interface LandingHomeProps {
  featuredProducts: Product[];
  isLoading?: boolean;
  orders?: Order[];
  setCurrentTab: (tab: string) => void;
  onProductClick: (product: Product) => void;
  onSelectCategory?: (category: string, subcategory?: string) => void;
  onSelectSale?: () => void;
  onTriggerEmailToast?: (...args: any[]) => void;
  onTriggerCustomEmail?: (subject: string, body: string, status?: string) => void;
  onAddToCart?: (product: Product, quantity: number, vars: Record<string, string>) => void;
  cart?: CartItem[];
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  darkMode?: boolean;
  currency?: CurrencyType;
}

const FALLBACK_COLLECTION_IMAGES = [
  'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=800&q=90',
  'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=90',
  'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?auto=format&fit=crop&w=800&q=90',
  'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=90',
];

const CURATED_CATEGORY_IMAGES: Record<string, string> = {
  fashion: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=800&q=90',
  streetwear: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=90',
  electronics: 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?auto=format&fit=crop&w=800&q=90',
  'home & living': 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=90',
  'home and living': 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=90',
  'beauty & fragrances': 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=90',
  'beauty and fragrances': 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=90',
  'sports & outdoor': 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=90',
  'sports and outdoor': 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=90',
  'food & beverages': 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=90',
  'food and beverages': 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=90',
  accessories: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=90',
  shoes: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=90',
  footwear: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=90',
  watches: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=800&q=90',
  jewelry: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=90',
};

const HOTSPOT_POSITIONS = ['top-1/4 left-1/3', 'top-1/2 left-2/3', 'bottom-1/4 left-1/4'];

export default function LandingHome({
  featuredProducts,
  isLoading = false,
  orders = [],
  setCurrentTab,
  onProductClick,
  onSelectCategory,
  onSelectSale,
  onAddToCart,
  cart = [],
  wishlist = [],
  onToggleWishlist = () => {},
  darkMode = false,
  currency = 'KSh',
}: LandingHomeProps) {
  const [activeHotspotIdx, setActiveHotspotIdx] = useState<number>(0);
  const [categories, setCategories] = useState<Category[]>(() => loadCategoriesFromStorage());
  const categorySliderRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Desktop mouse drag-to-scroll state
  const isDraggingCategoryRef = useRef(false);
  const dragStartXRef = useRef(0);
  const scrollStartRef = useRef(0);
  const hasDraggedCategoryRef = useRef(false);

  const checkCategoryScroll = () => {
    if (categorySliderRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = categorySliderRef.current;
      setCanScrollLeft(scrollLeft > 8);
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 8);
    }
  };

  const scrollCategory = (direction: 'left' | 'right') => {
    if (categorySliderRef.current) {
      const containerWidth = categorySliderRef.current.clientWidth;
      const scrollAmount = direction === 'left' ? -Math.max(Math.round(containerWidth * 0.75), 280) : Math.max(Math.round(containerWidth * 0.75), 280);
      categorySliderRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
      setTimeout(checkCategoryScroll, 360);
    }
  };

  const handleCategoryMouseDown = (e: React.MouseEvent) => {
    if (!categorySliderRef.current) return;
    isDraggingCategoryRef.current = true;
    hasDraggedCategoryRef.current = false;
    dragStartXRef.current = e.pageX - categorySliderRef.current.offsetLeft;
    scrollStartRef.current = categorySliderRef.current.scrollLeft;
  };

  const handleCategoryMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingCategoryRef.current || !categorySliderRef.current) return;
    e.preventDefault();
    const x = e.pageX - categorySliderRef.current.offsetLeft;
    const walk = (x - dragStartXRef.current) * 1.4;
    if (Math.abs(walk) > 6) {
      hasDraggedCategoryRef.current = true;
    }
    categorySliderRef.current.scrollLeft = scrollStartRef.current - walk;
    checkCategoryScroll();
  };

  const handleCategoryMouseUp = () => {
    isDraggingCategoryRef.current = false;
  };

  useEffect(() => {
    const el = categorySliderRef.current;
    if (!el) return;
    checkCategoryScroll();
    el.addEventListener('scroll', checkCategoryScroll, { passive: true });
    window.addEventListener('resize', checkCategoryScroll);
    return () => {
      el.removeEventListener('scroll', checkCategoryScroll);
      window.removeEventListener('resize', checkCategoryScroll);
    };
  }, []);

  useEffect(() => {
    fetchCategoriesFromBackend().then((cats) => {
      if (cats && Array.isArray(cats) && cats.length > 0) {
        setCategories(cats);
      }
    });

    const handleCategoriesChanged = (e?: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent && customEvent.detail && Array.isArray(customEvent.detail)) {
        setCategories(customEvent.detail);
      } else {
        const loaded = loadCategoriesFromStorage();
        if (loaded && loaded.length > 0) {
          setCategories(loaded);
        }
      }
    };

    window.addEventListener('veloce_categories_updated', handleCategoriesChanged);
    return () => {
      window.removeEventListener('veloce_categories_updated', handleCategoriesChanged);
    };
  }, []);

  const activeProducts = useMemo(
    () =>
      (featuredProducts || []).filter(
        (p) => p.status !== 'Draft' && p.status !== 'Archived'
      ),
    [featuredProducts]
  );

  const categoryCollections = useMemo(() => {
    const map = new Map<string, { name: string; count: number; image: string }>();

    // 1. Pre-populate map with active configured PARENT categories only (no subcategories)
    categories.forEach((cat) => {
      if (cat.name && cat.status !== 'Inactive' && !cat.parentId) {
        const catName = cat.name.trim();
        const catImg = cat.imageUrl || (cat as any).image || '';
        map.set(catName.toLowerCase(), {
          name: catName,
          count: 0,
          image: catImg,
        });
      }
    });

    // Build a set of parent category names (lowercase) so product-derived entries
    // don't re-introduce subcategories that weren't in the parent list
    const parentNames = new Set(
      categories
        .filter((c) => !c.parentId && c.status !== 'Inactive')
        .map((c) => c.name.trim().toLowerCase())
    );

    // 2. Count active products in each category & capture sample images if category image is unassigned
    activeProducts.forEach((p) => {
      const cat = (p.category || 'Collection').trim();
      if (!cat) return;
      const lower = cat.toLowerCase();
      // Only include this product's category if it is a parent category
      if (map.size > 0 && !parentNames.has(lower)) return;
      const existing = map.get(lower);
      const img = p.imageUrl || p.images?.[0] || '';
      if (!existing) {
        map.set(lower, { name: cat, count: 1, image: img });
      } else {
        existing.count += 1;
        if (!existing.image && img) existing.image = img;
      }
    });

    return Array.from(map.values())
      .filter((item) => item.count > 0 || Boolean(item.image))
      .sort((a, b) => b.count - a.count)
      .slice(0, 16)
      .map((item, idx) => {
        const norm = item.name.toLowerCase().trim();
        let finalImage = item.image;

        // If no explicit image or if current image is a placeholder, resolve via curated vibrant editorial collection images
        if (!finalImage || finalImage.includes('placeholder')) {
          if (CURATED_CATEGORY_IMAGES[norm]) {
            finalImage = CURATED_CATEGORY_IMAGES[norm];
          } else {
            for (const [key, url] of Object.entries(CURATED_CATEGORY_IMAGES)) {
              if (norm.includes(key) || key.includes(norm)) {
                finalImage = url;
                break;
              }
            }
          }
        }

        if (!finalImage) {
          finalImage = FALLBACK_COLLECTION_IMAGES[idx % FALLBACK_COLLECTION_IMAGES.length];
        }

        // Avoid reducing image quality on categories: ensure ultra-crisp high-res delivery
        finalImage = ensureHighQualityCategoryImage(finalImage);

        return {
          ...item,
          image: finalImage,
        };
      });
  }, [activeProducts, categories]);

  const lookbookProducts = useMemo(() => {
    return activeProducts
      .filter((p) => Boolean(p.imageUrl || p.images?.[0]))
      .slice(0, 3);
  }, [activeProducts]);

  if (!featuredProducts || featuredProducts.length === 0) {
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isLoading) {
      return (
        <div className="bg-background text-foreground min-h-screen w-full">
          <HeroBannerSlider
            onNavigateTab={setCurrentTab}
            onSelectCategory={onSelectCategory}
            onSelectSale={onSelectSale}
          />
          <Section spacing="md">
            <Container>
              <div className="h-8 w-48 bg-surface-muted rounded animate-pulse mb-6" />
              <div className="flex gap-4 overflow-hidden min-h-[260px]">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="w-44 sm:w-56 shrink-0 aspect-square rounded-2xl bg-surface-muted animate-pulse" />
                ))}
              </div>
            </Container>
          </Section>
          <Section spacing="md" bordered="top">
            <Container>
              <div className="h-8 w-56 bg-surface-muted rounded animate-pulse mb-8" />
              <div className="flex gap-4 overflow-hidden min-h-[340px]">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="w-56 sm:w-64 shrink-0 aspect-4/5 bg-surface-muted animate-pulse" />
                ))}
              </div>
            </Container>
          </Section>
        </div>
      );
    }
    return (
      <div className="bg-background text-foreground min-h-screen w-full">
        <HeroBannerSlider
          onNavigateTab={setCurrentTab}
          onSelectCategory={onSelectCategory}
          onSelectSale={onSelectSale}
        />
        <Section spacing="lg" className="min-h-96 flex items-center justify-center">
          <Container size="sm" className="text-center space-y-4">
            <div className="w-14 h-14 mx-auto bg-surface-subtle border border-border flex items-center justify-center">
              <Icon
                icon={isOffline ? WifiOff : Package}
                size="lg"
                tone={isOffline ? 'danger' : 'muted'}
              />
            </div>
            <Heading level="h2">
              {isOffline ? 'No Internet Connection' : 'Catalog Updating'}
            </Heading>
            <Text variant="small" tone="muted">
              {isOffline
                ? 'Unable to connect to the live catalog. Please check your connection and try again.'
                : 'Our seasonal edit is currently being refreshed. Please check back shortly.'}
            </Text>
            <div className="pt-2">
              <Button
                variant="primary"
                onClick={() =>
                  isOffline ? window.location.reload() : setCurrentTab('store')
                }
              >
                {isOffline ? 'Retry Connection' : 'Browse Store'}
              </Button>
            </div>
          </Container>
        </Section>
      </div>
    );
  }

  const activeLookbookProduct =
    lookbookProducts[activeHotspotIdx] || lookbookProducts[0];

  return (
    <div className="bg-background text-foreground min-h-screen w-full">
      {/* 1. EDITORIAL HERO BANNER */}
      <HeroBannerSlider
        onNavigateTab={setCurrentTab}
        onSelectCategory={onSelectCategory}
        onSelectSale={onSelectSale}
        onProductClick={(prodId) => {
          const found = featuredProducts.find((p) => String(p.id) === String(prodId));
          if (found) onProductClick(found);
        }}
      />

      {/* 2. SIMPLIFIED & ELEGANT SHOP BY CATEGORY SHOWCASE */}
      {categoryCollections.length > 0 && (
        <Section spacing="md">
          <Container>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-4 sm:mb-8">
              <div>
                <span className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 font-normal">
                  The Collections
                </span>
                <Heading level="h2" className="mt-1 sm:mt-1.5 font-medium">
                  Shop by Category
                </Heading>
              </div>

              {/* Header Actions: All Departments + Slider Arrow Controls (Mobile & Desktop) */}
              <div className="flex items-center justify-between sm:justify-end gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  rightIcon={ArrowRight}
                  onClick={() => setCurrentTab('store')}
                >
                  All Departments
                </Button>

                {/* Slider Controls (Arrows) */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => scrollCategory('left')}
                    disabled={!canScrollLeft}
                    aria-label="Previous category"
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-95 transition-all flex items-center justify-center cursor-pointer shadow-2xs disabled:opacity-30 disabled:cursor-not-allowed outline-none focus:outline-none"
                  >
                    <ChevronLeft className="w-4 h-4 stroke-[1.5]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCategory('right')}
                    disabled={!canScrollRight}
                    aria-label="Next category"
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-95 transition-all flex items-center justify-center cursor-pointer shadow-2xs disabled:opacity-30 disabled:cursor-not-allowed outline-none focus:outline-none"
                  >
                    <ChevronRight className="w-4 h-4 stroke-[1.5]" />
                  </button>
                </div>
              </div>
            </div>

            {/* Strict One-Row Horizontal Slider Track for Desktop, Tablet & Mobile */}
            <div className="relative group/category-slider my-2 -mx-4 px-4 sm:mx-0 sm:px-0">
              {/* Floating Side Left Arrow on Desktop */}
              <button
                type="button"
                onClick={() => scrollCategory('left')}
                disabled={!canScrollLeft}
                aria-label="Scroll categories left"
                className="hidden sm:flex absolute -left-3 md:-left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 items-center justify-center rounded-full bg-white/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-md hover:scale-105 active:scale-95 transition-all disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer outline-none focus:outline-none"
              >
                <ChevronLeft className="w-4 h-4 stroke-[1.5]" />
              </button>

              <div
                ref={categorySliderRef}
                onScroll={checkCategoryScroll}
                onMouseDown={handleCategoryMouseDown}
                onMouseMove={handleCategoryMouseMove}
                onMouseUp={handleCategoryMouseUp}
                onMouseLeave={handleCategoryMouseUp}
                className="flex flex-nowrap items-stretch gap-3.5 sm:gap-5 lg:gap-6 overflow-x-auto snap-x snap-mandatory scroll-pl-4 scroll-pr-4 sm:scroll-pl-0 sm:scroll-pr-0 py-3 scrollbar-none scroll-smooth select-none cursor-grab active:cursor-grabbing"
                style={{
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                }}
              >
                {categoryCollections.map((col, idx) => {
                  const isTransparent =
                    col.image.startsWith('data:image/png') ||
                    col.image.startsWith('data:image/svg') ||
                    col.image.includes('.png') ||
                    col.image.includes('.svg');

                  return (
                    <div
                      key={col.name}
                      onClick={() => {
                        if (hasDraggedCategoryRef.current) return;
                        if (onSelectCategory) onSelectCategory(col.name);
                        else setCurrentTab('store');
                      }}
                      className="group relative flex-none shrink-0 w-44 sm:w-56 md:w-64 lg:w-[270px] min-w-[176px] sm:min-w-[224px] md:min-w-[256px] lg:min-w-[270px] snap-start flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300 cursor-pointer p-3 sm:p-3.5"
                    >
                      {/* 1. Category Image Container: Clean pure white, borderless, no outline or shadow */}
                      <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center shadow-none border-0">
                        <img
                          src={getOptimizedImageUrl(col.image, { width: 360, quality: 78 }) || col.image}
                          srcSet={generateSrcSet(col.image, [200, 360, 480]) || undefined}
                          sizes="(max-width: 640px) 180px, (max-width: 1024px) 240px, 270px"
                          width={360}
                          height={360}
                          alt={col.name}
                          loading={idx < 3 ? 'eager' : 'lazy'}
                          decoding="async"
                          fetchPriority={idx === 0 ? 'high' : 'low'}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className={`w-full h-full pointer-events-none transition-transform duration-300 ease-out group-hover:scale-105 select-none ${
                            isTransparent
                              ? 'object-contain p-4'
                              : 'object-cover object-center'
                          }`}
                          style={{ imageRendering: 'auto' }}
                        />
                      </div>

                      {/* 2. Category Details Footer */}
                      <div className="pt-3 sm:pt-3.5 flex items-center justify-between gap-2">
                        <div className="min-w-0 pr-1.5 sm:pr-2">
                          <h4 className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white truncate">
                            {col.name}
                          </h4>
                          <p className="text-[10px] sm:text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                            {col.count} {col.count === 1 ? 'item' : 'items'}
                          </p>
                        </div>
                        <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors shadow-2xs">
                          <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[1.5]" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Floating Side Right Arrow on Desktop */}
              <button
                type="button"
                onClick={() => scrollCategory('right')}
                disabled={!canScrollRight}
                aria-label="Scroll categories right"
                className="hidden sm:flex absolute -right-3 md:-right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 items-center justify-center rounded-full bg-white/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-md hover:scale-105 active:scale-95 transition-all disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer outline-none focus:outline-none"
              >
                <ChevronRight className="w-4 h-4 stroke-[1.5]" />
              </button>

              {/* Slider Indicator & Step Footer */}
              <div className="flex items-center justify-between pt-2 px-1 text-slate-400 dark:text-slate-500">
                <span className="text-[11px] sm:text-xs font-normal">
                  Showing {categoryCollections.length} departments on one row
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => scrollCategory('left')}
                    disabled={!canScrollLeft}
                    className="text-[11.5px] sm:text-xs font-normal text-indigo-600 dark:text-indigo-400 disabled:opacity-35 flex items-center gap-0.5 cursor-pointer outline-none"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Prev</span>
                  </button>
                  <span className="text-slate-300 dark:text-slate-700 text-[10px]">•</span>
                  <button
                    type="button"
                    onClick={() => scrollCategory('right')}
                    disabled={!canScrollRight}
                    className="text-[11.5px] sm:text-xs font-normal text-indigo-600 dark:text-indigo-400 disabled:opacity-35 flex items-center gap-0.5 cursor-pointer outline-none"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5 stroke-[1.5]" />
                  </button>
                </div>
              </div>
            </div>
          </Container>
        </Section>
      )}

      {/* 4. WEEKLY SPOTLIGHT TABBED SHOWCASE (Best Sellers & New Arrivals) */}
      <Section spacing="md" bordered="top">
        <Container>
          <BestSellersNewArrivalsCarousel
            products={featuredProducts}
            onSelectProduct={onProductClick}
            onAddToCart={onAddToCart}
            cart={cart}
            onViewCart={() => setCurrentTab('checkout')}
            wishlist={wishlist}
            onToggleWishlist={onToggleWishlist}
            darkMode={darkMode}
            currency={currency}
          />
        </Container>
      </Section>

      {/* 4B. ADMIN-FEATURED PRODUCTS SHOWCASE (Placed immediately after Weekly Curation / Trending & New In) */}
      <FeaturedProductsSection
        products={featuredProducts}
        onProductClick={onProductClick}
        setCurrentTab={setCurrentTab}
        currency={currency}
        onAddToCart={onAddToCart}
        cart={cart}
        wishlist={wishlist}
        onToggleWishlist={onToggleWishlist}
        onViewCart={() => setCurrentTab('checkout')}
      />

      {/* 5. INTERACTIVE LOOKBOOK & EDITORIAL CAMPAIGN BANNER */}
      {lookbookProducts.length > 0 && activeLookbookProduct && (
        <Section spacing="lg" tone="subtle" bordered="both">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Left 7 Cols: Interactive Hotspot Lookbook Canvas */}
              <div className="lg:col-span-7 relative overflow-hidden bg-surface-muted aspect-16/10">
                <Image
                  src={
                    activeLookbookProduct.imageUrl ||
                    activeLookbookProduct.images?.[0] ||
                    FALLBACK_COLLECTION_IMAGES[0]
                  }
                  alt={activeLookbookProduct.name}
                  ratio="auto"
                  scrim="editorial"
                  wrapperClassName="h-full w-full"
                />

                {/* Interactive Lookbook Pins */}
                {lookbookProducts.map((prod, idx) => {
                  const posClass = HOTSPOT_POSITIONS[idx % HOTSPOT_POSITIONS.length];
                  const isPinActive = activeHotspotIdx === idx;
                  return (
                    <div key={prod.id} className={`absolute z-20 ${posClass}`}>
                      <button
                        type="button"
                        onClick={() => setActiveHotspotIdx(idx)}
                        aria-label={`Inspect ${prod.name}`}
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-normal cursor-pointer shadow-xs ${
                          isPinActive
                            ? 'bg-accent text-accent-foreground scale-110 rotate-45'
                            : 'bg-surface/95 text-foreground hover:scale-105'
                        }`}
                      >
                        <Icon icon={Plus} size="sm" />
                      </button>
                    </div>
                  );
                })}

                <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 z-10 bg-surface/95 backdrop-blur-xs px-4 py-2.5 shadow-xs max-w-xs">
                  <Text variant="overline" tone="muted">
                    Interactive Lookbook • 0{activeHotspotIdx + 1} / 0
                    {lookbookProducts.length}
                  </Text>
                  <Text variant="caption" className="truncate mt-0.5">
                    Select (+) pins to inspect featured pieces
                  </Text>
                </div>
              </div>

              {/* Right 5 Cols: Editorial Story & Active Hotspot Product Card */}
              <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
                <div className="space-y-3">
                  <Badge variant="accentSoft">The Seasonal Lookbook</Badge>
                  <Heading level="h2">
                    Discover everyday favourites chosen just for you.
                  </Heading>
                  <Text variant="body" tone="muted" weight="light">
                    Simple, stylish, and made to fit your lifestyle.
                  </Text>
                </div>

                {/* Featured Hotspot Product Spotlight Card */}
                <div
                  onClick={() => onProductClick(activeLookbookProduct)}
                  className="group bg-surface p-4 sm:p-5 flex items-center gap-4 sm:gap-5 cursor-pointer shadow-xs hover:shadow-sm transition-all"
                >
                  <div className="w-20 h-24 sm:w-24 sm:h-28 bg-surface-subtle overflow-hidden shrink-0">
                    <Image
                      src={
                        activeLookbookProduct.imageUrl ||
                        activeLookbookProduct.images?.[0] ||
                        ''
                      }
                      alt={activeLookbookProduct.name}
                      ratio="auto"
                      wrapperClassName="h-full w-full"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <Text variant="overline" tone="muted">
                      {activeLookbookProduct.category || 'Featured Piece'}
                    </Text>
                    <Heading level="h4" className="truncate">
                      {activeLookbookProduct.name}
                    </Heading>
                    <Text variant="small" weight="medium">
                      {formatPrice(activeLookbookProduct.price, currency)}
                    </Text>
                    <div className="pt-1 inline-flex items-center gap-1.5 text-2xs uppercase tracking-widest text-accent">
                      <span>View Piece</span>
                      <Icon icon={ArrowRight} size="xs" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2">
                    {lookbookProducts.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActiveHotspotIdx(idx)}
                        aria-label={`Select lookbook item ${idx + 1}`}
                        className={`h-0.5 transition-all cursor-pointer ${
                          activeHotspotIdx === idx
                            ? 'w-8 bg-primary'
                            : 'w-4 bg-border-strong'
                        }`}
                      />
                    ))}
                  </div>

                  <Button
                    variant="primary"
                    rightIcon={ArrowRight}
                    onClick={() => setCurrentTab('store')}
                  >
                    Explore Full Catalog
                  </Button>
                </div>
              </div>
            </div>
          </Container>
        </Section>
      )}

      {/* 6. DAILY OFFERS SECTION */}
      <DailyOffersSection
        products={featuredProducts}
        onProductClick={onProductClick}
        setCurrentTab={setCurrentTab}
        onSelectSale={onSelectSale}
        currency={currency}
        onAddToCart={onAddToCart}
        cart={cart}
        wishlist={wishlist}
        onToggleWishlist={onToggleWishlist}
        onViewCart={() => setCurrentTab('checkout')}
      />

      {/* 7. BEST SELLERS (Best Sellers by Category) */}
      <BestSellingByCategory
        products={featuredProducts}
        orders={orders}
        onProductClick={onProductClick}
        setCurrentTab={setCurrentTab}
        onSelectCategory={onSelectCategory}
        currency={currency}
        onAddToCart={onAddToCart}
        cart={cart}
        wishlist={wishlist}
        onToggleWishlist={onToggleWishlist}
        onViewCart={() => setCurrentTab('checkout')}
      />

      {/* 7. SEASONAL ARCHIVE & CLEARANCE */}
      <SaleProducts
        products={featuredProducts}
        onProductClick={onProductClick}
        setCurrentTab={setCurrentTab}
        onSelectSale={onSelectSale}
        currency={currency}
        onAddToCart={onAddToCart}
        cart={cart}
        wishlist={wishlist}
        onToggleWishlist={onToggleWishlist}
        onViewCart={() => setCurrentTab('checkout')}
      />

      {/* 8. ARCHITECTURAL VALUE PROPOSITION STRIP (Just before footer) */}
      <Section spacing="sm" tone="subtle" bordered="top" className="py-8 sm:py-10">
        <Container>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[
              {
                icon: Truck,
                title: 'Fast Doorstep Delivery',
                subtitle: 'Same-day & next-day dispatch',
              },
              {
                icon: ShieldCheck,
                title: 'Authentic Guarantee',
                subtitle: '100% verified quality curation',
              },
              {
                icon: CreditCard,
                title: 'Seamless Checkout',
                subtitle: 'Instant M-Pesa, Card & COD',
              },
              {
                icon: RefreshCw,
                title: 'Effortless Exchanges',
                subtitle: 'Dedicated client concierge',
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3.5 py-1.5 lg:justify-center lg:border-r last:border-r-0 border-border lg:px-4"
              >
                <div className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center border border-border bg-surface text-foreground shrink-0 rounded-xs">
                  <Icon icon={item.icon} size="sm" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs sm:text-xs font-medium text-foreground tracking-tight">
                    {item.title}
                  </span>
                  <span className="block text-[11px] sm:text-xs text-muted-foreground mt-0.5 leading-tight">
                    {item.subtitle}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </Section>
    </div>
  );
}
