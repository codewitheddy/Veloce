'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Edit2, Eye, Heart, ShoppingBag, X } from 'lucide-react';
import type { CartItem, Product } from '../../types';
import { formatPrice, type CurrencyType } from '../../lib/currency';
import {
  checkProductHasVariants,
  getProductDiscountInfo,
  getUnifiedProductVariationGroups,
  resolveColorHex,
} from '../../utils/productUtils';
import { cn } from '../../lib/cn';
import { slideInUp } from '../../lib/motion';
import { Button } from './Button';
import { Badge } from './Feedback';
import { Icon } from './Icon';
import { Image } from './Image';
import { OptionSelector, type ProductOptionGroup } from './OptionSelector';
import { Text } from './Typography';

export interface ProductCardProps {
  product: Product;
  onSelect?: (p: Product) => void;
  onSelectProduct?: (p: Product) => void;
  onAddToCart?: (product: Product, quantity: number, vars: Record<string, string>) => void;
  onToggleWishlist?: (id: string) => void;
  isWishlisted?: boolean;
  wishlist?: string[];
  cart?: CartItem[];
  onViewCart?: () => void;
  onQuickView?: (p: Product) => void;
  /** Default is 'portrait' (4:5). Pass 'square' (1:1), 'landscape' (4:3), or 'category' to adapt per vertical. */
  ratio?: 'portrait' | 'square' | 'landscape' | 'category';
  /** Optional explicit generic options; automatically derived from product.variations / variants if omitted. */
  options?: ProductOptionGroup[];
  currency?: CurrencyType;
  extraBadge?: React.ReactNode;
  showSoldCount?: number;
  darkMode?: boolean;
  className?: string;
  priority?: boolean;
  onEditProduct?: (product: Product) => void;
}

/**
 * Derive generic OptionSelector groups strictly from a Product's configured variants/options
 * so only products with variants show "Quick Add", while non-variant products show "Add to Cart".
 */
function deriveProductOptions(
  product: Product,
  explicitOptions?: ProductOptionGroup[]
): ProductOptionGroup[] {
  if (explicitOptions && explicitOptions.length > 0) {
    return explicitOptions;
  }

  if (!checkProductHasVariants(product)) {
    return [];
  }

  const unifiedGroups = getUnifiedProductVariationGroups(product, false);
  if (unifiedGroups.length === 0) {
    return [];
  }

  return unifiedGroups.map((group) => ({
    name: group.name,
    type: group.isColor ? 'swatch' : 'button',
    values: group.values.map((v) => ({
      id: v.id,
      label: v.name,
      value: v.name,
      swatchHex: group.isColor ? resolveColorHex(v) : undefined,
      available: true,
    })),
  }));
}

/**
 * Editorial ProductCard Component
 * - Image-first, default 4:5 portrait (`ratio="portrait" | "square" | "landscape" | "category"`)
 * - Hover swaps to second image (`product.images[1]`) when available
 * - Shows name, price, optional compare-at price, and semantic badges (New, Sale, Sold out)
 * - Wishlist button with thin-stroke icon
 * - Quick-add opens an inline OptionSelector drawer when options exist
 */
export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelect,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
  isWishlisted: explicitWishlisted,
  wishlist = [],
  cart = [],
  onViewCart,
  onQuickView,
  ratio = 'portrait',
  options: explicitOptions,
  currency,
  extraBadge,
  onEditProduct,
  priority = false,
  className,
}) => {
  const isOutOfStock = product.stock <= 0 || (product as any).stockStatus === 'Out of Stock';
  const primaryImage =
    (product.imageUrl && typeof product.imageUrl === 'string' && product.imageUrl.trim()) ||
    (Array.isArray(product.images) && product.images.find((img) => Boolean(img) && typeof img === 'string' && img.trim())) ||
    (product as any).image_url ||
    (product as any).image ||
    '';
  const secondaryImage =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images.find((img) => Boolean(img) && typeof img === 'string' && img.trim() !== primaryImage)
      : undefined;

  const discountInfo = getProductDiscountInfo(product);
  const rawOriginal = Number((product as any).originalPrice || 0);
  const basePrice = Number(product.price || 0);
  const hasOriginPrice = Boolean(rawOriginal && rawOriginal > basePrice);
  const isOnSale = discountInfo.isOnSale || discountInfo.hasDiscount || hasOriginPrice;
  const activePrice = Number(
    discountInfo.currentPrice !== undefined && !isNaN(discountInfo.currentPrice)
      ? discountInfo.currentPrice
      : basePrice
  );
  const compareAtPrice = discountInfo.originalPrice
    ? Number(discountInfo.originalPrice)
    : hasOriginPrice
    ? rawOriginal
    : null;
  const discountPercentage =
    discountInfo.discountPercent ||
    (compareAtPrice && compareAtPrice > activePrice
      ? Math.round(((compareAtPrice - activePrice) / compareAtPrice) * 100)
      : 0);

  const isNew = Boolean(
    product.createdAt &&
      Date.now() - new Date(product.createdAt).getTime() < 1000 * 60 * 60 * 24 * 21
  );

  const isWishlisted =
    explicitWishlisted !== undefined
      ? explicitWishlisted
      : wishlist.includes(product.id);

  const isInCart = useMemo(() => {
    if (!cart || !Array.isArray(cart) || cart.length === 0) return false;
    const targetId = String(product?.id || '').trim().toLowerCase();
    if (!targetId) return false;
    return cart.some((item) => {
      const cId = String(
        item?.product?.id || (item as any)?.productId || (item as any)?.id || ''
      ).trim().toLowerCase();
      return Boolean(cId && cId === targetId);
    });
  }, [cart, product?.id]);

  const optionGroups = useMemo(
    () => deriveProductOptions(product, explicitOptions),
    [product, explicitOptions]
  );

  const [pickerOpen, setPickerOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const grp of optionGroups) {
      const firstAvailable = grp.values.find((v) => v.available !== false) || grp.values[0];
      if (firstAvailable) initial[grp.name] = firstAvailable.value;
    }
    return initial;
  });

  const handleSelectProduct = () => {
    if (onSelect) onSelect(product);
    else if (onSelectProduct) onSelectProduct(product);
  };

  const handleViewCartClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onViewCart) {
      onViewCart();
    } else {
      window.dispatchEvent(new CustomEvent('veloce_navigate_tab', { detail: 'checkout' }));
    }
  };

  const handleQuickAddClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;

    // If product is already in cart, direct user straight to the cart
    if (isInCart && !justAdded) {
      handleViewCartClick(e);
      return;
    }

    if (optionGroups.length > 0 && !pickerOpen) {
      setPickerOpen(true);
      return;
    }
    if (onAddToCart) {
      onAddToCart(product, 1, selectedOptions);
    } else {
      handleSelectProduct();
      return;
    }
    setPickerOpen(false);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  const handleConfirmInlineOptions = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onAddToCart) {
      onAddToCart(product, 1, selectedOptions);
    } else {
      handleSelectProduct();
    }
    setPickerOpen(false);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  const formatDisplayPrice = (amount: number) => {
    if (currency) return formatPrice(amount, currency);
    return `$${amount.toFixed(2)}`;
  };

  return (
    <article
      onClick={handleSelectProduct}
      className={cn(
        'group relative flex flex-col bg-transparent cursor-pointer select-none',
        className
      )}
    >
      {/* Image Frame */}
      <div className="relative overflow-hidden bg-surface-subtle mb-3.5">
        <Image
          src={primaryImage}
          secondarySrc={secondaryImage}
          alt={product.name}
          ratio={ratio}
          priority={priority}
        />

        {/* Top-Left Editorial Badges (Sold out, Sale, New, In Cart) */}
        <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col items-start gap-1.5">
          {isOutOfStock ? (
            <Badge variant="soldOut">Sold Out</Badge>
          ) : (
            <>
              {isInCart && <Badge variant="success">In Cart</Badge>}
              {isOnSale && discountPercentage > 0 && (
                <Badge variant="sale">-{discountPercentage}%</Badge>
              )}
              {isNew && <Badge variant="neutral">New</Badge>}
              {extraBadge}
            </>
          )}
        </div>

        {/* Top-Right Wishlist & Quick View Actions */}
        <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
          {onToggleWishlist && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product.id);
              }}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              aria-pressed={isWishlisted}
              className={cn(
                'w-9 h-9 flex items-center justify-center transition-all duration-fast cursor-pointer shadow-xs',
                'focus-visible:outline-2 focus-visible:outline-accent',
                isWishlisted
                  ? 'bg-surface text-accent'
                  : 'bg-surface/90 text-foreground opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-surface'
              )}
            >
              <Icon
                icon={Heart}
                size="sm"
                className={cn(isWishlisted && 'fill-current')}
              />
            </button>
          )}

          {onEditProduct && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditProduct(product);
              }}
              aria-label="Edit product specification"
              title="Edit product specification"
              className="w-9 h-9 flex items-center justify-center bg-surface/90 text-foreground opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-surface hover:text-accent shadow-xs transition-all duration-fast cursor-pointer focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Icon icon={Edit2} size="sm" />
            </button>
          )}

          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickView(product);
              }}
              aria-label="Quick view product"
              className="w-9 h-9 hidden sm:flex items-center justify-center bg-surface/90 text-foreground opacity-0 group-hover:opacity-100 hover:bg-surface shadow-xs transition-all duration-fast cursor-pointer focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Icon icon={Eye} size="sm" />
            </button>
          )}
        </div>

        {/* Bottom Quick-Add / View Cart Trigger Bar */}
        {!pickerOpen && (
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 z-10 p-2.5 lg:p-3 transition-all duration-normal ease-standard',
              isInCart || justAdded
                ? 'translate-y-0 opacity-100'
                : 'lg:translate-y-full lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100'
            )}
          >
            <Button
              variant={justAdded ? 'accent' : isInCart ? 'primary' : 'primary'}
              size="sm"
              fullWidth={'true' as any}
              disabled={isOutOfStock}
              leftIcon={justAdded ? Check : ShoppingBag}
              rightIcon={!justAdded && isInCart ? ArrowRight : undefined}
              onClick={isInCart && !justAdded ? handleViewCartClick : handleQuickAddClick}
              className={cn(
                'backdrop-blur-xs shadow-xs transition-colors duration-fast',
                justAdded
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-transparent'
                  : isInCart
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-transparent'
                  : 'bg-surface/95 text-foreground border-transparent hover:bg-primary hover:text-primary-foreground hover:border-transparent'
              )}
            >
              {isOutOfStock
                ? 'Sold Out'
                : justAdded
                ? 'Added to Cart'
                : isInCart
                ? 'View Cart'
                : optionGroups.length > 0
                ? 'Quick Add'
                : 'Add to Cart'}
            </Button>
          </div>
        )}

        {/* Inline Option Picker Drawer (when Quick-Add is clicked on a product with options) */}
        <AnimatePresence>
          {pickerOpen && (
            <motion.div
              variants={slideInUp}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-0 bottom-0 z-20 bg-surface/98 backdrop-blur-xs border-t border-border p-3.5 shadow-editorial space-y-3"
            >
              <div className="flex items-center justify-between">
                <Text variant="overline" tone="muted">
                  Select Options
                </Text>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPickerOpen(false);
                  }}
                  aria-label="Close option picker"
                  className="text-muted hover:text-foreground p-0.5 cursor-pointer"
                >
                  <Icon icon={X} size="xs" />
                </button>
              </div>

              <OptionSelector
                compact
                options={optionGroups}
                selectedValues={selectedOptions}
                onChange={(optName, val) =>
                  setSelectedOptions((prev) => ({ ...prev, [optName]: val }))
                }
              />

              <Button
                variant="primary"
                size="sm"
                fullWidth={'true' as any}
                leftIcon={ShoppingBag}
                onClick={handleConfirmInlineOptions}
              >
                Add to Cart — {formatDisplayPrice(activePrice)}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Editorial Product Meta */}
      <div className="flex flex-col gap-1 px-0.5">
        <h3 className="font-sans text-sm font-normal text-foreground group-hover:text-accent transition-colors duration-fast line-clamp-1">
          {product.name}
        </h3>

        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0">
            <span
              className={cn(
                'font-sans text-sm font-normal whitespace-nowrap',
                isOnSale ? 'text-danger' : 'text-foreground'
              )}
            >
              {formatDisplayPrice(activePrice)}
            </span>
            {isOnSale && compareAtPrice && (
              <span className="font-sans text-xs font-light text-muted line-through whitespace-nowrap">
                {formatDisplayPrice(compareAtPrice)}
              </span>
            )}
          </div>

          {/* Desktop/Tablet stock notice: sits beside price when space permits */}
          {product.stock > 0 && product.stock <= 3 && (
            <span className="hidden sm:inline-block text-2xs uppercase tracking-wider text-accent font-normal whitespace-nowrap shrink-0">
              Only {product.stock} left
            </span>
          )}
        </div>

        {/* Mobile stock notice: placed on its own line beneath price so it never squeezes or breaks the prices */}
        {product.stock > 0 && product.stock <= 3 && (
          <div className="sm:hidden flex items-center -mt-0.5">
            <span className="text-2xs uppercase tracking-wider text-accent font-normal whitespace-nowrap">
              Only {product.stock} left
            </span>
          </div>
        )}
      </div>
    </article>
  );
};

export default ProductCard;
