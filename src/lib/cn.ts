import { clsx, type ClassValue } from 'clsx';

/**
 * Lightweight Tailwind CSS class conflict resolver + clsx merger.
 * Ensures later token utilities (e.g. bg-accent vs bg-primary, p-4 vs p-2)
 * cleanly override earlier ones without requiring external runtime dependencies.
 */
const CONFLICT_GROUPS: Array<{ pattern: RegExp; group: string }> = [
  { pattern: /^bg-(background|surface|surface-subtle|surface-muted|foreground|muted|primary|primary-hover|accent|accent-hover|accent-soft|danger|danger-soft|success|success-soft|warning|warning-soft|info|info-soft|transparent|scrim-bottom|scrim-top|scrim-editorial|white|black|gray-\d+|slate-\d+|stone-\d+|indigo-\d+)(\/\d+)?$/, group: 'bg-color' },
  { pattern: /^text-(background|surface|foreground|muted|primary|primary-foreground|accent|accent-foreground|danger|danger-foreground|success|success-foreground|warning|warning-foreground|info|info-foreground|white|black|gray-\d+|slate-\d+|stone-\d+|indigo-\d+)(\/\d+)?$/, group: 'text-color' },
  { pattern: /^text-(2xs|xs|sm|base|md|lg|xl|2xl|3xl|4xl|5xl|6xl)$/, group: 'text-size' },
  { pattern: /^font-(sans|serif|mono)$/, group: 'font-family' },
  { pattern: /^font-(light|normal|medium|semibold|bold|extrabold|black)$/, group: 'font-weight' },
  { pattern: /^tracking-(tighter|tight|normal|wide|wider|widest|editorial)$/, group: 'tracking' },
  { pattern: /^leading-(none|tight|snug|normal|relaxed|loose)$/, group: 'leading' },
  { pattern: /^rounded(-none|-xs|-sm|-md|-lg|-xl|-2xl|-full)?$/, group: 'rounded' },
  { pattern: /^border-(border|border-strong|primary|primary-hover|accent|accent-hover|danger|success|warning|info|transparent|white|black|gray-\d+|slate-\d+|stone-\d+|indigo-\d+)(\/\d+)?$/, group: 'border-color' },
  { pattern: /^shadow(-none|-xs|-sm|-md|-lg|-editorial)?$/, group: 'shadow' },
  { pattern: /^p-\d+(\.\d+)?$/, group: 'p' },
  { pattern: /^px-\d+(\.\d+)?$/, group: 'px' },
  { pattern: /^py-\d+(\.\d+)?$/, group: 'py' },
  { pattern: /^h-\d+(\.\d+)?$/, group: 'h' },
  { pattern: /^w-\d+(\.\d+)?$/, group: 'w' },
];

function getConflictKey(token: string): string | null {
  const parts = token.split(':');
  const core = parts[parts.length - 1];
  const prefix = parts.slice(0, -1).join(':');

  for (const { pattern, group } of CONFLICT_GROUPS) {
    if (pattern.test(core)) {
      return prefix ? `${prefix}:${group}` : group;
    }
  }
  return null;
}

export function cn(...inputs: ClassValue[]): string {
  const raw = clsx(inputs);
  if (!raw) return '';

  const tokens = raw.trim().split(/\s+/);
  const seenKeys = new Map<string, number>();
  const result: string[] = [];

  for (const token of tokens) {
    const key = getConflictKey(token);
    if (key) {
      const prevIdx = seenKeys.get(key);
      if (prevIdx !== undefined) {
        result[prevIdx] = '';
      }
      seenKeys.set(key, result.length);
    }
    result.push(token);
  }

  return result.filter(Boolean).join(' ');
}

/**
 * Strongly-typed Class Variance Authority (CVA) implementation.
 * Supports variants, defaultVariants, and compoundVariants.
 */
type VariantRecord = Record<string, Record<string, ClassValue>>;

type VariantSelection<V extends VariantRecord> = {
  [K in keyof V]?: keyof V[K] | null | undefined;
};

export interface CVAConfig<V extends VariantRecord> {
  variants?: V;
  defaultVariants?: VariantSelection<V>;
  compoundVariants?: Array<
    VariantSelection<V> & {
      class?: ClassValue;
      className?: ClassValue;
    }
  >;
}

export type VariantProps<ComponentFn extends (...args: any) => any> =
   Omit<Parameters<ComponentFn>[0], 'class' | 'className'>;

export function cva<V extends VariantRecord = VariantRecord>(
  base?: ClassValue,
  config?: CVAConfig<V>
) {
  return (
    props?: VariantSelection<V> & { class?: ClassValue; className?: ClassValue }
  ): string => {
    if (!config?.variants) {
      return cn(base, props?.class, props?.className);
    }

    const { variants, defaultVariants, compoundVariants } = config;

    const variantClasses = Object.keys(variants).map((variantKey) => {
      const propValue = props?.[variantKey as keyof V];
      const defaultValue = defaultVariants?.[variantKey as keyof V];
      const selectedKey = (propValue !== undefined && propValue !== null
        ? propValue
        : defaultValue) as string | undefined;

      if (!selectedKey) return '';
      return variants[variantKey]?.[selectedKey] || '';
    });

    const compoundClasses = (compoundVariants || []).map((compound) => {
      const { class: cClass, className: cClassName, ...conditions } = compound;
      const matches = Object.entries(conditions).every(([k, expected]) => {
        const actual =
          props?.[k as keyof V] !== undefined && props?.[k as keyof V] !== null
            ? props?.[k as keyof V]
            : defaultVariants?.[k as keyof V];
        return actual === expected;
      });
      return matches ? cn(cClass, cClassName) : '';
    });

    return cn(base, ...variantClasses, ...compoundClasses, props?.class, props?.className);
  };
}

