'use client';

import React, { useState, useEffect } from 'react';
import { ImageOff } from 'lucide-react';
import { cva, cn, type VariantProps } from '../../lib/cn';
import { Icon } from './Icon';
import {
  getOptimizedImageUrl,
  generateSrcSet,
  getResponsiveSizes,
} from '../../utils/imageUtils';

export const imageWrapperVariants = cva(
  'relative overflow-hidden bg-surface-subtle select-none',
  {
    variants: {
      ratio: {
        portrait: 'aspect-4/5',
        square: 'aspect-square',
        landscape: 'aspect-4/3',
        wide: 'aspect-16/9',
        category: 'aspect-category',
        auto: '',
      },
      rounded: {
        none: 'rounded-none',
        sm: 'rounded-sm',
        md: 'rounded-md',
        lg: 'rounded-lg',
      },
    },
    defaultVariants: {
      ratio: 'portrait',
      rounded: 'none',
    },
  }
);

export interface ImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'>,
    VariantProps<typeof imageWrapperVariants> {
  src?: string | null;
  secondarySrc?: string | null;
  alt: string;
  priority?: boolean;
  scrim?: 'none' | 'bottom' | 'top' | 'editorial';
  wrapperClassName?: string;
  fallbackLabel?: string;
  responsiveType?: 'grid_card' | 'hero' | 'thumbnail' | 'detail' | 'carousel';
  targetWidth?: number;
  targetQuality?: number;
}

/**
 * Editorial Image Wrapper
 * - Aspect ratios: portrait (4:5 default), square (1:1), landscape (4:3), wide (16:9), category (dynamic)
 * - Immediate progressive rendering on slow 2G/3G connections (eliminates blank gray boxes)
 * - Auto-optimized WebP generation and responsive srcSet
 * - Background placeholder prevents Cumulative Layout Shift (CLS)
 * - Graceful self-healing fallback when network is slow (retries clean URL without query parameters)
 * - Optional `secondarySrc` for hover image swap
 * - Optional WCAG AA gradient scrim for text overlays
 */
export const Image: React.FC<ImageProps> = ({
  src,
  secondarySrc,
  alt,
  ratio = 'portrait',
  rounded = 'none',
  priority = false,
  scrim = 'none',
  className,
  wrapperClassName,
  fallbackLabel,
  responsiveType = 'grid_card',
  targetWidth,
  targetQuality,
  srcSet: explicitSrcSet,
  sizes: explicitSizes,
  ...props
}) => {
  const resolveInitialSrc = (url?: string | null): string => {
    if (!url || typeof url !== 'string' || !url.trim()) return '';
    return (
      getOptimizedImageUrl(url, {
        width: targetWidth || 420,
        quality: targetQuality || 80,
      }) || url.trim()
    );
  };

  const [activeSrc, setActiveSrc] = useState<string>(() => resolveInitialSrc(src));
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const [retryStage, setRetryStage] = useState(0);

  const [activeSecondarySrc, setActiveSecondarySrc] = useState<string>(() =>
    secondarySrc && secondarySrc !== src ? resolveInitialSrc(secondarySrc) : ''
  );
  const [secondaryRequested, setSecondaryRequested] = useState(false);
  const [secondaryLoaded, setSecondaryLoaded] = useState(false);
  const [secondaryErrored, setSecondaryErrored] = useState(false);

  // Initial and reactive URL calculation
  useEffect(() => {
    if (!src || typeof src !== 'string' || !src.trim()) {
      setActiveSrc('');
      setErrored(true);
      return;
    }
    const initial = resolveInitialSrc(src);

    setActiveSrc(initial);
    setLoaded(false);
    setErrored(false);
    setRetryStage(0);
  }, [src, targetWidth, targetQuality]);

  useEffect(() => {
    if (!secondarySrc || secondarySrc === src || typeof secondarySrc !== 'string' || !secondarySrc.trim()) {
      setActiveSecondarySrc('');
      return;
    }
    const initialSec = resolveInitialSrc(secondarySrc);

    setActiveSecondarySrc(initialSec);
    setSecondaryLoaded(false);
    setSecondaryErrored(false);
  }, [secondarySrc, src, targetWidth, targetQuality]);

  // Self-healing error handler: tries fallback formats before ever displaying a broken image box
  const handlePrimaryError = () => {
    // Stage 1: Try raw clean URL stripped of any query params or transforms
    if (retryStage === 0) {
      const cleanRaw = (src || '').split('?')[0].split('#')[0];
      if (cleanRaw && cleanRaw !== activeSrc) {
        setRetryStage(1);
        setActiveSrc(cleanRaw);
        return;
      }
    }

    // Stage 2: If WebP failed on /uploads/, attempt JPG companion
    if (retryStage <= 1 && activeSrc.includes('/uploads/') && activeSrc.endsWith('.webp')) {
      setRetryStage(2);
      setActiveSrc(activeSrc.replace(/\.webp$/i, '.jpg'));
      return;
    }

    // Stage 3: If JPG failed on /uploads/, attempt PNG companion
    if (retryStage <= 2 && activeSrc.includes('/uploads/') && (activeSrc.endsWith('.jpg') || activeSrc.endsWith('.jpeg'))) {
      setRetryStage(3);
      setActiveSrc(activeSrc.replace(/\.jpe?g$/i, '.png'));
      return;
    }

    // Stage 4: If PNG failed on /uploads/, attempt WebP companion
    if (retryStage <= 3 && activeSrc.includes('/uploads/') && activeSrc.endsWith('.png')) {
      setRetryStage(4);
      setActiveSrc(activeSrc.replace(/\.png$/i, '.webp'));
      return;
    }

    // Stage 5: Try original raw source verbatim before failing
    if (retryStage <= 4 && src && src !== activeSrc) {
      setRetryStage(5);
      setActiveSrc(src);
      return;
    }

    // All retries failed
    setErrored(true);
  };

  const handleSecondaryError = () => {
    const cleanSec = (secondarySrc || '').split('?')[0].split('#')[0];
    if (cleanSec && cleanSec !== activeSecondarySrc) {
      setActiveSecondarySrc(cleanSec);
      return;
    }
    setSecondaryErrored(true);
  };

  const hasValidSrc = Boolean(activeSrc) && !errored;
  const hasSecondary = Boolean(activeSecondarySrc) && !secondaryErrored && activeSecondarySrc !== activeSrc;

  // Generate srcSet safely. CRITICAL: Never pass empty string `""` to srcSet on <img>
  // because browsers will fail image selection and immediately trigger onError.
  const rawSrcSet =
    retryStage === 0 && hasValidSrc && src && !src.startsWith('data:')
      ? generateSrcSet(src)
      : undefined;

  const computedSrcSet = explicitSrcSet || (rawSrcSet && rawSrcSet.trim().length > 0 ? rawSrcSet.trim() : undefined);
  const computedSizes = computedSrcSet ? (explicitSizes || getResponsiveSizes(responsiveType)) : undefined;

  const defaultDimensions = (() => {
    switch (ratio) {
      case 'square':
        return { width: 420, height: 420 };
      case 'landscape':
        return { width: 560, height: 420 };
      case 'wide':
        return { width: 640, height: 360 };
      case 'portrait':
      default:
        return { width: 420, height: 525 };
    }
  })();

  return (
    <div
      onMouseEnter={() => {
        if (hasSecondary && !secondaryRequested) setSecondaryRequested(true);
      }}
      onFocus={() => {
        if (hasSecondary && !secondaryRequested) setSecondaryRequested(true);
      }}
      className={cn(imageWrapperVariants({ ratio, rounded }), 'group/image relative', wrapperClassName)}
    >
      {/* Background skeleton/placeholder: stays in z-0 to prevent CLS without covering incoming image bytes */}
      {hasValidSrc && !loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 animate-pulse bg-surface-muted pointer-events-none"
        />
      )}

      {hasValidSrc ? (
        <>
          <img
            src={activeSrc}
            srcSet={computedSrcSet}
            sizes={computedSizes}
            alt={alt}
            width={props.width ?? defaultDimensions.width}
            height={props.height ?? defaultDimensions.height}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'low'}
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={handlePrimaryError}
            className={cn(
              'relative z-1 h-full w-full object-cover transition-opacity duration-300 ease-out',
              loaded ? 'opacity-100' : 'opacity-90',
              hasSecondary
                ? 'group-hover/image:opacity-0'
                : 'group-hover/image:scale-103 transition-transform duration-editorial ease-editorial',
              className
            )}
            {...props}
          />
          {hasSecondary && secondaryRequested && (
            <img
              src={activeSecondarySrc}
              alt={`${alt} alternate view`}
              width={props.width ?? defaultDimensions.width}
              height={props.height ?? defaultDimensions.height}
              loading="lazy"
              decoding="async"
              fetchPriority="low"
              referrerPolicy="no-referrer"
              onLoad={() => setSecondaryLoaded(true)}
              onError={handleSecondaryError}
              className={cn(
                'absolute inset-0 z-2 h-full w-full object-cover opacity-0 transition-opacity duration-300 ease-editorial pointer-events-none',
                secondaryLoaded && 'group-hover/image:opacity-100 group-hover/image:pointer-events-auto',
                className
              )}
            />
          )}
        </>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-surface-subtle p-4 text-center text-muted">
          <Icon icon={ImageOff} size="lg" tone="muted" />
          <span className="text-2xs uppercase tracking-widest text-muted font-mono font-medium">
            {fallbackLabel || alt || 'No Image'}
          </span>
        </div>
      )}

      {/* Optional gradient scrim for text over image contrast */}
      {scrim !== 'none' && (
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-0 z-10',
            scrim === 'bottom' && 'bg-scrim-bottom',
            scrim === 'top' && 'bg-scrim-top',
            scrim === 'editorial' && 'bg-scrim-editorial'
          )}
        />
      )}
    </div>
  );
};
