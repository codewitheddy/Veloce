import React from 'react';
import { cva, cn, type VariantProps } from '../../lib/cn';

/* ==========================================================================
   CONTAINER PRIMITIVE
   ========================================================================== */
export const containerVariants = cva('mx-auto w-full px-4 sm:px-6 lg:px-8', {
  variants: {
    size: {
      sm: 'max-w-3xl',
      md: 'max-w-5xl',
      lg: 'max-w-7xl',
      xl: 'max-w-screen-2xl',
      full: 'max-w-full',
    },
  },
  defaultVariants: {
    size: 'xl',
  },
});

export interface ContainerProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof containerVariants> {
  as?: React.ElementType;
}

export const Container: React.FC<ContainerProps> = ({
  as: Component = 'div',
  size,
  className,
  children,
  ...props
}) => {
  return (
    <Component className={cn(containerVariants({ size }), className)} {...props}>
      {children}
    </Component>
  );
};

/* ==========================================================================
   SECTION PRIMITIVE
   Supports optional `category` prop to set `data-category` for category theming
   ========================================================================== */
export const sectionVariants = cva('w-full transition-colors duration-normal ease-standard', {
  variants: {
    spacing: {
      none: 'py-0',
      sm: 'py-8 md:py-10',
      md: 'py-12 md:py-16',
      lg: 'py-16 md:py-24',
    },
    tone: {
      default: 'bg-background text-foreground',
      surface: 'bg-surface text-foreground',
      subtle: 'bg-surface-subtle text-foreground',
      muted: 'bg-surface-muted text-foreground',
      primary: 'bg-primary text-primary-foreground',
    },
    bordered: {
      none: '',
      top: 'border-t border-border',
      bottom: 'border-b border-border',
      both: 'border-y border-border',
    },
  },
  defaultVariants: {
    spacing: 'md',
    tone: 'default',
    bordered: 'none',
  },
});

export interface SectionProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof sectionVariants> {
  as?: React.ElementType;
  category?: 'fashion' | 'electronics' | 'beauty' | 'home' | string;
}

export const Section: React.FC<SectionProps> = ({
  as: Component = 'section',
  spacing,
  tone,
  bordered,
  category,
  className,
  children,
  ...props
}) => {
  return (
    <Component
      data-category={category}
      className={cn(sectionVariants({ spacing, tone, bordered }), className)}
      {...props}
    >
      {children}
    </Component>
  );
};

/* ==========================================================================
   HEADING PRIMITIVE
   Headings use clean modern sans-serif (Plus Jakarta Sans / Inter, 300/400/500).
   Zero serif fonts. Weights strictly limited to 300, 400, 500.
   ========================================================================== */
export const headingVariants = cva('text-foreground transition-colors duration-fast', {
  variants: {
    level: {
      display: 'font-display text-4xl sm:text-5xl lg:text-6xl font-light leading-[1.15] tracking-tight',
      h1: 'font-display text-3xl sm:text-4xl lg:text-5xl font-light leading-tight tracking-tight',
      h2: 'font-display text-2xl sm:text-3xl lg:text-4xl font-light leading-tight tracking-tight',
      h3: 'font-display text-xl sm:text-2xl font-normal leading-snug tracking-tight',
      h4: 'font-sans text-lg sm:text-xl font-normal leading-snug tracking-normal',
      h5: 'font-sans text-md font-medium leading-snug tracking-normal',
      h6: 'font-sans text-xs uppercase font-medium leading-normal tracking-widest',
    },
    weight: {
      light: 'font-light',
      normal: 'font-normal',
      medium: 'font-medium',
    },
    tone: {
      default: 'text-foreground',
      muted: 'text-muted',
      accent: 'text-accent',
      inverse: 'text-primary-foreground',
    },
    align: {
      left: 'text-left',
      center: 'text-center',
      right: 'text-right',
    },
  },
  defaultVariants: {
    level: 'h2',
    tone: 'default',
    align: 'left',
  },
});

export interface HeadingProps
  extends React.HTMLAttributes<HTMLHeadingElement>,
    VariantProps<typeof headingVariants> {
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
}

export const Heading: React.FC<HeadingProps> = ({
  as,
  level = 'h2',
  weight,
  tone,
  align,
  className,
  children,
  ...props
}) => {
  const defaultTag =
    level === 'display' || level === 'h1'
      ? 'h1'
      : level === 'h2'
      ? 'h2'
      : level === 'h3'
      ? 'h3'
      : level === 'h4'
      ? 'h4'
      : level === 'h5'
      ? 'h5'
      : 'h6';

  const Component = as || defaultTag;

  return (
    <Component
      className={cn(headingVariants({ level, weight, tone, align }), className)}
      {...props}
    >
      {children}
    </Component>
  );
};

/* ==========================================================================
   TEXT PRIMITIVE
   Small uppercase labels use wide letter-spacing in sans font.
   Weights strictly limited to 300, 400, 500.
   ========================================================================== */
export const textVariants = cva('font-sans transition-colors duration-fast', {
  variants: {
    variant: {
      lead: 'text-md sm:text-lg font-light leading-relaxed',
      body: 'text-base font-normal leading-normal',
      small: 'text-sm font-normal leading-normal',
      caption: 'text-xs font-normal leading-normal',
      micro: 'text-2xs font-normal leading-normal',
      overline: 'text-2xs uppercase font-medium tracking-editorial leading-none',
      label: 'text-xs uppercase font-medium tracking-widest leading-none',
    },
    tone: {
      default: 'text-foreground',
      muted: 'text-muted',
      accent: 'text-accent',
      danger: 'text-danger',
      success: 'text-success',
      warning: 'text-warning',
      info: 'text-info',
      inverse: 'text-primary-foreground',
    },
    weight: {
      light: 'font-light',
      normal: 'font-normal',
      medium: 'font-medium',
    },
    align: {
      left: 'text-left',
      center: 'text-center',
      right: 'text-right',
    },
  },
  defaultVariants: {
    variant: 'body',
    tone: 'default',
  },
});

export interface TextProps
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof textVariants> {
  as?: 'p' | 'span' | 'div' | 'label';
}

export const Text: React.FC<TextProps> = ({
  as: Component = 'p',
  variant,
  tone,
  weight,
  align,
  className,
  children,
  ...props
}) => {
  return (
    <Component
      className={cn(textVariants({ variant, tone, weight, align }), className)}
      {...props}
    >
      {children}
    </Component>
  );
};
