import React, { useState, useEffect } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { getOptimizedImageUrl, generateSrcSet, getResponsiveSizes } from '../utils/imageUtils';

export interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string | null;
  alt: string;
  width?: number | string;
  height?: number | string;
  aspectRatio?: string;
  aspectRatioClassName?: string;
  containerClassName?: string;
  placeholderColor?: string;
  responsiveType?: 'grid_card' | 'hero' | 'thumbnail' | 'detail' | 'carousel';
  targetWidth?: number;
  priority?: boolean;
  fallbackSrc?: string | null;
}

export const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt,
  width,
  height,
  aspectRatio,
  aspectRatioClassName = '',
  className = '',
  containerClassName = '',
  placeholderColor = 'bg-slate-100 dark:bg-slate-800/80',
  responsiveType = 'grid_card',
  targetWidth,
  priority = false,
  loading,
  decoding = 'async',
  style,
  srcSet: explicitSrcSet,
  sizes: explicitSizes,
  fallbackSrc,
  onLoad,
  onError,
  ...props
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [activeSrc, setActiveSrc] = useState<string>('');
  const [retryStage, setRetryStage] = useState(0);

  // Normalize src safely to guard against null, undefined, and non-string inputs
  const rawSrc = typeof src === 'string' && src.trim()
    ? src.trim()
    : (typeof fallbackSrc === 'string' && fallbackSrc.trim() ? fallbackSrc.trim() : '');
  const hasValidSrc = Boolean(rawSrc);

  useEffect(() => {
    if (!hasValidSrc) {
      setActiveSrc('');
      setHasError(false);
      return;
    }
    const initial = getOptimizedImageUrl(rawSrc, {
      width: targetWidth || (typeof width === 'number' ? width : 600),
    }) || rawSrc;

    setActiveSrc(initial);
    setIsLoaded(false);
    setHasError(false);
    setRetryStage(0);
  }, [rawSrc, targetWidth, width]);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    setIsLoaded(true);
    if (onLoad) onLoad(e);
  };

  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    // Stage 1: Try clean raw URL without query params or transforms
    if (retryStage === 0) {
      const cleanRaw = rawSrc.split('?')[0].split('#')[0];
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

    // Stage 3: If JPG failed, attempt PNG companion
    if (retryStage <= 2 && activeSrc.includes('/uploads/') && activeSrc.endsWith('.jpg')) {
      setRetryStage(3);
      setActiveSrc(activeSrc.replace(/\.jpg$/i, '.png'));
      return;
    }

    // Stage 4: Try explicit fallbackSrc if different from activeSrc
    if (retryStage <= 3 && fallbackSrc && typeof fallbackSrc === 'string' && fallbackSrc.trim() && fallbackSrc.trim() !== activeSrc) {
      setRetryStage(4);
      setActiveSrc(fallbackSrc.trim());
      return;
    }

    setHasError(true);
    if (onError) onError(e);
  };

  const computedSrcSet =
    explicitSrcSet ||
    (hasValidSrc && retryStage === 0 && !activeSrc.startsWith('data:') ? generateSrcSet(activeSrc) : undefined);
  const computedSizes = explicitSizes || getResponsiveSizes(responsiveType);

  const effectiveLoading = 'eager';
  const effectiveFetchPriority = 'high';

  const containerStyle: React.CSSProperties = {
    ...(aspectRatio ? { aspectRatio } : {}),
    ...style,
  };

  return (
    <div
      className={`relative overflow-hidden w-full h-full flex items-center justify-center ${aspectRatioClassName} ${containerClassName}`}
      style={containerStyle}
    >
      {/* Smooth Skeleton / Blur-up background placeholder to prevent CLS */}
      {!isLoaded && !hasError && hasValidSrc && (
        <div
          className={`absolute inset-0 z-0 animate-pulse pointer-events-none ${placeholderColor} flex items-center justify-center`}
        >
          <div className="w-full h-full bg-slate-200/80 dark:bg-slate-800/80" />
        </div>
      )}

      {/* Fallback view on broken image error or missing source */}
      {hasError || !hasValidSrc ? (
        <div
          className={`w-full h-full min-h-[60px] flex flex-col items-center justify-center p-2 text-slate-400 dark:text-slate-500 ${placeholderColor}`}
        >
          <ImageIcon className="h-6 w-6 opacity-40 mb-1" />
          <span className="text-[9px] font-mono uppercase tracking-wider opacity-60">Image Unavailable</span>
        </div>
      ) : (
        <img
          src={activeSrc || rawSrc}
          srcSet={computedSrcSet}
          sizes={computedSizes}
          alt={alt || 'Product image'}
          width={width}
          height={height}
          loading={effectiveLoading}
          decoding={decoding}
          fetchPriority={effectiveFetchPriority}
          onLoad={handleLoad}
          onError={handleError}
          className={`relative z-1 transition-all duration-300 ease-out ${
            className.includes('object-') ? '' : 'object-cover'
          } object-center ${
            isLoaded
              ? 'blur-0 scale-100 opacity-100'
              : 'scale-[1.01] opacity-90'
          } ${className}`}
          referrerPolicy="no-referrer"
          {...props}
        />
      )}
    </div>
  );
};

export default LazyImage;
