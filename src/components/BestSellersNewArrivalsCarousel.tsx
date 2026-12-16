'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CartItem, Product } from '../types';
import type { CurrencyType } from '../lib/currency';
import { cn } from '../lib/cn';
import { Badge, Button, Heading, Icon, ProductCard, Text } from './ui';

interface BestSellersNewArrivalsCarouselProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onAddToCart?: (product: Product, quantity: number, vars: Record<string, string>) => void;
  cart?: CartItem[];
  onViewCart?: () => void;
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  className?: string;
  darkMode?: boolean;
  currency?: CurrencyType;
}

export default function BestSellersNewArrivalsCarousel({
  products,
  onSelectProduct,
  onAddToCart,
  cart = [],
  onViewCart,
  wishlist = [],
  onToggleWishlist = () => {},
  className = '',
  currency = 'KSh',
}: BestSellersNewArrivalsCarouselProps) {
  const [activeTab, setActiveTab] = useState<'bestsellers' | 'newarrivals' | 'all'>('bestsellers');
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const bestSellers = React.useMemo(() => {
    return [...products]
      .filter((p) => p.status !== 'Draft' && p.status !== 'Archived')
      .sort((a, b) => {
        const scoreA = (a.rating || 0) * 20 + (a.reviewsCount || 0) * 3;
        const scoreB = (b.rating || 0) * 20 + (b.reviewsCount || 0) * 3;
        return scoreB - scoreA;
      })
      .slice(0, 12);
  }, [products]);

  const newArrivals = React.useMemo(() => {
    return [...products]
      .filter((p) => p.status !== 'Draft' && p.status !== 'Archived')
      .sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (dateB !== dateA) return dateB - dateA;
        return String(b.id).localeCompare(String(a.id));
      })
      .slice(0, 12);
  }, [products]);

  const allFeatured = React.useMemo(() => {
    const featured = [...products]
      .filter((p) => {
        if (p.status === 'Draft' || p.status === 'Archived') return false;
        return p.isFeatured === true || (p as any).is_featured === true ||
          p.isFeatured === (1 as any) || (p as any).is_featured === 1;
      })
      .sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      })
      .slice(0, 14);
    // Fall back to newest products if none are featured yet
    if (featured.length > 0) return featured;
    return [...products]
      .filter((p) => p.status !== 'Draft' && p.status !== 'Archived')
      .slice(0, 14);
  }, [products]);

  const displayedProducts =
    activeTab === 'bestsellers'
      ? bestSellers
      : activeTab === 'newarrivals'
      ? newArrivals
      : allFeatured;

  const updateScrollButtons = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ left: 0, behavior: 'smooth' });
    const timer = window.setTimeout(updateScrollButtons, 150);
    return () => window.clearTimeout(timer);
  }, [activeTab, displayedProducts.length]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    updateScrollButtons();
    el.addEventListener('scroll', updateScrollButtons, { passive: true });
    window.addEventListener('resize', updateScrollButtons);
    return () => {
      el.removeEventListener('scroll', updateScrollButtons);
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [displayedProducts]);

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = Math.max(el.clientWidth * 0.75, 280);
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  if (displayedProducts.length === 0) return null;

  return (
    <section
      className={cn('w-full', className)}
      aria-label="Best Sellers and New Arrivals"
    >
      {/* Editorial Header + Minimalist Underline Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 sm:mb-10 pb-4 border-b border-border">
        <div>
          <Text variant="overline" tone="muted">
            Weekly Curation
          </Text>
          <Heading level="h2" className="mt-2">
            Trending &amp; New In
          </Heading>
        </div>

        {/* Underline Tab Switcher */}
        <div
          role="tablist"
          aria-label="Product showcase tabs"
          className="flex items-center gap-6 sm:gap-8 overflow-x-auto scrollbar-none"
        >
          {[
            { id: 'bestsellers', label: 'Best Sellers', count: bestSellers.length },
            { id: 'newarrivals', label: 'New Arrivals', count: newArrivals.length },
            { id: 'all', label: 'Featured', count: allFeatured.length },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={cn(
                  'relative pb-3 text-xs uppercase tracking-widest transition-colors cursor-pointer whitespace-nowrap',
                  isActive
                    ? 'text-foreground font-medium'
                    : 'text-muted hover:text-foreground font-normal'
                )}
              >
                <span>{tab.label}</span>
                <sup className="ml-1 text-2xs text-muted">{tab.count}</sup>
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-px h-0.5 bg-primary" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Carousel Wrapper with Side Navigation */}
      <div className="relative group/carousel">
        <div className="hidden sm:block absolute left-2 top-1/3 z-20">
          <Button
            variant="icon"
            size="md"
            onClick={() => handleScroll('left')}
            disabled={!canScrollLeft}
            aria-label="Scroll left"
            className="disabled:opacity-0"
          >
            <Icon icon={ChevronLeft} size="sm" />
          </Button>
        </div>

        <div
          ref={scrollContainerRef}
          className="flex items-stretch gap-4 sm:gap-6 overflow-x-auto scrollbar-none pb-2 scroll-smooth snap-x snap-mandatory"
        >
          {displayedProducts.map((product, index) => {
            const extraBadge =
              activeTab === 'newarrivals' ? (
                <Badge variant="neutral">New</Badge>
              ) : activeTab === 'all' ? (
                <Badge variant="accent">Featured</Badge>
              ) : index < 3 ? (
                <Badge variant="accent">Trending</Badge>
              ) : undefined;

            return (
              <div
                key={product.id}
                className="w-56 sm:w-64 lg:w-72 shrink-0 snap-start"
              >
                <ProductCard
                  product={product}
                  onSelectProduct={onSelectProduct}
                  onAddToCart={onAddToCart}
                  cart={cart}
                  wishlist={wishlist}
                  onToggleWishlist={onToggleWishlist}
                  onViewCart={onViewCart}
                  currency={currency}
                  extraBadge={extraBadge}
                  priority={index < 2}
                  className="h-full"
                />
              </div>
            );
          })}
        </div>

        <div className="hidden sm:block absolute right-2 top-1/3 z-20">
          <Button
            variant="icon"
            size="md"
            onClick={() => handleScroll('right')}
            disabled={!canScrollRight}
            aria-label="Scroll right"
            className="disabled:opacity-0"
          >
            <Icon icon={ChevronRight} size="sm" />
          </Button>
        </div>
      </div>
    </section>
  );
}
