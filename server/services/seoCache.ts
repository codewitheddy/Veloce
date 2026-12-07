/**
 * seoCache.ts
 *
 * Shared cache-invalidation hub that both seo.ts and products.ts
 * can import without creating a circular dependency.
 *
 * products.ts  →  seoCache.ts  (no circle)
 * seo.ts       →  seoCache.ts  (no circle)
 */

type InvalidateFn = () => void;

const _fns: Set<InvalidateFn> = new Set();

/** Register a cache-invalidation callback (called by seo.ts on startup). */
export function registerSeoInvalidator(fn: InvalidateFn): void {
  _fns.add(fn);
}

/** Call this after any product/category mutation. */
export function invalidateSeoCache(): void {
  for (const fn of _fns) {
    try { fn(); } catch { /* non-fatal */ }
  }
}
