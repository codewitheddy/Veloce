'use client';

import React from 'react';
import { Check, ChevronDown, Loader2, Search, X, type LucideIcon } from 'lucide-react';
import { cva, cn, type VariantProps } from '../../lib/cn';
import { Icon } from './Icon';
import { Text } from './Typography';

/* ==========================================================================
   INPUT PRIMITIVE
   States: default, hover, focus-visible, active, disabled, loading, error
   ========================================================================== */
export const inputVariants = cva(
  [
    'w-full font-sans font-normal text-foreground bg-surface',
    'border transition-colors duration-fast ease-standard',
    'placeholder:text-muted placeholder:font-light',
    'hover:border-border-strong',
    'focus-visible:outline-none focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary',
    'disabled:opacity-50 disabled:bg-surface-subtle disabled:cursor-not-allowed',
  ],
  {
    variants: {
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-3.5 text-sm',
        lg: 'h-12 px-4 text-base',
      },
      state: {
        default: 'border-border',
        error: 'border-danger focus-visible:border-danger focus-visible:ring-danger',
        success: 'border-success focus-visible:border-success focus-visible:ring-success',
      },
      shape: {
        square: 'rounded-none',
        rounded: 'rounded-md',
      },
    },
    defaultVariants: {
      size: 'md',
      state: 'default',
      shape: 'square',
    },
  }
);

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>,
    VariantProps<typeof inputVariants> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  loading?: boolean;
  leftIcon?: LucideIcon;
  rightIcon?: LucideIcon;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      errorMessage,
      loading = false,
      leftIcon,
      rightIcon,
      size = 'md',
      state = 'default',
      shape = 'square',
      disabled,
      className,
      id,
      ...props
    },
    ref
  ) => {
    const resolvedState = errorMessage ? 'error' : state;
    const inputId = id || React.useId();

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-2xs uppercase tracking-widest text-muted font-medium"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="pointer-events-none absolute left-3 text-muted">
              <Icon icon={leftIcon} size="sm" />
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            disabled={disabled || loading}
            aria-invalid={resolvedState === 'error' || undefined}
            className={cn(
              inputVariants({ size, state: resolvedState, shape }),
              leftIcon && 'pl-9',
              (rightIcon || loading) && 'pr-9',
              className
            )}
            {...props}
          />
          {loading ? (
            <span className="pointer-events-none absolute right-3 text-muted">
              <Icon icon={Loader2} size="sm" className="animate-spin" />
            </span>
          ) : rightIcon ? (
            <span className="pointer-events-none absolute right-3 text-muted">
              <Icon icon={rightIcon} size="sm" />
            </span>
          ) : null}
        </div>
        {errorMessage ? (
          <Text variant="caption" tone="danger">
            {errorMessage}
          </Text>
        ) : helperText ? (
          <Text variant="caption" tone="muted">
            {helperText}
          </Text>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

/* ==========================================================================
   SELECT PRIMITIVE
   ========================================================================== */
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'>,
    VariantProps<typeof inputVariants> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  loading?: boolean;
  options?: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      helperText,
      errorMessage,
      loading = false,
      options,
      size = 'md',
      state = 'default',
      shape = 'square',
      disabled,
      className,
      children,
      id,
      ...props
    },
    ref
  ) => {
    const resolvedState = errorMessage ? 'error' : state;
    const selectId = id || React.useId();

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-2xs uppercase tracking-widest text-muted font-medium"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled || loading}
            aria-invalid={resolvedState === 'error' || undefined}
            className={cn(
              inputVariants({ size, state: resolvedState, shape }),
              'appearance-none pr-9 cursor-pointer',
              className
            )}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <span className="pointer-events-none absolute right-3 text-muted">
            {loading ? (
              <Icon icon={Loader2} size="sm" className="animate-spin" />
            ) : (
              <Icon icon={ChevronDown} size="sm" />
            )}
          </span>
        </div>
        {errorMessage ? (
          <Text variant="caption" tone="danger">
            {errorMessage}
          </Text>
        ) : helperText ? (
          <Text variant="caption" tone="muted">
            {helperText}
          </Text>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';

/* ==========================================================================
   CHECKBOX PRIMITIVE
   ========================================================================== */
export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: string;
  loading?: boolean;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, loading = false, disabled, checked, className, id, ...props }, ref) => {
    const checkboxId = id || React.useId();
    const isDisabled = disabled || loading;

    return (
      <label
        htmlFor={checkboxId}
        className={cn(
          'group inline-flex items-start gap-2.5 select-none',
          isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
          className
        )}
      >
        <span className="relative flex items-center justify-center mt-0.5">
          <input
            ref={ref}
            id={checkboxId}
            type="checkbox"
            checked={checked}
            disabled={isDisabled}
            className="peer sr-only"
            {...props}
          />
          <span
            className={cn(
              'w-4 h-4 border border-border-strong bg-surface flex items-center justify-center transition-colors duration-fast',
              'group-hover:border-primary',
              'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
              'peer-checked:bg-primary peer-checked:border-primary peer-checked:text-primary-foreground'
            )}
          >
            {loading ? (
              <Icon icon={Loader2} size="xs" className="animate-spin text-muted" />
            ) : (
              <Icon
                icon={Check}
                size="xs"
                className={cn(
                  'transition-opacity duration-fast text-primary-foreground',
                  checked ? 'opacity-100' : 'opacity-0 peer-checked:opacity-100'
                )}
              />
            )}
          </span>
        </span>
        {(label || description) && (
          <span className="flex flex-col">
            {label && (
              <span className="text-sm font-normal text-foreground leading-snug">
                {label}
              </span>
            )}
            {description && (
              <span className="text-xs font-light text-muted leading-normal">
                {description}
              </span>
            )}
          </span>
        )}
      </label>
    );
  }
);

Checkbox.displayName = 'Checkbox';

/* ==========================================================================
   SEARCHBAR PRIMITIVE
   ========================================================================== */
export interface SearchBarProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'minimal' | 'bordered';
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  onClear,
  loading = false,
  size = 'md',
  variant = 'bordered',
  placeholder = 'Search collection, pieces, or SKU...',
  disabled,
  className,
  ...props
}) => {
  const handleClear = () => {
    onChange('');
    onClear?.();
  };

  return (
    <div className={cn('relative flex items-center w-full', className)}>
      <span className="pointer-events-none absolute left-3 text-muted">
        <Icon icon={Search} size="sm" />
      </span>
      <input
        type="search"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'w-full font-sans font-light text-foreground transition-colors duration-fast placeholder:text-muted',
          'focus-visible:outline-none',
          size === 'sm' && 'h-8 pl-9 pr-8 text-xs',
          size === 'md' && 'h-10 pl-9 pr-9 text-sm',
          size === 'lg' && 'h-12 pl-10 pr-10 text-base',
          variant === 'bordered'
            ? 'bg-surface border border-border hover:border-border-strong focus-visible:border-primary'
            : 'bg-transparent border-b border-border hover:border-border-strong focus-visible:border-primary pl-7',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
        {...props}
      />
      {loading ? (
        <span className="absolute right-3 text-muted">
          <Icon icon={Loader2} size="sm" className="animate-spin" />
        </span>
      ) : value ? (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-2.5 p-1 text-muted hover:text-foreground transition-colors duration-fast focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Icon icon={X} size="xs" />
        </button>
      ) : null}
    </div>
  );
};

