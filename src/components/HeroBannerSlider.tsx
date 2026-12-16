'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { HeroBanner } from '../types';
import { cn } from '../lib/cn';
import { fadeUp, heroSlideVariants } from '../lib/motion';
import { getFromIndexedDb, safeLocalStorageSetItem } from '../lib/storage';
import { getOptimizedImageUrl, generateSrcSet } from '../utils/imageUtils';
import { Badge, Button, Container, Heading, Icon, Image, Text } from './ui';

export const DEFAULT_HERO_SLIDES: HeroBanner[] = [
  {
    id: 'hero-banner-1',
    title: 'Architectural Silk & Tailoring',
    subtitle: 'Autumn / Winter Atelier Collection',
    description:
      'Fluid silhouettes crafted from sand-washed mulberry silk, organic Belgian linen, and fine-gauge merino wool. Designed for understated permanence.',
    badge_text: 'NEW COLLECTION',
    badgeText: 'NEW COLLECTION',
    primary_button_text: 'Explore Collection',
    primaryButtonText: 'Explore Collection',
    primary_button_url: 'store',
    primaryButtonUrl: 'store',
    secondary_button_text: 'Our Services',
    secondaryButtonText: 'Our Services',
    secondary_button_url: 'services',
    secondaryButtonUrl: 'services',
    hero_image: null,
    hero_image_url:
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&q=80&w=1400',
    heroImage:
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&q=80&w=1400',
    background_type: 'color',
    backgroundType: 'color',
    background_color: '',
    backgroundColor: '',
    background_image: null,
    background_image_url: '',
    backgroundImage: '',
    background_position: 'center',
    backgroundPosition: 'center',
    overlay_enabled: true,
    overlayEnabled: true,
    overlay_color: '',
    overlayColor: '',
    overlay_opacity: 0.4,
    overlayOpacity: 0.4,
    text_color: '',
    textColor: '',
    is_active: true,
    active: true,
    display_order: 1,
    displayOrder: 1,
    start_date: null,
    end_date: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'hero-banner-2',
    title: 'Minimalist Artisan Essentials',
    subtitle: 'Enduring Materials & Quiet Luxury',
    description:
      'Sustainably sourced natural fibers and timeless wardrobe foundations tailored in small batches.',
    badge_text: 'LIMITED EDITION',
    badgeText: 'LIMITED EDITION',
    primary_button_text: 'Shop The Edit',
    primaryButtonText: 'Shop The Edit',
    primary_button_url: 'store',
    primaryButtonUrl: 'store',
    secondary_button_text: 'Read Journal',
    secondaryButtonText: 'Read Journal',
    secondary_button_url: 'blog',
    secondaryButtonUrl: 'blog',
    hero_image: null,
    hero_image_url: '',
    heroImage: '',
    background_type: 'image',
    backgroundType: 'image',
    background_color: '',
    backgroundColor: '',
    background_image: null,
    background_image_url:
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&q=80&w=1600',
    backgroundImage:
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&q=80&w=1600',
    background_position: 'center',
    backgroundPosition: 'center',
    overlay_enabled: true,
    overlayEnabled: true,
    overlay_color: '',
    overlayColor: '',
    overlay_opacity: 0.5,
    overlayOpacity: 0.5,
    text_color: '',
    textColor: '',
    is_active: true,
    active: true,
    display_order: 2,
    displayOrder: 2,
    start_date: null,
    end_date: null,
    created_at: new Date().toISOString(),
  },
];

const STOCK_HERO_URLS = new Set([
  'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&q=80&w=1400',
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&q=80&w=1400',
  'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&q=80&w=1200',
  'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&q=80&w=1200',
  'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600',
  'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&q=80&w=1600',
]);

export function isLightColor(colorStr?: string | null): boolean {
  if (!colorStr) return false;
  const c = colorStr.trim().toLowerCase();
  if (c === '#fff' || c === '#ffffff' || c === 'white') return true;
  if (c === '#000' || c === '#000000' || c === 'black') return false;
  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map((char) => char + char).join('');
    }
    if (hex.length === 6) {
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      if (!isNaN(r) && !isNaN(g) && !isNaN(b)) {
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance > 0.65;
      }
    }
  }
  if (c.startsWith('rgb')) {
    const parts = c.match(/\d+/g);
    if (parts && parts.length >= 3) {
      const [r, g, b] = parts.map(Number);
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return luminance > 0.65;
    }
  }
  return false;
}

export function isGradientLight(gradStr?: string | null): boolean {
  if (!gradStr) return false;
  const hexes = gradStr.match(/#[0-9a-fA-F]{3,6}/g);
  if (hexes && hexes.length > 0) {
    const lightCount = hexes.filter((h) => isLightColor(h)).length;
    return lightCount >= Math.ceil(hexes.length / 2);
  }
  if (gradStr.toLowerCase().includes('white') || gradStr.toLowerCase().includes('#fff')) return true;
  return false;
}

export function sanitizeHeroSlideSeparation(slide: HeroBanner): HeroBanner {
  if (!slide || typeof slide !== 'object') return slide;
  const bgImg = (
    slide.background_image_url ||
    slide.backgroundImage ||
    (slide as any).bgImageUrl ||
    slide.background_image ||
    ''
  ).trim();
  const rawHero = (slide.hero_image_url || slide.heroImage || slide.hero_image || '').trim();
  const cleanHero = bgImg && rawHero === bgImg ? '' : rawHero;
  return {
    ...slide,
    hero_image_url: cleanHero,
    heroImage: cleanHero,
    hero_image: cleanHero || null,
  };
}

export function readStoredHeroSlidesSync(): HeroBanner[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem('veloce_hero_slides');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(sanitizeHeroSlideSeparation);
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function readStoredHeroSlidesAsync(): Promise<HeroBanner[] | null> {
  const syncSlides = readStoredHeroSlidesSync();
  try {
    const idbSlides = await getFromIndexedDb<HeroBanner[] | null>('veloce_cache', 'veloce_hero_slides', null);
    if (Array.isArray(idbSlides) && idbSlides.length > 0) {
      const sanitizedIdb = idbSlides.map(sanitizeHeroSlideSeparation);
      if (!syncSlides) return sanitizedIdb;
      const idbHasBg = sanitizedIdb.some(
        (s) => Boolean(s.background_image_url || s.backgroundImage || (s as any).bgImageUrl)
      );
      const syncHasBg = syncSlides.some(
        (s) => Boolean(s.background_image_url || s.backgroundImage || (s as any).bgImageUrl)
      );
      if (idbHasBg && !syncHasBg) return sanitizedIdb;
    }
  } catch {
    // ignore
  }
  return syncSlides;
}

function hasPendingLocalHeroEdit(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem('veloce_hero_slides_updated_at');
    if (!raw) return false;
    const ts = Number(raw);
    if (!isNaN(ts) && Date.now() - ts < 15000) {
      return true;
    }
    // Clear stale local-edit markers older than 15s so cached slides never override the backend
    localStorage.removeItem('veloce_hero_slides_updated_at');
  } catch {
    // ignore
  }
  return false;
}

export function mergeServerAndLocalHeroSlides(
  serverList: HeroBanner[],
  localList: HeroBanner[] | null
): HeroBanner[] {
  const cleanServer = (serverList || []).map(sanitizeHeroSlideSeparation);
  const cleanLocal = localList ? localList.map(sanitizeHeroSlideSeparation) : null;

  if (!cleanLocal || cleanLocal.length === 0) return cleanServer;
  if (!cleanServer || cleanServer.length === 0) return hasPendingLocalHeroEdit() ? cleanLocal : [];

  // Only honor local edits if saved within the last 15s (active admin save in progress)
  if (hasPendingLocalHeroEdit()) {
    return cleanLocal;
  }

  // Server DB slides are always authoritative over stale browser localStorage caches
  return cleanServer;
}

async function fetchHeroBanners(): Promise<HeroBanner[]> {
  const localList = await readStoredHeroSlidesAsync();

  try {
    const res = await fetch('/api/hero-banners/');
    if (res.ok) {
      const headerMobileDisable = res.headers.get('x-hero-slider-disable-mobile');
      if (headerMobileDisable !== null) {
        const isDis = headerMobileDisable === 'true';
        try {
          safeLocalStorageSetItem('veloce_hero_slider_settings', JSON.stringify({ disableOnMobile: isDis }));
          window.dispatchEvent(new Event('hero_slider_settings_updated'));
        } catch {
          // ignore
        }
      }

      const data = await res.json();
      const serverList = Array.isArray(data) ? data : data?.results || [];
      if (Array.isArray(serverList)) {
        if (serverList.length > 0) {
          const merged = mergeServerAndLocalHeroSlides(serverList, localList);
          safeLocalStorageSetItem('veloce_hero_slides', JSON.stringify(merged));
          return merged;
        } else {
          safeLocalStorageSetItem('veloce_hero_slides', '[]');
          return [];
        }
      }
    }
  } catch {
    // fallback
  }

  if (localList && localList.length > 0) {
    return localList;
  }

  return DEFAULT_HERO_SLIDES;
}

export interface HeroBannerSliderProps {
  slides?: HeroBanner[];
  onNavigateTab?: (tab: string) => void;
  onSelectCategory?: (category: string, subcategory?: string) => void;
  onSelectSale?: () => void;
  onProductClick?: (productId: string) => void;
  className?: string;
  autoPlayIntervalMs?: number;
  ignoreMobileDisable?: boolean;
}

export function HeroBannerSlider({
  slides: propSlides,
  onNavigateTab,
  onSelectCategory,
  onSelectSale,
  onProductClick,
  className = '',
  autoPlayIntervalMs = 7000,
  ignoreMobileDisable = false,
}: HeroBannerSliderProps) {
  const hasBootstrapSlides =
    typeof window !== 'undefined' && Array.isArray((window as any).__INITIAL_BOOTSTRAP__?.heroBanners);

  const { data: queriedSlides, refetch } = useQuery<HeroBanner[]>({
    queryKey: ['hero-banners'],
    queryFn: fetchHeroBanners,
    staleTime: 60 * 1000,
    initialData: () => {
      if (propSlides !== undefined && propSlides.length > 0) return propSlides;
      if (hasBootstrapSlides && !hasPendingLocalHeroEdit()) {
        const bootSlides = (window as any).__INITIAL_BOOTSTRAP__.heroBanners;
        return bootSlides.length > 0 ? bootSlides.map(sanitizeHeroSlideSeparation) : [];
      }
      const stored = readStoredHeroSlidesSync();
      return stored && stored.length > 0 ? stored : DEFAULT_HERO_SLIDES;
    },
    initialDataUpdatedAt: () => (hasBootstrapSlides && !hasPendingLocalHeroEdit() ? Date.now() : 0),
  });

  const [localOverrideSlides, setLocalOverrideSlides] = useState<HeroBanner[] | null>(() => {
    if (hasBootstrapSlides && !hasPendingLocalHeroEdit()) {
      return null;
    }
    return readStoredHeroSlidesSync();
  });

  // Sync authoritative SSR bootstrap slides into localStorage cleanly so stale caches vanish
  useEffect(() => {
    if (hasBootstrapSlides && !hasPendingLocalHeroEdit()) {
      const bootSlides = (window as any).__INITIAL_BOOTSTRAP__.heroBanners;
      try {
        safeLocalStorageSetItem('veloce_hero_slides', JSON.stringify(bootSlides.map(sanitizeHeroSlideSeparation)));
      } catch {}
    }
  }, [hasBootstrapSlides]);

  const [disableOnMobile, setDisableOnMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const bootSettings = (window as any).__INITIAL_BOOTSTRAP__?.heroSettings;
      if (bootSettings && typeof bootSettings.disableOnMobile === 'boolean') {
        return bootSettings.disableOnMobile;
      }
      const saved = localStorage.getItem('veloce_hero_slider_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.disableOnMobile === 'boolean') return parsed.disableOnMobile;
      }
    } catch {
      // ignore
    }
    return false;
  });

  const [isMobileScreen, setIsMobileScreen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobileScreen(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch slider global settings directly from backend
  const { data: sliderSettings } = useQuery<{ disableOnMobile?: boolean; enabled?: boolean }>({
    queryKey: ['hero-slider-settings'],
    queryFn: async () => {
      try {
        const res = await fetch('/api/hero-banners/settings');
        if (res.ok) {
          const json = await res.json();
          if (json && typeof json.disableOnMobile === 'boolean') {
            safeLocalStorageSetItem('veloce_hero_slider_settings', JSON.stringify(json));
            return json;
          }
        }
      } catch {
        // ignore
      }
      return null;
    },
    staleTime: 30 * 1000,
  });

  useEffect(() => {
    if (sliderSettings && typeof sliderSettings.disableOnMobile === 'boolean') {
      setDisableOnMobile(sliderSettings.disableOnMobile);
    }
  }, [sliderSettings]);

  useEffect(() => {
    const handleSlidesUpdate = () => {
      const latest = readStoredHeroSlidesSync();
      if (latest && latest.length > 0) {
        setLocalOverrideSlides(latest);
      }
      refetch();
    };

    const handleSettingsUpdate = () => {
      try {
        const saved = localStorage.getItem('veloce_hero_slider_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.disableOnMobile === 'boolean') {
            setDisableOnMobile(parsed.disableOnMobile);
          }
        }
      } catch {
        // ignore
      }
    };

    window.addEventListener('hero_slides_updated', handleSlidesUpdate);
    window.addEventListener('hero_slider_settings_updated', handleSettingsUpdate);
    window.addEventListener('storage', handleSlidesUpdate);
    return () => {
      window.removeEventListener('hero_slides_updated', handleSlidesUpdate);
      window.removeEventListener('hero_slider_settings_updated', handleSettingsUpdate);
      window.removeEventListener('storage', handleSlidesUpdate);
    };
  }, [refetch]);

  const rawSourceSlides =
    propSlides && propSlides.length > 0
      ? propSlides
      : queriedSlides !== undefined
      ? (queriedSlides.length > 0 ? mergeServerAndLocalHeroSlides(queriedSlides, localOverrideSlides) : [])
      : localOverrideSlides && localOverrideSlides.length > 0
      ? localOverrideSlides
      : DEFAULT_HERO_SLIDES;

  const activeSlides = React.useMemo(() => {
    if (propSlides && propSlides.length > 0) return propSlides;
    const now = new Date();
    const filtered = rawSourceSlides
      .filter((s) => {
        const isActive = s.is_active !== undefined ? s.is_active : s.active !== false;
        if (!isActive) return false;
        const start = s.start_date || s.startDate;
        if (start) {
          const startDate = new Date(start);
          if (!isNaN(startDate.getTime()) && now < startDate) return false;
        }
        const end = s.end_date || s.endDate;
        if (end) {
          const endDate = new Date(end);
          if (!isNaN(endDate.getTime()) && now > endDate) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const orderA = a.display_order ?? a.displayOrder ?? 0;
        const orderB = b.display_order ?? b.displayOrder ?? 0;
        return orderA - orderB;
      });
    return filtered;
  }, [propSlides, rawSourceSlides]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const hasInteractedRef = useRef(false);

  useEffect(() => {
    if (currentIndex >= activeSlides.length && activeSlides.length > 0) {
      setCurrentIndex(0);
    }
  }, [activeSlides.length, currentIndex]);

  useEffect(() => {
    if (!isPlaying || isHovered || activeSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      hasInteractedRef.current = true;
      setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
    }, autoPlayIntervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, isHovered, activeSlides.length, autoPlayIntervalMs]);

  const handleNext = () => {
    hasInteractedRef.current = true;
    setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
  };

  const handlePrev = () => {
    hasInteractedRef.current = true;
    setCurrentIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
  };

  const handleAction = (url?: string | null) => {
    if (!url) {
      onNavigateTab?.('store');
      return;
    }
    const clean = url.trim();
    if (clean.startsWith('category:')) {
      const cat = clean.replace('category:', '');
      onSelectCategory ? onSelectCategory(cat) : onNavigateTab?.('store');
    } else if (clean === 'sale') {
      onSelectSale ? onSelectSale() : onNavigateTab?.('store');
    } else if (clean.startsWith('product:')) {
      onProductClick?.(clean.replace('product:', ''));
    } else {
      onNavigateTab?.(clean.replace(/^\//, '') || 'store');
    }
  };

  const currentSlide = activeSlides[currentIndex] || activeSlides[0] || null;
  const rawHeroImg =
    currentSlide?.hero_image_url ||
    currentSlide?.heroImage ||
    currentSlide?.hero_image ||
    '';
  const rawBgImg =
    currentSlide?.background_image_url ||
    currentSlide?.backgroundImage ||
    (currentSlide as any)?.bgImageUrl ||
    currentSlide?.background_image ||
    '';
  const bgType =
    currentSlide?.background_type ||
    currentSlide?.backgroundType ||
    (rawBgImg ? 'image' : 'color');
  const bgPosition =
    currentSlide?.background_position ||
    currentSlide?.backgroundPosition ||
    'center';
  const overlayEnabled =
    currentSlide?.overlay_enabled !== undefined
      ? currentSlide.overlay_enabled
      : currentSlide?.overlayEnabled !== undefined
      ? currentSlide.overlayEnabled
      : true;
  const overlayColor =
    currentSlide?.overlay_color || currentSlide?.overlayColor || '#000000';
  const overlayOpacity =
    typeof currentSlide?.overlay_opacity === 'number'
      ? currentSlide.overlay_opacity
      : typeof currentSlide?.overlayOpacity === 'number'
      ? currentSlide.overlayOpacity
      : 0.55;

  const fullContainerBgImage =
    bgType === 'image' && rawBgImg ? rawBgImg.trim() : '';

  const sideHeroImage =
    rawHeroImg && rawHeroImg.trim() !== fullContainerBgImage
      ? rawHeroImg.trim()
      : '';
  const hasSideHeroImage = Boolean(sideHeroImage.length > 0);

  const bgColor =
    currentSlide?.background_color ||
    currentSlide?.backgroundColor ||
    (currentSlide as any)?.bgColor ||
    '#0f172a';

  const bgGradient =
    currentSlide?.background_gradient ||
    currentSlide?.backgroundGradient ||
    'linear-gradient(135deg, #ffffff 0%, #f1f5f9 100%)';

  const explicitTextColor = (currentSlide?.text_color || currentSlide?.textColor || '').trim().toLowerCase();
  const explicitTextDark =
    explicitTextColor === '#000' ||
    explicitTextColor === '#000000' ||
    explicitTextColor === '#0f172a' ||
    explicitTextColor === '#18181b' ||
    explicitTextColor === '#111827' ||
    explicitTextColor === '#27272a';
  const explicitTextLight =
    explicitTextColor === '#fff' ||
    explicitTextColor === '#ffffff' ||
    explicitTextColor === '#f4f4f5' ||
    explicitTextColor === '#fafafa';

  const isLightSlide = useMemo(() => {
    if (explicitTextDark) return true;
    if (explicitTextLight) return false;
    if (bgType === 'image') return false;
    if (bgType === 'gradient') return isGradientLight(bgGradient);
    return isLightColor(bgColor);
  }, [explicitTextDark, explicitTextLight, bgType, bgGradient, bgColor]);

  const mobileHiddenClass = disableOnMobile && !ignoreMobileDisable ? 'hidden md:block' : 'block';

  // If slider is disabled on mobile and on a mobile viewport, or if no active slides exist, collapse cleanly
  if (disableOnMobile && !ignoreMobileDisable && isMobileScreen) {
    return null;
  }

  if (!currentSlide || !activeSlides || activeSlides.length === 0) {
    return null;
  }

  const badgeLabel = currentSlide.badge_text || currentSlide.badgeText;
  const primaryLabel =
    currentSlide.primary_button_text ||
    currentSlide.primaryButtonText ||
    'Explore Collection';
  const primaryUrl = currentSlide.primary_button_url || currentSlide.primaryButtonUrl;
  const secondaryLabel =
    currentSlide.secondary_button_text || currentSlide.secondaryButtonText;
  const secondaryUrl =
    currentSlide.secondary_button_url || currentSlide.secondaryButtonUrl;

  const primaryBtnStyle: 'fill' | 'outline' =
    (currentSlide.primary_button_style || currentSlide.primaryButtonStyle) === 'outline'
      ? 'outline'
      : 'fill';
  const primaryBtnColor =
    (currentSlide.primary_button_color || currentSlide.primaryButtonColor || '').trim();
  const primaryBtnTextColor =
    (currentSlide.primary_button_text_color || currentSlide.primaryButtonTextColor || '').trim();

  const secondaryBtnStyle: 'fill' | 'outline' =
    (currentSlide.secondary_button_style || currentSlide.secondaryButtonStyle) === 'fill'
      ? 'fill'
      : 'outline';
  const secondaryBtnColor =
    (currentSlide.secondary_button_color || currentSlide.secondaryButtonColor || '').trim();
  const secondaryBtnTextColor =
    (currentSlide.secondary_button_text_color || currentSlide.secondaryButtonTextColor || '').trim();

  // Primary Button Custom Styling
  const primaryCustomStyle: React.CSSProperties = {};
  if (primaryBtnStyle === 'outline') {
    primaryCustomStyle.backgroundColor = 'transparent';
    if (primaryBtnColor) {
      primaryCustomStyle.borderColor = primaryBtnColor;
    }
    if (primaryBtnTextColor) {
      primaryCustomStyle.color = primaryBtnTextColor;
    } else if (primaryBtnColor) {
      primaryCustomStyle.color = primaryBtnColor;
    }
  } else {
    if (primaryBtnColor) {
      primaryCustomStyle.backgroundColor = primaryBtnColor;
      primaryCustomStyle.borderColor = primaryBtnColor;
    }
    if (primaryBtnTextColor) {
      primaryCustomStyle.color = primaryBtnTextColor;
    }
  }

  // Secondary Button Custom Styling
  const secondaryCustomStyle: React.CSSProperties = {};
  if (secondaryBtnStyle === 'fill') {
    if (secondaryBtnColor) {
      secondaryCustomStyle.backgroundColor = secondaryBtnColor;
      secondaryCustomStyle.borderColor = secondaryBtnColor;
    }
    if (secondaryBtnTextColor) {
      secondaryCustomStyle.color = secondaryBtnTextColor;
    }
  } else {
    secondaryCustomStyle.backgroundColor = 'transparent';
    if (secondaryBtnColor) {
      secondaryCustomStyle.borderColor = secondaryBtnColor;
    }
    if (secondaryBtnTextColor) {
      secondaryCustomStyle.color = secondaryBtnTextColor;
    } else if (secondaryBtnColor) {
      secondaryCustomStyle.color = secondaryBtnColor;
    }
  }

  return (
    <section
      aria-label="Editorial Collection Highlights"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(delta) > 45) {
          delta < 0 ? handleNext() : handlePrev();
        }
        touchStartX.current = null;
      }}
      className={cn(
        'relative w-full min-h-[440px] sm:min-h-[480px] lg:min-h-[520px] h-[55vh] lg:h-[60vh] max-h-[720px] overflow-hidden border-b border-border',
        mobileHiddenClass,
        className
      )}
      style={{
        backgroundColor: bgType === 'color' ? bgColor : (bgType === 'gradient' ? '#ffffff' : bgColor),
        backgroundImage: bgType === 'gradient' ? bgGradient : undefined,
        backgroundSize: bgType === 'gradient' ? 'cover' : undefined,
      }}
    >
      {/* Full-Container Background Image Layer (Active strictly when Scenery Image is selected) */}
      {bgType === 'image' && fullContainerBgImage && (
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide.id || currentIndex}
            variants={heroSlideVariants}
            initial={hasInteractedRef.current ? 'hidden' : false}
            animate="visible"
            exit="exit"
            className="absolute inset-0 z-0 w-full h-full pointer-events-none"
          >
            <img
              src={getOptimizedImageUrl(fullContainerBgImage, { width: 1200, quality: 80 })}
              srcSet={generateSrcSet(fullContainerBgImage, [480, 720, 1080, 1400]) || undefined}
              sizes="100vw"
              width={1200}
              height={675}
              alt={currentSlide.title || 'Editorial banner'}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="h-full w-full object-cover"
              style={{ objectPosition: bgPosition || 'center' }}
            />
          </motion.div>
        </AnimatePresence>
      )}

      {/* Shading & Editorial Readability Scrim (Only active for photographic background or overlay) */}
      {bgType === 'image' && overlayEnabled && (
        <div
          className="absolute inset-0 z-1 pointer-events-none"
          style={{
            backgroundColor: overlayColor || '#000000',
            opacity: overlayOpacity,
          }}
        />
      )}
      {bgType === 'image' && (
        <div
          className="absolute inset-0 z-1 pointer-events-none bg-linear-to-r from-black/75 via-black/40 to-transparent"
          aria-hidden="true"
        />
      )}

      <Container className="relative z-10 h-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 h-full w-full">
          {/* Left Editorial Typography Column */}
          <div className={cn(
            "relative h-full flex flex-col justify-between py-4 sm:py-6 lg:py-8 bg-transparent",
            hasSideHeroImage ? "lg:col-span-6" : "lg:col-span-8"
          )}>
            <div className={cn(
              "relative z-10 flex items-center justify-between shrink-0",
              isLightSlide ? "text-zinc-800" : "text-white"
            )}>
              {badgeLabel ? (
                <Badge
                  variant={isLightSlide ? "neutral" : "accent"}
                  className={isLightSlide ? "border-zinc-300 text-zinc-900 bg-zinc-100/90 font-medium" : ""}
                >
                  {badgeLabel}
                </Badge>
              ) : (
                <Text
                  variant="overline"
                  tone={isLightSlide ? "default" : "inverse"}
                  className={isLightSlide ? "text-zinc-500 font-medium tracking-widest" : ""}
                >
                  Editorial Showcase
                </Text>
              )}
              <Text
                variant="overline"
                tone={isLightSlide ? "default" : "inverse"}
                className={isLightSlide ? "text-zinc-500 font-medium tracking-widest" : ""}
              >
                0{currentIndex + 1} / 0{activeSlides.length}
              </Text>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id || currentIndex}
                variants={fadeUp}
                initial={hasInteractedRef.current ? 'hidden' : false}
                animate="visible"
                exit="exit"
                className={cn(
                  "relative z-10 my-auto py-1 sm:py-2 space-y-2.5 sm:space-y-3",
                  isLightSlide ? "text-zinc-900" : "text-white"
                )}
              >
                {currentSlide.subtitle && (
                  <Text
                    variant="overline"
                    tone={isLightSlide ? "default" : "inverse"}
                    className={cn(
                      "line-clamp-1",
                      isLightSlide ? "text-zinc-600 font-medium tracking-widest" : ""
                    )}
                  >
                    {currentSlide.subtitle}
                  </Text>
                )}
                <Heading
                  level="display"
                  className={cn(
                    "text-2xl sm:text-4xl lg:text-5xl leading-[1.15] sm:leading-[1.18] pb-1 line-clamp-2",
                    isLightSlide ? "text-zinc-950 font-light" : "text-white"
                  )}
                >
                  {currentSlide.title}
                </Heading>
                {currentSlide.description && (
                  <Text
                    variant="lead"
                    tone={isLightSlide ? "default" : "inverse"}
                    className={cn(
                      "max-w-md line-clamp-2 text-sm sm:text-base leading-relaxed pb-0.5",
                      isLightSlide ? "text-zinc-700" : "text-white/85"
                    )}
                  >
                    {currentSlide.description}
                  </Text>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Button
                    variant={primaryBtnStyle === 'outline' ? 'outline' : 'primary'}
                    size="lg"
                    rightIcon={ArrowRight}
                    onClick={() => handleAction(primaryUrl)}
                    style={primaryCustomStyle}
                    className={cn(
                      "cursor-pointer font-medium transition-all shadow-xs",
                      primaryBtnStyle === 'outline' && !primaryBtnColor && (isLightSlide ? "border-zinc-900 text-zinc-900 hover:bg-zinc-100/50" : "border-white text-white hover:bg-white/10")
                    )}
                  >
                    {primaryLabel}
                  </Button>
                  {secondaryLabel && (
                    <Button
                      variant={secondaryBtnStyle === 'fill' ? 'primary' : 'outline'}
                      size="lg"
                      onClick={() => handleAction(secondaryUrl)}
                      style={secondaryCustomStyle}
                      className={cn(
                        "cursor-pointer font-medium transition-all shadow-xs",
                        secondaryBtnStyle === 'outline' && !secondaryBtnColor && (isLightSlide ? "border-zinc-300 text-zinc-900 hover:bg-zinc-100" : "border-white/40 text-white hover:bg-white/15")
                      )}
                    >
                      {secondaryLabel}
                    </Button>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Subtle Slider Controls */}
            <div className={cn(
              "relative z-10 flex items-center justify-between pt-3 shrink-0 border-t",
              isLightSlide ? "border-zinc-200" : "border-white/20"
            )}>
              <div className="flex items-center gap-2">
                {activeSlides.map((slide, idx) => (
                  <button
                    key={slide.id || idx}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={cn(
                      'h-0.5 transition-all duration-normal cursor-pointer',
                      idx === currentIndex
                        ? (isLightSlide ? 'w-8 bg-zinc-900' : 'w-8 bg-white')
                        : (isLightSlide ? 'w-3 bg-zinc-300' : 'w-3 bg-white/40')
                    )}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
                  className={cn(
                    "w-8 h-8 inline-flex items-center justify-center transition-all duration-normal cursor-pointer",
                    isLightSlide
                      ? "bg-zinc-100/90 hover:bg-zinc-200/90 text-zinc-900 border border-zinc-200 shadow-2xs"
                      : "bg-black/35 hover:bg-white/20 text-white border border-white/25 backdrop-blur-xs"
                  )}
                >
                  <Icon icon={isPlaying ? Pause : Play} size="xs" />
                </button>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous slide"
                  className={cn(
                    "w-8 h-8 inline-flex items-center justify-center transition-all duration-normal cursor-pointer",
                    isLightSlide
                      ? "bg-zinc-100/90 hover:bg-zinc-200/90 text-zinc-900 border border-zinc-200 shadow-2xs"
                      : "bg-black/35 hover:bg-white/20 text-white border border-white/25 backdrop-blur-xs"
                  )}
                >
                  <Icon icon={ChevronLeft} size="sm" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next slide"
                  className={cn(
                    "w-8 h-8 inline-flex items-center justify-center transition-all duration-normal cursor-pointer",
                    isLightSlide
                      ? "bg-zinc-100/90 hover:bg-zinc-200/90 text-zinc-900 border border-zinc-200 shadow-2xs"
                      : "bg-black/35 hover:bg-white/20 text-white border border-white/25 backdrop-blur-xs"
                  )}
                >
                  <Icon icon={ChevronRight} size="sm" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Side Image (Fits inside container, edge-to-edge top and bottom of slider) */}
          {hasSideHeroImage && (
            <div
              onClick={() => handleAction(primaryUrl)}
              className="hidden lg:flex lg:col-span-6 h-full relative items-center justify-center lg:justify-end p-0 overflow-hidden cursor-pointer"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSlide.id || currentIndex}
                  variants={heroSlideVariants}
                  initial={hasInteractedRef.current ? 'hidden' : false}
                  animate="visible"
                  exit="exit"
                  className="relative w-full h-full flex items-center justify-center lg:justify-end"
                >
                  <img
                    src={getOptimizedImageUrl(sideHeroImage, { width: 800, quality: 80 })}
                    srcSet={generateSrcSet(sideHeroImage, [480, 720, 960, 1200]) || undefined}
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    width={800}
                    height={800}
                    alt={currentSlide.title}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    className="h-full w-full object-contain"
                    style={{ objectPosition: bgPosition || 'center' }}
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}

export default HeroBannerSlider;
