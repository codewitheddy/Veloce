'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { CartItem, Order, Product } from '../types';
import type { CurrencyType } from '../lib/currency';
import { Badge, Button, Container, Heading, ProductCard, Section, Text } from './ui';

interface BestSellingByCategoryProps {
  products: Product[];
  orders?: Order[];
  onProductClick: (product: Product) => void;
  setCurrentTab: (tab: string) => void;
  onSelectCategory?: (category: string, subcategory?: string) => void;
  currency?: CurrencyType;
  onAddToCart?: (product: Product, quantity: number, vars: Record<string, string>) => void;
  cart?: CartItem[];
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  onViewCart?: () => void;
}

export default function BestSellingByCategory({
  products,
  orders = [],
  onProductClick,
  setCurrentTab,
  onSelectCategory,
  currency = 'KSh',
  onAddToCart,
  cart = [],
  wishlist = [],
  onToggleWishlist,
  onViewCart,
}: BestSellingByCategoryProps) {
  const activeProducts = React.useMemo(
    () => products.filter((p) => p.status !== 'Draft' && p.status !== 'Archived'),
    [products]
  );

  const salesMap = React.useMemo(() => {
    const map: Record<string, number> = {};
    orders.forEach((order) => {
      if (order.status === 'cancelled') return;
      order.items?.forEach((item) => {
        if (item.productId) {
          map[item.productId] = (map[item.productId] || 0) + (item.quantity || 1);
        }
      });
    });
    return map;
  }, [orders]);

  const categories = Array.from(new Set(activeProducts.map((p) => p.category))).filter(
    Boolean
  );

  const categorizedBestSellers = categories
    .map((category) => {
      const categoryProducts = activeProducts
        .filter((p) => p.category === category)
        .sort((a, b) => {
          const soldA = salesMap[a.id] || 0;
          const soldB = salesMap[b.id] || 0;
          if (soldB !== soldA) return soldB - soldA;

          const scoreA = (a.rating || 0) * (a.reviewsCount || 1);
          const scoreB = (b.rating || 0) * (b.reviewsCount || 1);
          return scoreB - scoreA;
        })
        .slice(0, 4);

      const totalCategorySales = categoryProducts.reduce(
        (sum, p) => sum + (salesMap[p.id] || 0),
        0
      );

      return {
        category,
        products: categoryProducts,
        totalCategorySales,
      };
    })
    .filter((group) => group.products.length > 0)
    .sort((a, b) => b.totalCategorySales - a.totalCategorySales)
    .slice(0, 4);

  if (categorizedBestSellers.length === 0) return null;

  return (
    <Section spacing="md" bordered="bottom">
      <Container>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 sm:mb-12 gap-4 pb-5 border-b border-border">
          <div>
            <Text variant="overline" tone="muted">
              Curated Edit
            </Text>
            <Heading level="h2" className="mt-2">
              Best Sellers
            </Heading>
          </div>
          <Button
            variant="outline"
            size="sm"
            rightIcon={ArrowRight}
            onClick={() => setCurrentTab('store')}
          >
            View Full Catalog
          </Button>
        </div>

        <div className="space-y-14">
          {categorizedBestSellers.map(({ category, products: categoryProducts }) => (
            <div key={category} className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectCategory) onSelectCategory(category);
                    else setCurrentTab('store');
                  }}
                  className="flex items-center gap-3 min-w-0 group cursor-pointer text-left"
                >
                  <Heading
                    level="h3"
                    className="group-hover:text-accent transition-colors truncate"
                  >
                    {category}
                  </Heading>
                  <span className="w-8 h-px bg-border-strong group-hover:w-12 group-hover:bg-accent transition-all hidden sm:inline-block" />
                </button>
                <Button
                  variant="ghost"
                  size="sm"
                  rightIcon={ArrowRight}
                  onClick={() => {
                    if (onSelectCategory) onSelectCategory(category);
                    else setCurrentTab('store');
                  }}
                >
                  Shop {category}
                </Button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {categoryProducts.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelectProduct={onProductClick}
                    onAddToCart={onAddToCart}
                    cart={cart}
                    wishlist={wishlist}
                    onToggleWishlist={onToggleWishlist}
                    onViewCart={onViewCart || (() => setCurrentTab('checkout'))}
                    currency={currency}
                    extraBadge={
                      index === 0 ? <Badge variant="primary">#1 Pick</Badge> : undefined
                    }
                    className="h-full"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
}
