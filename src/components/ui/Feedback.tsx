'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { cva, cn, type VariantProps } from '../../lib/cn';
import { fadeIn, scaleIn } from '../../lib/motion';
import { Icon } from './Icon';
import { Heading, Text } from './Typography';

/* ==========================================================================
   BADGE PRIMITIVE (New, Sale, Sold out, Status)
   ========================================================================== */
export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 font-sans text-2xs uppercase tracking-widest font-medium leading-none transition-colors duration-fast select-none',
  {
    variants: {
      variant: {
        neutral: 'bg-surface text-foreground border border-border',
        subtle: 'bg-surface-subtle text-muted border border-border',
        primary: 'bg-primary text-primary-foreground border border-primary',
        accent: 'bg-accent text-accent-foreground border border-accent',
        accentSoft: 'bg-accent-soft text-accent border border-transparent',
        sale: 'bg-danger text-danger-foreground border border-danger',
        dangerSoft: 'bg-danger-soft text-danger border border-transparent',
        success: 'bg-success-soft text-success border border-transparent',
        warning: 'bg-warning-soft text-warning border border-transparent',
        info: 'bg-info-soft text-info border border-transparent',
        soldOut: 'bg-surface-muted text-muted border border-border',
      },
      size: {
        sm: 'px-2 py-1 text-2xs',
        md: 'px-2.5 py-1.5 text-2xs',
      },
    },
    defaultVariants: {
      variant: 'neutral',
      size: 'sm',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export const Badge: React.FC<BadgeProps> = ({
  variant,
  size,
  className,
  children,
  ...props
}) => {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {children}
    </span>
  );
};

/* ==========================================================================
   TAG / CHIP PRIMITIVE (Filter chips, removable tags)
   ========================================================================== */
export const tagVariants = cva(
  [
    'inline-flex items-center gap-1.5 px-3 py-1.5 font-sans text-xs font-normal border transition-colors duration-fast',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
  ],
  {
    variants: {
      active: {
        true: 'bg-primary text-primary-foreground border-primary',
        false: 'bg-surface text-foreground border-border hover:border-border-strong hover:bg-surface-subtle',
      },
    },
    defaultVariants: {
      active: 'false',
    },
  }
);

export interface TagProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> {
  active?: boolean;
  onRemove?: () => void;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
}

export const Tag: React.FC<TagProps> = ({
  active = false,
  onRemove,
  className,
  children,
  onClick,
  ...props
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(tagVariants({ active: active ? 'true' : 'false' }), className)}
      {...props}
    >
      <span>{children}</span>
      {onRemove && (
        <span
          role="button"
          tabIndex={0}
          aria-label="Remove filter"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.stopPropagation();
              onRemove();
            }
          }}
          className="ml-0.5 opacity-70 hover:opacity-100 transition-opacity"
        >
          <Icon icon={X} size="xs" />
        </span>
      )}
    </button>
  );
};

/* ==========================================================================
   SKELETON PRIMITIVE
   ========================================================================== */
export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  ratio?: 'portrait' | 'square' | 'landscape' | 'none';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  ratio = 'none',
  className,
  ...props
}) => {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse bg-surface-muted',
        ratio === 'portrait' && 'aspect-4/5 w-full',
        ratio === 'square' && 'aspect-square w-full',
        ratio === 'landscape' && 'aspect-4/3 w-full',
        className
      )}
      {...props}
    />
  );
};

/* ==========================================================================
   MODAL PRIMITIVE
   ========================================================================== */
export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Dialog'}
        >
          <motion.div
            variants={fadeIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-foreground/45 backdrop-blur-xs"
          />
          <motion.div
            variants={scaleIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={cn(
              'relative z-10 w-full bg-surface text-foreground border border-border shadow-editorial flex flex-col max-h-[90vh]',
              size === 'sm' && 'max-w-md',
              size === 'md' && 'max-w-xl',
              size === 'lg' && 'max-w-3xl',
              size === 'xl' && 'max-w-5xl'
            )}
          >
            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-border">
                <div>
                  {subtitle && (
                    <Text variant="overline" tone="muted" className="mb-1">
                      {subtitle}
                    </Text>
                  )}
                  {title && <Heading level="h3">{title}</Heading>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="p-1.5 text-muted hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <Icon icon={X} size="md" />
                </button>
              </div>
            )}
            <div className="p-6 overflow-y-auto flex-1">{children}</div>
            {footer && (
              <div className="px-6 py-4 border-t border-border bg-surface-subtle flex items-center justify-end gap-3">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

/* ==========================================================================
   TOAST PRIMITIVE
   ========================================================================== */
export interface ToastProps {
  title: string;
  description?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  onDismiss?: () => void;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const Toast: React.FC<ToastProps> = ({
  title,
  description,
  tone = 'default',
  onDismiss,
  actionLabel,
  onAction,
  className,
}) => {
  const toneIcon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'danger'
      ? AlertCircle
      : tone === 'warning'
      ? TriangleAlert
      : Info;

  const iconTone =
    tone === 'success'
      ? 'success'
      : tone === 'danger'
      ? 'danger'
      : tone === 'warning'
      ? 'warning'
      : tone === 'info'
      ? 'info'
      : 'foreground';

  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 p-4 bg-surface text-foreground border border-border shadow-md max-w-md w-full',
        tone === 'danger' && 'border-l-2 border-l-danger',
        tone === 'success' && 'border-l-2 border-l-success',
        tone === 'warning' && 'border-l-2 border-l-warning',
        tone === 'info' && 'border-l-2 border-l-info',
        className
      )}
    >
      <Icon icon={toneIcon} size="md" tone={iconTone} className="mt-0.5" />
      <div className="flex-1 min-w-0">
        <Text variant="small" weight="medium">
          {title}
        </Text>
        {description && (
          <Text variant="caption" tone="muted" className="mt-0.5">
            {description}
          </Text>
        )}
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="mt-2 text-2xs uppercase tracking-widest text-accent hover:underline"
          >
            {actionLabel}
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-muted hover:text-foreground transition-colors p-0.5"
        >
          <Icon icon={X} size="xs" />
        </button>
      )}
    </div>
  );
};

