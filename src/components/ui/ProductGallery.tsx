'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Icon } from './Icon';
import { Image } from './Image';
import { Text } from './Typography';

export interface ProductGalleryProps {
  images: string[];
  alt: string;
  ratio?: 'portrait' | 'square' | 'landscape';
  className?: string;
}

/**
 * ProductGallery Component
 * - Vertical thumbnail rail on desktop (`md:flex-row`), horizontal rail on mobile
 * - Hover zoom toggle on main editorial image
 * - Touch/swipe navigation controls for mobile carousel
 */
export const ProductGallery: React.FC<ProductGalleryProps> = ({
  images,
  alt,
  ratio = 'portrait',
  className,
}) => {
  const validImages = images.length > 0 ? images : [''];
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? validImages.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === validImages.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(deltaX) > 40) {
      if (deltaX < 0) handleNext();
      else handlePrev();
    }
    setTouchStartX(null);
  };

  return (
    <div className={cn('flex flex-col-reverse md:flex-row gap-4', className)}>
      {/* Thumbnail Rail */}
      {validImages.length > 1 && (
        <div className="flex md:flex-col gap-3 overflow-x-auto md:overflow-y-auto md:w-20 shrink-0 scrollbar-none">
          {validImages.map((imgUrl, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`View image ${idx + 1} of ${validImages.length}`}
                className={cn(
                  'relative w-16 md:w-20 shrink-0 border transition-all duration-fast cursor-pointer overflow-hidden',
                  'focus-visible:outline-2 focus-visible:outline-accent',
                  isActive
                    ? 'border-accent opacity-100'
                    : 'border-transparent opacity-60 hover:opacity-100'
                )}
              >
                <Image src={imgUrl} alt={`${alt} thumbnail ${idx + 1}`} ratio={ratio} />
              </button>
            );
          })}
        </div>
      )}

      {/* Main Viewport */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseEnter={() => setZoomed(true)}
        onMouseLeave={() => setZoomed(false)}
        className="relative flex-1 bg-surface-subtle overflow-hidden group"
      >
        <div
          className={cn(
            'transition-transform duration-editorial ease-editorial',
            zoomed && 'md:scale-110'
          )}
        >
          <Image
            src={validImages[activeIndex]}
            alt={`${alt} view ${activeIndex + 1}`}
            ratio={ratio}
            priority
          />
        </div>

        {/* Carousel Prev / Next Controls */}
        {validImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-surface/90 border border-border flex items-center justify-center text-foreground hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
            >
              <Icon icon={ChevronLeft} size="sm" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 bg-surface/90 border border-border flex items-center justify-center text-foreground hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
            >
              <Icon icon={ChevronRight} size="sm" />
            </button>

            {/* Mobile Dot Indicator */}
            <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-1.5">
              {validImages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={cn(
                    'h-1 transition-all duration-fast cursor-pointer',
                    idx === activeIndex ? 'w-6 bg-primary' : 'w-2 bg-border-strong'
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

