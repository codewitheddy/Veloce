import type { Transition, Variants } from 'motion/react';

/**
 * Shared Motion Tokens
 * Mirrors the CSS custom properties in src/index.css (@theme).
 * Keeps storefront hero sliders, product cards, modals, and drawers subtle
 * so photography remains the focus.
 */
export const MOTION_DURATIONS = {
  fast: 0.15,
  normal: 0.26,
  slow: 0.42,
  editorial: 0.7,
} as const;

export const MOTION_EASINGS = {
  standard: [0.22, 1, 0.36, 1] as [number, number, number, number],
  editorial: [0.16, 1, 0.3, 1] as [number, number, number, number],
  exit: [0.4, 0, 1, 1] as [number, number, number, number],
} as const;

export const TRANSITIONS: Record<string, Transition> = {
  fast: {
    duration: MOTION_DURATIONS.fast,
    ease: MOTION_EASINGS.standard,
  },
  normal: {
    duration: MOTION_DURATIONS.normal,
    ease: MOTION_EASINGS.standard,
  },
  slow: {
    duration: MOTION_DURATIONS.slow,
    ease: MOTION_EASINGS.editorial,
  },
  editorial: {
    duration: MOTION_DURATIONS.editorial,
    ease: MOTION_EASINGS.editorial,
  },
};

/**
 * Fade-up preset for editorial headings, cards, and sections.
 */
export const fadeUp: Variants = {
  hidden: {
    opacity: 0,
    y: 14,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: TRANSITIONS.slow,
  },
  exit: {
    opacity: 0,
    y: 8,
    transition: TRANSITIONS.fast,
  },
};

/**
 * Subtle opacity-only fade preset.
 */
export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: TRANSITIONS.normal,
  },
  exit: {
    opacity: 0,
    transition: TRANSITIONS.fast,
  },
};

/**
 * Scale-in preset for modals, popovers, and quick-add drawers.
 */
export const scaleIn: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.97,
    y: 6,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: TRANSITIONS.normal,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 4,
    transition: TRANSITIONS.fast,
  },
};

/**
 * Slide-in presets for filter panels, side drawers, and inline option pickers.
 */
export const slideInRight: Variants = {
  hidden: { opacity: 0, x: 24 },
  visible: {
    opacity: 1,
    x: 0,
    transition: TRANSITIONS.slow,
  },
  exit: {
    opacity: 0,
    x: 16,
    transition: TRANSITIONS.fast,
  },
};

export const slideInUp: Variants = {
  hidden: { opacity: 0, y: '100%' },
  visible: {
    opacity: 1,
    y: 0,
    transition: TRANSITIONS.normal,
  },
  exit: {
    opacity: 0,
    y: '100%',
    transition: TRANSITIONS.fast,
  },
};

/**
 * Stagger container & item presets for product grids and lookbooks.
 */
export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.03,
    },
  },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: TRANSITIONS.normal,
  },
};

/**
 * Subtle hero crossfade transition so photography stays the focus.
 */
export const heroSlideVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: TRANSITIONS.editorial,
  },
  exit: {
    opacity: 0,
    transition: TRANSITIONS.slow,
  },
};

/**
 * Helper to respect prefers-reduced-motion in JavaScript-driven animations.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getMotionProps(variants: Variants = fadeUp) {
  if (prefersReducedMotion()) {
    return {
      initial: false as const,
      animate: 'visible' as const,
      variants,
    };
  }
  return {
    initial: 'hidden' as const,
    animate: 'visible' as const,
    exit: 'exit' as const,
    variants,
  };
}

