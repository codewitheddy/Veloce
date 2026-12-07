'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { CartItem, Product } from '../types';
import type { CurrencyType } from '../lib/currency';
import { cn } from '../lib/cn';
import { Badge, Button, Container, Heading, Icon, ProductCard, Section, Text } from './ui';

interface FeaturedProductsSectionProps {
  products: Product[];
  onProductClick: (product: Product) => void;
  setCurrentTab: (tab: string) => void;
  currency?: CurrencyType;
  onAddToCart?: (product: Product, quantity: number, vars: Record<string, string>) => void;
  cart?: CartItem[];
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  onViewCart?: () => void;
  className?: string;
}

export default function FeaturedProductsSection({
  products,
  onProductClick,
  setCurrentTab,
  currency = 'KSh',
  onAddToCart,
  cart = [],
  wishlist = [],
  onToggleWishlist = () => {},
  onViewCart,
  className = '',
}: FeaturedProductsSectionProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const featuredItems = useMemo(() => {
    return (products || [])
      .filter((p) => {
        if (!p) return false;
        const isInactive =
          p.status === 'Draft' ||
          p.status === 'Archived' ||
          p.status === 'draft' ||
          p.status === 'archived' ||
          (p as any).isHidden ||
          (p as any).isArchived;
        if (isInactive) return false;
        const rawFeatured = p.isFeatured ?? (p as any).is_featured;
        return rawFeatured === true || rawFeatured === 1 || rawFeatured === '1' || rawFeatured === 'true';
      })
      .sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        if (dateB !== dateA) return dateB - dateA;
        return String(b.id).localeCompare(String(a.id));
      })
      .slice(0, 12);
  }, [products]);

  const updateScrollButtons = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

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
  }, [featuredItems]);

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = Math.max(el.clientWidth * 0.75, 280);
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  if (featuredItems.length === 0) return null;

  return (
    <Section spacing="md" bordered="top" className={className}>
      <Container>
        <section aria-label="Featured Products" className="w-full">
          {/* Editorial Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10 pb-4 border-b border-border">
            <div>
              <Text variant="overline" tone="muted">
                Handpicked Spotlight
              </Text>
              <Heading level="h2" className="mt-2">
                Featured Products
              </Heading>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-auto">
              <Button
                variant="outline"
                size="sm"
                rightIcon={ArrowRight}
                onClick={() => setCurrentTab('store')}
              >
                Explore Store
              </Button>
            </div>
          </div>

          {/* Horizontal Slider Track */}
          <div className="relative group/carousel">
            <div className="hidden sm:block absolute left-2 top-1/3 z-20">
              <Button
                variant="icon"
                size="md"
                onClick={() => handleScroll('left')}
                disabled={!canScrollLeft}
                aria-label="Scroll featured products left"
                className="disabled:opacity-0"
              >
                <Icon icon={ChevronLeft} size="sm" />
              </Button>
            </div>

            <div
              ref={scrollContainerRef}
              className={cn(
                'flex items-stretch gap-4 sm:gap-6 overflow-x-auto scrollbar-none pb-2 scroll-smooth snap-x snap-mandatory'
              )}
            >
              {featuredItems.map((product) => (
                <div
                  key={product.id}
                  className="w-56 sm:w-64 lg:w-72 shrink-0 snap-start"
                >
                  <ProductCard
                    product={product}
                    onSelectProduct={onProductClick}
                    onAddToCart={onAddToCart}
                    cart={cart}
                    wishlist={wishlist}
                    onToggleWishlist={onToggleWishlist}
                    onViewCart={onViewCart}
                    currency={currency}
                    extraBadge={<Badge variant="accent">Featured</Badge>}
                    className="h-full"
                  />
                </div>
              ))}
            </div>

            <div className="hidden sm:block absolute right-2 top-1/3 z-20">
              <Button
                variant="icon"
                size="md"
                onClick={() => handleScroll('right')}
                disabled={!canScrollRight}
                aria-label="Scroll featured products right"
                className="disabled:opacity-0"
              >
                <Icon icon={ChevronRight} size="sm" />
              </Button>
            </div>
          </div>
        </section>
      </Container>
    </Section>
  );
}
