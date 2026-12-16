'use client';

import React from 'react';
import { Loader2, type LucideIcon } from 'lucide-react';
import { cva, cn, type VariantProps } from '../../lib/cn';
import { Icon } from './Icon';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 font-sans font-normal',
    'border transition-all duration-normal ease-standard select-none cursor-pointer',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
    'active:scale-99',
    'disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed',
  ],
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground border-primary hover:bg-primary-hover hover:border-primary-hover',
        secondary:
          'bg-surface-subtle text-foreground border-border hover:bg-surface-muted hover:border-border-strong',
        accent:
          'bg-accent text-accent-foreground border-accent hover:bg-accent-hover hover:border-accent-hover',
        outline:
          'bg-transparent text-foreground border-border-strong hover:border-primary hover:bg-surface-subtle',
        ghost:
          'bg-transparent text-foreground border-transparent hover:bg-surface-subtle hover:text-foreground',
        danger:
          'bg-danger text-danger-foreground border-danger hover:opacity-90',
        icon:
          'bg-surface text-foreground border-border hover:border-primary hover:bg-surface-subtle p-0',
      },
      size: {
        sm: 'h-8 px-3.5 text-2xs uppercase tracking-widest rounded-none',
        md: 'h-10 px-5 text-xs uppercase tracking-widest rounded-none',
        lg: 'h-12 px-7 text-xs uppercase tracking-editorial rounded-none',
      },
      shape: {
        square: 'rounded-none',
        rounded: 'rounded-md',
        pill: 'rounded-full',
      },
      fullWidth: {
        true: 'w-full',
        false: '',
      },
    },
    compoundVariants: [
      {
        variant: 'icon',
        size: 'sm',
        className: 'w-8 h-8 px-0',
      },
      {
        variant: 'icon',
        size: 'md',
        className: 'w-10 h-10 px-0',
      },
      {
        variant: 'icon',
        size: 'lg',
        className: 'w-12 h-12 px-0',
      },
    ],
    defaultVariants: {
      variant: 'primary',
      size: 'md',
      shape: 'square',
      fullWidth: 'false',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> {
  loading?: boolean;
  leftIcon?: LucideIcon;
  rightIcon?: LucideIcon;
}

/**
 * Button Component
 * Supports variants: primary, secondary, accent, outline, ghost, danger, icon
 * Supports sizes: sm, md, lg
 * Supports states: default, hover, focus-visible, active, disabled, loading
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      shape = 'square',
      fullWidth = false,
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      className,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;
    const iconSize = size === 'sm' ? 'xs' : size === 'lg' ? 'md' : 'sm';

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          buttonVariants({ variant, size, shape, fullWidth: fullWidth ? 'true' : 'false' }),
          loading && 'cursor-wait opacity-80',
          className
        )}
        {...props}
      >
        {loading ? (
          <Icon icon={Loader2} size={iconSize} className="animate-spin" />
        ) : leftIcon ? (
          <Icon icon={leftIcon} size={iconSize} />
        ) : null}
        {children}
        {!loading && rightIcon ? <Icon icon={rightIcon} size={iconSize} /> : null}
      </button>
    );
  }
);

Button.displayName = 'Button';
