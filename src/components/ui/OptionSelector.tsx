'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Icon } from './Icon';
import { Select } from './FormControls';
import { Text } from './Typography';

/**
 * Generic Product Option Data Model
 * Designed so fashion (Color/Size/Fabric), electronics (Storage/Finish),
 * and home goods (Dimensions/Material) share the exact same interface.
 */
export interface ProductOptionValue {
  id: string;
  label: string;
  value: string;
  /** Optional semantic swatch token key (e.g. 'onyx', 'ivory', 'terracotta', 'sage', 'sand', 'espresso', 'navy', 'rose') */
  swatchTone?:
    | 'onyx'
    | 'ivory'
    | 'terracotta'
    | 'sage'
    | 'sand'
    | 'espresso'
    | 'navy'
    | 'rose'
    | 'slate'
    | 'gold';
  available?: boolean;
  priceDelta?: number;
}

export interface ProductOptionGroup {
  name: string;
  type: 'swatch' | 'button' | 'select';
  values: ProductOptionValue[];
}

const SWATCH_TONE_CLASSES: Record<NonNullable<ProductOptionValue['swatchTone']>, string> = {
  onyx: 'bg-stone-900',
  ivory: 'bg-stone-100',
  terracotta: 'bg-accent',
  sage: 'bg-emerald-800',
  sand: 'bg-amber-200',
  espresso: 'bg-amber-950',
  navy: 'bg-slate-800',
  rose: 'bg-rose-300',
  slate: 'bg-stone-500',
  gold: 'bg-yellow-600',
};

function inferSwatchTone(labelOrValue: string): NonNullable<ProductOptionValue['swatchTone']> {
  const key = labelOrValue.toLowerCase();
  if (key.includes('black') || key.includes('onyx') || key.includes('charcoal') || key.includes('obsidian')) return 'onyx';
  if (key.includes('white') || key.includes('ivory') || key.includes('cream') || key.includes('ecru') || key.includes('pearl')) return 'ivory';
  if (key.includes('terracotta') || key.includes('rust') || key.includes('clay') || key.includes('copper')) return 'terracotta';
  if (key.includes('sage') || key.includes('olive') || key.includes('green') || key.includes('forest')) return 'sage';
  if (key.includes('sand') || key.includes('beige') || key.includes('oat') || key.includes('camel') || key.includes('tan')) return 'sand';
  if (key.includes('brown') || key.includes('espresso') || key.includes('Cacao') || key.includes('walnut')) return 'espresso';
  if (key.includes('navy') || key.includes('blue') || key.includes('indigo') || key.includes('cobalt')) return 'navy';
  if (key.includes('rose') || key.includes('pink') || key.includes('blush')) return 'rose';
  if (key.includes('gold') || key.includes('brass') || key.includes('ochre')) return 'gold';
  return 'slate';
}

/* ==========================================================================
   COLOR SWATCH COMPONENT
   ========================================================================== */
export interface ColorSwatchProps {
  label: string;
  tone?: ProductOptionValue['swatchTone'];
  selected?: boolean;
  available?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

export const ColorSwatch: React.FC<ColorSwatchProps> = ({
  label,
  tone,
  selected = false,
  available = true,
  size = 'md',
  onClick,
}) => {
  const resolvedTone = tone || inferSwatchTone(label);
  const bgClass = SWATCH_TONE_CLASSES[resolvedTone];
  const isLight = resolvedTone === 'ivory' || resolvedTone === 'sand';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!available}
      title={available ? label : `${label} (Sold out)`}
      aria-label={label}
      aria-pressed={selected}
      className={cn(
        'relative inline-flex items-center justify-center rounded-full border transition-all duration-fast cursor-pointer',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        size === 'sm' && 'w-6 h-6 p-0.5',
        size === 'md' && 'w-8 h-8 p-0.5',
        size === 'lg' && 'w-10 h-10 p-1',
        selected
          ? 'border-primary scale-105'
          : 'border-border hover:border-border-strong',
        !available && 'opacity-35 cursor-not-allowed'
      )}
    >
      <span
        className={cn(
          'w-full h-full rounded-full border border-border/50 flex items-center justify-center',
          bgClass
        )}
      >
        {selected && (
          <Icon
            icon={Check}
            size="xs"
            className={cn(isLight ? 'text-stone-900' : 'text-stone-100')}
          />
        )}
      </span>
      {!available && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <span className="w-full h-px bg-foreground rotate-45" />
        </span>
      )}
    </button>
  );
};

/* ==========================================================================
   GENERIC OPTION SELECTOR COMPONENT
   Supports `swatch`, `button`, and `select` option groups.
   ========================================================================== */
export interface OptionSelectorProps {
  options: ProductOptionGroup[];
  selectedValues: Record<string, string>;
  onChange: (optionName: string, value: string) => void;
  onOpenSizeGuide?: () => void;
  compact?: boolean;
  className?: string;
}

export const OptionSelector: React.FC<OptionSelectorProps> = ({
  options,
  selectedValues,
  onChange,
  onOpenSizeGuide,
  compact = false,
  className,
}) => {
  if (!options || options.length === 0) return null;

  return (
    <div className={cn(compact ? 'space-y-3' : 'space-y-5', className)}>
      {options.map((group) => {
        const currentVal = selectedValues[group.name] || group.values[0]?.value || '';
        const selectedItem = group.values.find((v) => v.value === currentVal);
        const isSizeGroup = group.name.toLowerCase().includes('size');

        return (
          <div key={group.name} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Text variant="overline" tone="muted">
                  {group.name}
                </Text>
                {selectedItem && (
                  <Text variant="caption" tone="default" weight="light">
                    — {selectedItem.label}
                  </Text>
                )}
              </div>
              {isSizeGroup && onOpenSizeGuide && !compact && (
                <button
                  type="button"
                  onClick={onOpenSizeGuide}
                  className="text-2xs uppercase tracking-widest text-muted hover:text-foreground underline underline-offset-4 transition-colors cursor-pointer"
                >
                  Size Guide
                </button>
              )}
            </div>

            {group.type === 'swatch' && (
              <div className="flex flex-wrap items-center gap-2.5">
                {group.values.map((val) => (
                  <ColorSwatch
                    key={val.id || val.value}
                    label={val.label}
                    tone={val.swatchTone}
                    size={compact ? 'sm' : 'md'}
                    selected={currentVal === val.value}
                    available={val.available !== false}
                    onClick={() => onChange(group.name, val.value)}
                  />
                ))}
              </div>
            )}

            {group.type === 'button' && (
              <div className="flex flex-wrap gap-2">
                {group.values.map((val) => {
                  const isSelected = currentVal === val.value;
                  const isAvailable = val.available !== false;
                  return (
                    <button
                      key={val.id || val.value}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => onChange(group.name, val.value)}
                      className={cn(
                        'border font-sans transition-colors duration-fast cursor-pointer select-none',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                        compact
                          ? 'min-w-8 h-7 px-2 text-2xs uppercase tracking-wider'
                          : 'min-w-11 h-9 px-3 text-xs uppercase tracking-widest',
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-surface text-foreground border-border hover:border-primary',
                        !isAvailable &&
                          'opacity-40 line-through cursor-not-allowed hover:border-border'
                      )}
                    >
                      {val.label}
                    </button>
                  );
                })}
              </div>
            )}

            {group.type === 'select' && (
              <Select
                size={compact ? 'sm' : 'md'}
                value={currentVal}
                onChange={(e) => onChange(group.name, e.target.value)}
                options={group.values.map((v) => ({
                  value: v.value,
                  label:
                    v.available === false
                      ? `${v.label} (Sold Out)`
                      : v.priceDelta && v.priceDelta > 0
                      ? `${v.label} (+$${v.priceDelta.toFixed(2)})`
                      : v.label,
                  disabled: v.available === false,
                }))}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

