'use client';

import React, { useMemo, useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { CartItem, Product } from '../types';
import type { CurrencyType } from '../lib/currency';
import { getProductDiscountInfo } from '../utils/productUtils';
import { Button, Container, Heading, Icon, ProductCard, Section, Text } from './ui';

interface DailyOffersSectionProps {
  products?: Product[];
  onProductClick?: (product: Product) => void;
  setCurrentTab?: (tab: string) => void;
  onSelectSale?: () => void;
  currency?: CurrencyType;
  onAddToCart?: (product: Product, quantity: number, vars: Record<string, string>) => void;
  cart?: CartItem[];
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  onViewCart?: () => void;
}

export default function DailyOffersSection({
  products = [],
  onProductClick,
  setCurrentTab,
  onSelectSale,
  currency = 'KSh',
  onAddToCart,
  cart = [],
  wishlist = [],
  onToggleWishlist,
  onViewCart,
}: DailyOffersSectionProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const saleProducts = useMemo(() => {
    return (products || []).filter((p) => {
      if (p.status === 'Draft' || p.status === 'Archived') return false;
      return getProductDiscountInfo(p).isOnSale;
    });
  }, [products]);

  if (saleProducts.length === 0) {
    return null;
  }

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = direction === 'left' ? -380 : 380;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <Section spacing="md" bordered="bottom">
      <Container>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-border">
          <div>
            <Text variant="overline" tone="accent">
              Limited Time Edit
            </Text>
            <div className="mt-2 flex items-baseline gap-3">
              <Heading level="h2">Daily Offers</Heading>
              <Text as="span" variant="caption" tone="muted">
                ({saleProducts.length} pieces)
              </Text>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <Button
              variant="ghost"
              size="sm"
              rightIcon={ArrowRight}
              onClick={() => {
                if (onSelectSale) onSelectSale();
                else if (setCurrentTab) setCurrentTab('store');
              }}
            >
              Explore All Offers
            </Button>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="icon"
                size="sm"
                onClick={() => scroll('left')}
                aria-label="Previous daily offers"
              >
                <Icon icon={ChevronLeft} size="sm" />
              </Button>
              <Button
                variant="icon"
                size="sm"
                onClick={() => scroll('right')}
                aria-label="Next daily offers"
              >
                <Icon icon={ChevronRight} size="sm" />
              </Button>
            </div>
          </div>
        </div>

        <div className="relative">
          <div
            ref={scrollRef}
            className="flex items-stretch gap-4 sm:gap-6 overflow-x-auto scrollbar-none pb-2 scroll-smooth"
          >
            {saleProducts.map((item) => (
              <div key={item.id} className="w-56 sm:w-64 lg:w-72 shrink-0">
                <ProductCard
                  product={item}
                  onSelectProduct={onProductClick}
                  onAddToCart={onAddToCart}
                  cart={cart}
                  wishlist={wishlist}
                  onToggleWishlist={onToggleWishlist}
                  onViewCart={onViewCart || (() => setCurrentTab && setCurrentTab('checkout'))}
                  currency={currency}
                  className="h-full"
                />
              </div>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  );
}
