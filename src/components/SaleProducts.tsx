'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CartItem, Product } from '../types';
import type { CurrencyType } from '../lib/currency';
import { getProductDiscountInfo } from '../utils/productUtils';
import { Container, ProductCard, Section } from './ui';

interface SaleProductsProps {
  products: Product[];
  onProductClick: (product: Product) => void;
  setCurrentTab: (tab: string) => void;
  onSelectSale?: () => void;
  currency?: CurrencyType;
  onAddToCart?: (product: Product, quantity: number, vars: Record<string, string>) => void;
  cart?: CartItem[];
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  onViewCart?: () => void;
}

export default function SaleProducts({
  products,
  onProductClick,
  setCurrentTab,
  onSelectSale,
  currency = 'KSh',
  onAddToCart,
  cart = [],
  wishlist = [],
  onToggleWishlist,
  onViewCart,
}: SaleProductsProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const saleProducts = useMemo(() => {
    return products
      .filter(
        (p) =>
          p.status !== 'Draft' &&
          p.status !== 'Archived' &&
          getProductDiscountInfo(p).isOnSale
      )
      .slice(0, 8);
  }, [products]);

  const [timeLeft, setTimeLeft] = useState({
    days: 7,
    hours: 16,
    minutes: 29,
    seconds: 45,
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        } else if (prev.hours > 0) {
          return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        } else if (prev.days > 0) {
          return { days: prev.days - 1, hours: 23, minutes: 59, seconds: 59 };
        }
        return { days: 7, hours: 16, minutes: 29, seconds: 45 };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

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
  }, [saleProducts]);

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = Math.max(el.clientWidth * 0.75, 280);
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  const handleShopNow = () => {
    if (onSelectSale) {
      onSelectSale();
    } else {
      setCurrentTab('store');
    }
  };

  if (saleProducts.length === 0) return null;

  return (
    <Section spacing="md" tone="subtle" bordered="bottom">
      <Container>
        {/* Clean Promotional Banner matching reference design */}
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#7a0f0f] via-[#a81616] to-[#881212] p-6 sm:p-7 lg:px-10 lg:py-6 shadow-md border border-red-700/30">
          {/* Ambient Bokeh & Lighting Flares on Right (Matching Reference) */}
          <div className="absolute right-0 top-0 bottom-0 w-3/5 bg-[radial-gradient(ellipse_at_85%_50%,rgba(244,114,182,0.32),rgba(251,113,133,0.15)_40%,transparent_75%)] pointer-events-none" />
          <div className="absolute right-16 top-1/2 -translate-y-1/2 w-56 h-48 bg-pink-400/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute right-36 top-1/3 -translate-y-1/2 w-28 h-28 bg-rose-200/25 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 md:gap-8">
            {/* Left: Heading & Subtitle */}
            <div className="text-center md:text-left space-y-1 max-w-md">
              <h2 className="text-2xl sm:text-3xl lg:text-[28px] font-medium text-white tracking-tight leading-tight">
                Limited Time Sale!
              </h2>
              <p className="text-xs sm:text-sm text-red-100/90 font-normal leading-relaxed">
                Shop now and enjoy amazing discounts before it&apos;s too late!
              </p>
            </div>

            {/* Center: 4-Segment Countdown Timer */}
            <div className="flex items-center gap-4 sm:gap-6 lg:gap-8 shrink-0">
              {/* DAYS */}
              <div className="flex flex-col items-center min-w-[38px] sm:min-w-[48px]">
                <span className="text-2xl sm:text-3xl lg:text-4xl font-normal text-white tracking-tight leading-none">
                  {String(timeLeft.days).padStart(2, '0')}
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase font-medium tracking-widest text-white/85 mt-1.5">
                  DAYS
                </span>
              </div>

              {/* HOURS */}
              <div className="flex flex-col items-center min-w-[38px] sm:min-w-[48px]">
                <span className="text-2xl sm:text-3xl lg:text-4xl font-normal text-white tracking-tight leading-none">
                  {String(timeLeft.hours).padStart(2, '0')}
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase font-medium tracking-widest text-white/85 mt-1.5">
                  HOURS
                </span>
              </div>

              {/* MINUTES */}
              <div className="flex flex-col items-center min-w-[38px] sm:min-w-[48px]">
                <span className="text-2xl sm:text-3xl lg:text-4xl font-normal text-white tracking-tight leading-none">
                  {String(timeLeft.minutes).padStart(2, '0')}
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase font-medium tracking-widest text-white/85 mt-1.5">
                  MINUTES
                </span>
              </div>

              {/* SECOND */}
              <div className="flex flex-col items-center min-w-[38px] sm:min-w-[48px]">
                <span className="text-2xl sm:text-3xl lg:text-4xl font-normal text-white tracking-tight leading-none">
                  {String(timeLeft.seconds).padStart(2, '0')}
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase font-medium tracking-widest text-white/85 mt-1.5">
                  SECOND
                </span>
              </div>
            </div>

            {/* Right: SHOP NOW Clean White Crisp Rectangular Button */}
            <div className="shrink-0 w-full sm:w-auto text-center">
              <button
                type="button"
                onClick={handleShopNow}
                className="w-full sm:w-auto px-7 sm:px-9 py-2.5 sm:py-3 bg-white hover:bg-slate-100 text-slate-900 rounded-[3px] text-xs sm:text-sm font-medium uppercase tracking-wider shadow-sm hover:shadow active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap outline-none focus:outline-none"
              >
                SHOP NOW
              </button>
            </div>
          </div>
        </div>

        {/* Carousel Header & Arrow Navigation */}
        <div className="flex items-center justify-between gap-4 mt-6 sm:mt-8 mb-4 px-1">
          <div>
            <span className="text-[11px] font-normal uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Curated Archival Deals
            </span>
            <h3 className="text-sm sm:text-base font-medium text-slate-900 dark:text-white mt-0.5">
              Privileged Markdowns
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleScroll('left')}
              disabled={!canScrollLeft}
              aria-label="Previous sale products"
              className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-95 transition-all flex items-center justify-center cursor-pointer shadow-2xs disabled:opacity-35 disabled:cursor-not-allowed outline-none focus:outline-none"
            >
              <ChevronLeft className="w-4 h-4 stroke-[1.5]" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll('right')}
              disabled={!canScrollRight}
              aria-label="Next sale products"
              className="w-8 h-8 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 active:scale-95 transition-all flex items-center justify-center cursor-pointer shadow-2xs disabled:opacity-35 disabled:cursor-not-allowed outline-none focus:outline-none"
            >
              <ChevronRight className="w-4 h-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* Horizontal Carousel of Discounted Products */}
        <div
          ref={scrollContainerRef}
          className="flex items-stretch gap-4 sm:gap-6 overflow-x-auto scrollbar-none py-2 scroll-smooth snap-x snap-mandatory"
        >
          {saleProducts.map((product) => (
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
                onViewCart={onViewCart || (() => setCurrentTab('checkout'))}
                currency={currency}
                className="h-full"
              />
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
}
