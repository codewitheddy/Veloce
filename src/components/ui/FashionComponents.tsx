'use client';

import React, { useState, useEffect } from 'react';
import { ArrowRight, Plus, Ruler, SlidersHorizontal, Sparkles } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';
import { Badge, Modal, Tag } from './Feedback';
import { Checkbox } from './FormControls';
import { Icon } from './Icon';
import { Image } from './Image';
import { Heading, Text } from './Typography';
import { SiteSettingsContext, useSiteSettings } from '../../context/SiteSettingsContext';
import { 
  DEFAULT_SIZE_GUIDE_SETTINGS, 
  DEFAULT_WOMEN_COLUMNS, 
  DEFAULT_MEN_COLUMNS 
} from '../../services/siteSettingsApi';
import { SizeGuideSettings, SizeGuideColumnDef } from '../../types/siteSettings';
import { convertMarkdownTablesToHtml } from '../../utils/formatDescription';

// Safe hook that returns null instead of throwing when used outside SiteSettingsProvider
function useSiteSettingsSafe() {
  const ctx = React.useContext(SiteSettingsContext);
  return ctx ?? null;
}

/* ==========================================================================
   1. STOCK INDICATOR ("Only 2 left")
   ========================================================================== */
export interface StockIndicatorProps {
  stock: number;
  lowStockThreshold?: number;
  className?: string;
}

export const StockIndicator: React.FC<StockIndicatorProps> = ({
  stock,
  lowStockThreshold = 5,
  className,
}) => {
  const isOut = stock <= 0;
  const isLow = stock > 0 && stock <= lowStockThreshold;

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'w-1.5 h-1.5 rounded-full',
          isOut && 'bg-muted',
          isLow && 'bg-accent animate-pulse',
          !isOut && !isLow && 'bg-success'
        )}
      />
      <Text
        as="span"
        variant="caption"
        tone={isOut ? 'muted' : isLow ? 'accent' : 'muted'}
        className="tracking-wide"
      >
        {isOut
          ? 'Currently out of stock'
          : isLow
          ? `Only ${stock} left in stock`
          : `In stock (${stock} available)`}
      </Text>
    </div>
  );
};

/* ==========================================================================
   2. SIZE GUIDE MODAL (Fashion & Apparel Measurements Guide)
   ========================================================================== */
export interface SizeRow {
  size: string;
  bust: string;
  waist: string;
  hips: string;
}

export interface SizeMeasurementRow {
  uk: string;
  us: string;
  eu: string;
  bust: string;
  waist: string;
  hip: string;
}

export interface TrouserLengthRow {
  length: string;
  measurement: string;
}

export interface MenMeasurementRow {
  uk: string;
  us: string;
  eu: string;
  chest: string;
  waist: string;
  hip: string;
  collar: string;
}

export const WOMEN_SIZE_CHART: SizeMeasurementRow[] = [
  { uk: 'XS / 6',   us: 'XS / 2',   eu: 'XS / 34',  bust: '31" | 79cm',  waist: '24" | 62cm',  hip: '34" | 86cm' },
  { uk: 'S / 8',    us: 'S / 4',    eu: 'S / 36',   bust: '33" | 84cm',  waist: '26" | 67cm',  hip: '36" | 91cm' },
  { uk: 'S / 10',   us: 'S / 6',    eu: 'S / 38',   bust: '35" | 89cm',  waist: '28" | 72cm',  hip: '38" | 96cm' },
  { uk: 'M / 12',   us: 'M / 8',    eu: 'M / 40',   bust: '37" | 94cm',  waist: '30" | 77cm',  hip: '40" | 101cm' },
  { uk: 'M / 14',   us: 'M / 10',   eu: 'M / 42',   bust: '39" | 99cm',  waist: '32" | 82cm',  hip: '42" | 106cm' },
  { uk: 'L / 16',   us: 'L / 12',   eu: 'L / 44',   bust: '41" | 104cm', waist: '34" | 87cm',  hip: '44" | 111cm' },
  { uk: 'L / 18',   us: 'L / 14',   eu: 'L / 46',   bust: '43" | 109cm', waist: '36" | 92cm',  hip: '46" | 116cm' },
  { uk: 'XL / 20',  us: 'XL / 16',  eu: 'XL / 48',  bust: '45" | 114cm', waist: '38" | 97cm',  hip: '48" | 121cm' },
  { uk: 'XXL / 22', us: 'XXL / 18', eu: 'XXL / 50', bust: '47" | 119cm', waist: '40" | 102cm', hip: '50" | 126cm' },
  { uk: 'XXXL / 24',us: 'XXXL / 20',eu: 'XXXL / 52', bust: '49" | 124cm', waist: '42" | 107cm', hip: '52" | 131cm' },
];

export const TROUSER_LENGTH_CHART: TrouserLengthRow[] = [
  { length: 'Short', measurement: '27" | 68cm' },
  { length: 'Regular', measurement: '29" | 74cm' },
  { length: 'Long', measurement: '31" | 79cm' },
];

export const MEN_SIZE_CHART: MenMeasurementRow[] = [
  { uk: 'XS (34)',  us: 'XS (34)',  eu: 'XS (44)',  chest: '34" | 86cm',  waist: '28" | 71cm',  hip: '35" | 89cm',  collar: '14.5" | 37cm' },
  { uk: 'S (36)',   us: 'S (36)',   eu: 'S (46)',   chest: '36" | 91cm',  waist: '30" | 76cm',  hip: '37" | 94cm',  collar: '15" | 38cm' },
  { uk: 'M (38)',   us: 'M (38)',   eu: 'M (48)',   chest: '38" | 97cm',  waist: '32" | 81cm',  hip: '39" | 99cm',  collar: '15.5" | 39cm' },
  { uk: 'L (40)',   us: 'L (40)',   eu: 'L (50)',   chest: '40" | 102cm', waist: '34" | 86cm',  hip: '41" | 104cm', collar: '16" | 41cm' },
  { uk: 'XL (42)',  us: 'XL (42)',  eu: 'XL (52)',  chest: '42" | 107cm', waist: '36" | 91cm',  hip: '43" | 109cm', collar: '16.5" | 42cm' },
  { uk: 'XXL (44)', us: 'XXL (44)', eu: 'XXL (54)', chest: '44" | 112cm', waist: '38" | 97cm',  hip: '45" | 114cm', collar: '17" | 43cm' },
  { uk: 'XXXL (46)',us: 'XXXL (46)',eu: 'XXXL (56)', chest: '46" | 117cm', waist: '40" | 102cm', hip: '47" | 119cm', collar: '17.5" | 44.5cm' },
];

/**
 * Clean SVG silhouette mannequin with numbered guidelines matching the editorial measurement guide
 */
const MannequinFigure: React.FC<{ gender?: 'women' | 'men'; className?: string }> = ({
  className = 'w-full max-w-[210px] h-auto mx-auto',
}) => (
  <svg
    viewBox="0 0 240 540"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Body silhouette measurement guide diagram"
  >
    {/* Head & Body Silhouette */}
    <g className="fill-[#DDD7CD] dark:fill-[#524B40] transition-colors">
      {/* Head */}
      <ellipse cx="120" cy="42" rx="19" ry="24" />
      {/* Torso & Limbs */}
      <path
        d="M 113 65 
           C 113 72, 108 78, 92 84 
           C 78 89, 70 102, 68 118 
           C 65 138, 62 170, 58 205 
           C 56 225, 59 235, 63 235 
           C 67 235, 71 220, 75 195 
           C 78 175, 83 148, 87 132 
           C 87 145, 90 168, 95 188 
           C 98 200, 102 215, 103 230 
           C 101 245, 99 265, 96 285 
           C 93 305, 93 325, 97 345 
           C 100 365, 103 395, 105 425 
           C 106 450, 106 480, 106 510 
           C 106 518, 109 525, 114 525 
           C 118 525, 120 518, 120 510 
           C 120 480, 121 445, 121 410 
           C 121 370, 121 330, 120 295 
           C 119 330, 119 370, 119 410 
           C 119 445, 120 480, 120 510 
           C 120 518, 122 525, 126 525 
           C 131 525, 134 518, 134 510 
           C 134 480, 134 450, 135 425 
           C 137 395, 140 365, 143 345 
           C 147 325, 147 305, 144 285 
           C 141 265, 139 245, 137 230 
           C 138 215, 142 200, 145 188 
           C 150 168, 153 145, 153 132 
           C 157 148, 162 175, 165 195 
           C 169 220, 173 235, 177 235 
           C 181 235, 184 225, 182 205 
           C 178 170, 175 138, 172 118 
           C 170 102, 162 89, 148 84 
           C 132 78, 127 72, 127 65 
           Z"
      />
    </g>

    {/* Measurement Guidelines & Indicators */}
    <g className="stroke-stone-800 dark:stroke-stone-200 text-stone-900 dark:text-stone-100 font-sans font-medium">
      {/* 1. Bust Line */}
      <line x1="42" y1="155" x2="108" y2="155" strokeDasharray="3 3" strokeWidth="1.2" />
      <line x1="132" y1="155" x2="198" y2="155" strokeDasharray="3 3" strokeWidth="1.2" />
      <polygon points="42,155 48,152 48,158" className="fill-stone-800 dark:fill-stone-200 stroke-none" />
      <polygon points="198,155 192,152 192,158" className="fill-stone-800 dark:fill-stone-200 stroke-none" />
      <text x="120" y="159" textAnchor="middle" className="fill-stone-900 dark:fill-stone-100 stroke-none text-[13px] font-medium">1</text>

      {/* 2. Waist Line */}
      <line x1="52" y1="225" x2="108" y2="225" strokeDasharray="3 3" strokeWidth="1.2" />
      <line x1="132" y1="225" x2="188" y2="225" strokeDasharray="3 3" strokeWidth="1.2" />
      <polygon points="52,225 58,222 58,228" className="fill-stone-800 dark:fill-stone-200 stroke-none" />
      <polygon points="188,225 182,222 182,228" className="fill-stone-800 dark:fill-stone-200 stroke-none" />
      <text x="120" y="229" textAnchor="middle" className="fill-stone-900 dark:fill-stone-100 stroke-none text-[13px] font-medium">2</text>

      {/* 3. Hips Line */}
      <line x1="40" y1="295" x2="108" y2="295" strokeDasharray="3 3" strokeWidth="1.2" />
      <line x1="132" y1="295" x2="200" y2="295" strokeDasharray="3 3" strokeWidth="1.2" />
      <polygon points="40,295 46,292 46,298" className="fill-stone-800 dark:fill-stone-200 stroke-none" />
      <polygon points="200,295 194,292 194,298" className="fill-stone-800 dark:fill-stone-200 stroke-none" />
      <text x="120" y="299" textAnchor="middle" className="fill-stone-900 dark:fill-stone-100 stroke-none text-[13px] font-medium">3</text>

      {/* 4. Inside Leg (Inseam) */}
      <line x1="120" y1="315" x2="120" y2="395" strokeDasharray="3 3" strokeWidth="1.2" />
      <line x1="120" y1="418" x2="120" y2="505" strokeDasharray="3 3" strokeWidth="1.2" />
      <polygon points="120,315 117,321 123,321" className="fill-stone-800 dark:fill-stone-200 stroke-none" />
      <polygon points="120,505 117,499 123,499" className="fill-stone-800 dark:fill-stone-200 stroke-none" />
      <text x="120" y="411" textAnchor="middle" className="fill-stone-900 dark:fill-stone-100 stroke-none text-[13px] font-medium">4</text>
    </g>
  </svg>
);

export interface SizeGuideProps {
  open: boolean;
  onClose: () => void;
  categoryName?: string;
  productName?: string;
  initialGender?: 'women' | 'men';
  rows?: SizeRow[];
  customGuideText?: string;
  availableSizes?: string[];
}

export interface SizeGuideContentProps {
  categoryName?: string;
  productName?: string;
  initialGender?: 'women' | 'men';
  customGuideText?: string;
  availableSizes?: string[];
  hideModalButton?: boolean;
  onOpenModal?: () => void;
  className?: string;
}

export const renderCustomGuide = (raw?: string): string => {
  if (!raw || typeof raw !== 'string' || !raw.trim()) return '';
  let text = convertMarkdownTablesToHtml(raw);
  text = text.replace(/^### (.*$)/gim, '<h5 class="text-xs uppercase tracking-wider font-medium text-stone-900 dark:text-stone-100 mt-2.5 mb-1">$1</h5>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<span class="font-medium text-stone-900 dark:text-stone-100">$1</span>');
  text = text.replace(/^\s*(\*|\-)\s+(.*$)/gim, '<div class="flex items-start gap-1.5 ml-1 my-0.5"><span class="text-amber-500 select-none">•</span><span>$2</span></div>');
  return text;
};

export const SizeGuideContent: React.FC<SizeGuideContentProps> = ({
  categoryName = 'Fashion & Ready-to-Wear',
  productName,
  initialGender = 'women',
  customGuideText,
  availableSizes,
  hideModalButton = false,
  onOpenModal,
  className,
}) => {
  const [sizeSystem, setSizeSystem] = useState<'uk' | 'us' | 'eu'>('uk');
  const [gender, setGender] = useState<'women' | 'men'>(initialGender);

  // Safely read from SiteSettingsContext if within provider (no try/catch around hooks)
  const siteCtx = useSiteSettingsSafe();
  const contextSizeGuide: SizeGuideSettings | undefined = siteCtx?.settings?.size_guide;

  const [activeGuide, setActiveGuide] = useState<SizeGuideSettings>(() => {
    if (contextSizeGuide) return contextSizeGuide;
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('ropenix_size_guide_settings');
        if (cached) return JSON.parse(cached);
      } catch {}
    }
    return DEFAULT_SIZE_GUIDE_SETTINGS;
  });

  useEffect(() => {
    if (contextSizeGuide) {
      setActiveGuide(contextSizeGuide);
    }
  }, [contextSizeGuide]);

  useEffect(() => {
    const handleUpdate = (e: any) => {
      if (e.detail?.data) {
        setActiveGuide(e.detail.data);
      } else {
        try {
          const cached = localStorage.getItem('ropenix_size_guide_settings');
          if (cached) setActiveGuide(JSON.parse(cached));
        } catch {}
      }
    };
    window.addEventListener('ropenix_size_guide_updated', handleUpdate);
    return () => window.removeEventListener('ropenix_size_guide_updated', handleUpdate);
  }, []);

  const normalizedAvailableSizes: string[] = React.useMemo(() => {
    if (!availableSizes) return [];
    if (Array.isArray(availableSizes)) return availableSizes.filter(Boolean);
    if (typeof availableSizes === 'string') {
      try {
        const parsed = JSON.parse(availableSizes);
        if (Array.isArray(parsed)) return parsed.filter(Boolean);
      } catch {}
      return (availableSizes as string).split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }, [availableSizes]);

  const womenChart = Array.isArray(activeGuide?.women) && activeGuide.women.length > 0 ? activeGuide.women : WOMEN_SIZE_CHART;
  const menChart = Array.isArray(activeGuide?.men) && activeGuide.men.length > 0 ? activeGuide.men : MEN_SIZE_CHART;
  const trouserChart = Array.isArray(activeGuide?.trousers) && activeGuide.trousers.length > 0 ? activeGuide.trousers : TROUSER_LENGTH_CHART;
  const instructions = (activeGuide?.instructions && typeof activeGuide.instructions === 'object')
    ? { ...DEFAULT_SIZE_GUIDE_SETTINGS.instructions, ...activeGuide.instructions }
    : DEFAULT_SIZE_GUIDE_SETTINGS.instructions;

  const rawWomenColumns = Array.isArray(activeGuide?.womenColumns) && activeGuide.womenColumns.length > 0
    ? activeGuide.womenColumns
    : DEFAULT_WOMEN_COLUMNS;

  const rawMenColumns = Array.isArray(activeGuide?.menColumns) && activeGuide.menColumns.length > 0
    ? activeGuide.menColumns
    : DEFAULT_MEN_COLUMNS;

  const womenColumns: SizeGuideColumnDef[] = Array.isArray(rawWomenColumns) ? rawWomenColumns : DEFAULT_WOMEN_COLUMNS;
  const menColumns: SizeGuideColumnDef[] = Array.isArray(rawMenColumns) ? rawMenColumns : DEFAULT_MEN_COLUMNS;

  const womenMeasurementCols = womenColumns.filter((c) => c && c.key !== 'uk' && c.key !== 'us' && c.key !== 'eu');
  const menMeasurementCols = menColumns.filter((c) => c && c.key !== 'uk' && c.key !== 'us' && c.key !== 'eu');
  const customInstructions = Array.isArray(activeGuide?.customInstructions) ? activeGuide.customInstructions : [];

  const toggleSizeSystem = () => {
    if (sizeSystem === 'uk') setSizeSystem('us');
    else if (sizeSystem === 'us') setSizeSystem('eu');
    else setSizeSystem('uk');
  };

  const getSystemButtonLabel = () => {
    if (sizeSystem === 'uk') return 'SWITCH TO US SIZES';
    if (sizeSystem === 'us') return 'SWITCH TO EU SIZES';
    return 'SWITCH TO UK SIZES';
  };

  return (
    <div className={cn('space-y-8 pb-4', className)}>
      {/* Optional In-Page Header Bar with Full Modal Button */}
      {!hideModalButton && onOpenModal && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <div>
            <h4 className="text-xs font-medium text-foreground uppercase tracking-wider font-mono">
              Size Guide &amp; Fit Specifications
            </h4>
            <p className="text-xs text-muted font-normal mt-0.5">
              Tailored sizing charts, body measurements, and fit conversions{productName ? ` for ${productName}` : ''}.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-xl shadow-xs transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Open in Full Modal</span>
          </button>
        </div>
      )}

      {/* Available Sizes Chips (when provided) */}
      {normalizedAvailableSizes.length > 0 && (
        <div className="bg-surface-subtle/50 dark:bg-stone-900/40 p-4 rounded-xl border border-border space-y-2">
          <span className="font-medium text-xs text-foreground block uppercase tracking-wider font-mono">
            Available Sizing Options
          </span>
          <div className="flex flex-wrap gap-2">
            {normalizedAvailableSizes.map((s) => (
              <span
                key={s}
                className="px-3 py-1 bg-surface text-foreground border border-border text-xs font-medium rounded-lg font-mono shadow-2xs"
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Custom Bespoke Measurements & Garment Fit Guide (if provided) */}
      {customGuideText && customGuideText.trim() && (
        <div className="p-5 sm:p-6 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 text-stone-900 dark:text-stone-100 space-y-2.5 shadow-2xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <h4 className="text-sm font-medium text-amber-950 dark:text-amber-200 tracking-tight">
              Product-Specific Fit &amp; Measurement Guide
            </h4>
          </div>
          <div
            className="text-xs text-stone-700 dark:text-stone-300 font-normal leading-relaxed overflow-x-auto space-y-1.5"
            dangerouslySetInnerHTML={{ __html: renderCustomGuide(customGuideText) }}
          />
        </div>
      )}
        {/* Top Measurement Guide Section: Silhouette Diagram + Step-by-Step Instructions */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center bg-stone-50/70 dark:bg-stone-900/50 p-6 rounded-2xl border border-stone-200/70 dark:border-stone-800">
          {/* Left Diagram */}
          <div className="md:col-span-5 flex items-center justify-center">
            <MannequinFigure gender={gender} />
          </div>

          {/* Right Measurement Instructions */}
          <div className="md:col-span-7 space-y-4">
            <p className="text-sm text-stone-700 dark:text-stone-300 font-normal">
              Use the below measurements to help you find your perfect fit.
            </p>

            <div className="space-y-3.5 text-xs text-stone-700 dark:text-stone-300 font-normal">
              <div>
                <h4 className="text-sm font-medium text-stone-900 dark:text-stone-100 mb-0.5">
                  1. Bust
                </h4>
                <p className="leading-relaxed text-stone-600 dark:text-stone-400">
                  {instructions.bust}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-medium text-stone-900 dark:text-stone-100 mb-0.5">
                  2. Waist
                </h4>
                <p className="leading-relaxed text-stone-600 dark:text-stone-400">
                  {instructions.waist}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-medium text-stone-900 dark:text-stone-100 mb-0.5">
                  3. Hips
                </h4>
                <p className="leading-relaxed text-stone-600 dark:text-stone-400">
                  {instructions.hips}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-medium text-stone-900 dark:text-stone-100 mb-0.5">
                  4. Inside Leg
                </h4>
                <p className="leading-relaxed text-stone-600 dark:text-stone-400">
                  {instructions.insideLeg}
                </p>
              </div>

              {/* Custom Added Instructions (e.g. Sleeve, Shoulder) */}
              {customInstructions.map((ci, cIdx) => (
                <div key={ci.id}>
                  <h4 className="text-sm font-medium text-stone-900 dark:text-stone-100 mb-0.5">
                    {4 + cIdx + 1}. {ci.title}
                  </h4>
                  <p className="leading-relaxed text-stone-600 dark:text-stone-400">
                    {ci.text}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-2 text-xs text-stone-500 dark:text-stone-400 font-normal border-t border-stone-200/80 dark:border-stone-800">
              If you are still unsure then please contact our dedicated concierge at{' '}
              <a
                href={`mailto:${instructions.conciergeEmail}`}
                className="text-stone-900 dark:text-stone-100 underline hover:text-primary transition-colors"
              >
                {instructions.conciergeEmail}
              </a>{' '}
              or via WhatsApp concierge ({instructions.conciergePhone}).
            </div>
          </div>
        </div>

        {/* Sizing Standard Controls & Department Filter */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-2">
          {/* Primary Quick Toggle Button (exact match to reference image) */}
          <button
            type="button"
            onClick={toggleSizeSystem}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 text-xs uppercase tracking-widest font-medium transition-colors shadow-2xs cursor-pointer rounded-none"
          >
            {getSystemButtonLabel()}
          </button>

          {/* Department and Standard Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-border bg-surface-subtle p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGender('women')}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer',
                  gender === 'women'
                    ? 'bg-surface text-foreground shadow-2xs'
                    : 'text-muted hover:text-foreground'
                )}
              >
                Women's
              </button>
              <button
                type="button"
                onClick={() => setGender('men')}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer',
                  gender === 'men'
                    ? 'bg-surface text-foreground shadow-2xs'
                    : 'text-muted hover:text-foreground'
                )}
              >
                Men's / Unisex
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-border bg-surface-subtle p-0.5 text-xs">
              {(['uk', 'us', 'eu'] as const).map((sys) => (
                <button
                  key={sys}
                  type="button"
                  onClick={() => setSizeSystem(sys)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs uppercase tracking-wider font-medium transition-colors cursor-pointer',
                    sizeSystem === sys
                      ? 'bg-surface text-foreground shadow-2xs'
                      : 'text-muted hover:text-foreground'
                  )}
                >
                  {sys}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Measurements Table */}
        <div className="overflow-x-auto rounded-xl border border-border">
          {gender === 'women' ? (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/50 text-2xs uppercase tracking-widest text-foreground">
                  <th className="py-3 px-4 font-medium uppercase whitespace-nowrap">{sizeSystem.toUpperCase()}</th>
                  {womenMeasurementCols.map((col) => (
                    <th key={col.key} className="py-3 px-4 font-medium uppercase whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal">
                {womenChart.map((row, idx) => {
                  const sizeLabel =
                    sizeSystem === 'uk' ? row.uk : sizeSystem === 'us' ? row.us : row.eu;
                  return (
                    <tr key={`women-${row.uk || idx}-${idx}`} className="hover:bg-surface-subtle/50 transition-colors">
                      <td className="py-3 px-4 text-foreground font-medium whitespace-nowrap">
                        {sizeLabel}
                      </td>
                      {womenMeasurementCols.map((col) => (
                        <td key={col.key} className="py-3 px-4 text-muted whitespace-nowrap">
                          {row[col.key] || '—'}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/50 text-2xs uppercase tracking-widest text-foreground">
                  <th className="py-3 px-4 font-medium uppercase whitespace-nowrap">{sizeSystem.toUpperCase()}</th>
                  {menMeasurementCols.map((col) => (
                    <th key={col.key} className="py-3 px-4 font-medium uppercase whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal">
                {menChart.map((row, idx) => {
                  const sizeLabel =
                    sizeSystem === 'uk' ? row.uk : sizeSystem === 'us' ? row.us : row.eu;
                  return (
                    <tr key={`men-${row.uk || idx}-${idx}`} className="hover:bg-surface-subtle/50 transition-colors">
                      <td className="py-3 px-4 text-foreground font-medium whitespace-nowrap">
                        {sizeLabel}
                      </td>
                      {menMeasurementCols.map((col) => (
                        <td key={col.key} className="py-3 px-4 text-muted whitespace-nowrap">
                          {row[col.key] || '—'}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Secondary Trousers Inseam Table */}
        <div className="space-y-3">
          <h4 className="text-xs uppercase tracking-wider text-muted font-medium">
            Trousers &amp; Pants Inseam Length
          </h4>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/50 text-2xs uppercase tracking-widest text-foreground">
                  <th className="py-3 px-4 font-medium uppercase">Recommended Trousers Length</th>
                  <th className="py-3 px-4 font-medium uppercase">
                    Body Measurement of Inside Leg to Lower Ankle
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal">
                {trouserChart.map((row, idx) => (
                  <tr key={`trouser-${row.length}-${idx}`} className="hover:bg-surface-subtle/50 transition-colors">
                    <td className="py-3 px-4 text-foreground font-medium">{row.length}</td>
                    <td className="py-3 px-4 text-muted">{row.measurement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
  );
};

export const SizeGuide: React.FC<SizeGuideProps> = ({
  open,
  onClose,
  categoryName = 'Fashion & Ready-to-Wear',
  productName,
  initialGender = 'women',
  customGuideText,
  availableSizes,
}) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      subtitle={productName || categoryName}
      title="Size Guide"
      size="xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <span className="text-2xs text-muted font-normal">
            All measurements indicate body dimensions in both inches and centimeters.
          </span>
          <Button variant="primary" size="sm" onClick={onClose}>
            Close Guide
          </Button>
        </div>
      }
    >
      <SizeGuideContent
        categoryName={categoryName}
        productName={productName}
        initialGender={initialGender}
        customGuideText={customGuideText}
        availableSizes={availableSizes}
        hideModalButton={true}
      />
    </Modal>
  );
};

/* ==========================================================================
   3. FILTER PANEL (Multi-select with removable chips)
   ========================================================================== */
export interface FilterGroupOption {
  value: string;
  label: string;
  count?: number;
}

export interface FilterGroup {
  id: string;
  name: string;
  options: FilterGroupOption[];
}

export interface FilterPanelProps {
  groups: FilterGroup[];
  selected: Record<string, string[]>;
  onToggle: (groupId: string, value: string) => void;
  onClearAll: () => void;
  className?: string;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  groups,
  selected,
  onToggle,
  onClearAll,
  className,
}) => {
  const activeChips: Array<{ groupId: string; groupName: string; value: string; label: string }> =
    [];

  for (const group of groups) {
    const vals = selected[group.id] || [];
    for (const val of vals) {
      const match = group.options.find((o) => o.value === val);
      activeChips.push({
        groupId: group.id,
        groupName: group.name,
        value: val,
        label: match?.label || val,
      });
    }
  }

  return (
    <div className={cn('bg-surface border border-border p-5 space-y-6', className)}>
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <Icon icon={SlidersHorizontal} size="sm" tone="muted" />
          <Text variant="label">Refine Selection</Text>
        </div>
        {activeChips.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-2xs uppercase tracking-widest text-muted hover:text-accent transition-colors cursor-pointer"
          >
            Clear All ({activeChips.length})
          </button>
        )}
      </div>

      {/* Active filter chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap gap-2 pb-2 border-b border-border">
          {activeChips.map((chip) => (
            <Tag
              key={`${chip.groupId}-${chip.value}`}
              active={true}
              onRemove={() => onToggle(chip.groupId, chip.value)}
            >
              {chip.label}
            </Tag>
          ))}
        </div>
      )}

      {/* Filter sections */}
      <div className="space-y-6">
        {groups.map((group) => {
          const groupSelected = selected[group.id] || [];
          return (
            <div key={group.id} className="space-y-3">
              <Text variant="overline" tone="muted">
                {group.name}
              </Text>
              <div className="space-y-2">
                {group.options.map((opt) => {
                  const isChecked = groupSelected.includes(opt.value);
                  return (
                    <div
                      key={opt.value}
                      className="flex items-center justify-between gap-2"
                    >
                      <Checkbox
                        checked={isChecked}
                        onChange={() => onToggle(group.id, opt.value)}
                        label={opt.label}
                      />
                      {opt.count !== undefined && (
                        <Text variant="caption" tone="muted">
                          {opt.count}
                        </Text>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ==========================================================================
   4. COLLECTION BANNER (Full-bleed editorial banner with WCAG AA scrim)
   ========================================================================== */
export interface CollectionBannerProps {
  overline?: string;
  title: string;
  description?: string;
  image: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  secondaryCtaLabel?: string;
  onSecondaryCtaClick?: () => void;
  align?: 'left' | 'center';
  className?: string;
}

export const CollectionBanner: React.FC<CollectionBannerProps> = ({
  overline = 'Capsule Collection',
  title,
  description,
  image,
  ctaLabel = 'Explore the Edit',
  onCtaClick,
  secondaryCtaLabel,
  onSecondaryCtaClick,
  align = 'left',
  className,
}) => {
  return (
    <div
      className={cn(
        'relative overflow-hidden bg-primary min-h-88 sm:min-h-112 flex items-end',
        className
      )}
    >
      <Image
        src={image}
        alt={title}
        ratio="auto"
        scrim="editorial"
        wrapperClassName="absolute inset-0 h-full w-full"
      />

      <div
        className={cn(
          'relative z-10 w-full p-8 sm:p-12 lg:p-16 max-w-3xl',
          align === 'center' && 'mx-auto text-center items-center'
        )}
      >
        {overline && (
          <div className="mb-3">
            <Badge variant="accent">{overline}</Badge>
          </div>
        )}
        <Heading
          level="h1"
          className="text-stone-50 mb-4"
        >
          {title}
        </Heading>
        {description && (
          <Text
            variant="lead"
            className="text-stone-200 mb-8 max-w-xl"
          >
            {description}
          </Text>
        )}
        <div
          className={cn(
            'flex flex-wrap items-center gap-4',
            align === 'center' && 'justify-center'
          )}
        >
          {ctaLabel && (
            <Button
              variant="accent"
              size="lg"
              rightIcon={ArrowRight}
              onClick={onCtaClick}
            >
              {ctaLabel}
            </Button>
          )}
          {secondaryCtaLabel && (
            <Button
              variant="outline"
              size="lg"
              onClick={onSecondaryCtaClick}
              className="border-stone-300/60 text-stone-100 hover:bg-stone-100 hover:text-stone-900"
            >
              {secondaryCtaLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   5. LOOKBOOK GRID (Editorial photography with interactive product hotspots)
   ========================================================================== */
export interface LookbookItem {
  id: string;
  image: string;
  title: string;
  subtitle?: string;
  featuredProduct?: {
    name: string;
    price: number;
    onSelect?: () => void;
  };
  span?: 'default' | 'tall' | 'wide';
}

export interface LookbookGridProps {
  items: LookbookItem[];
  className?: string;
}

export const LookbookGrid: React.FC<LookbookGridProps> = ({ items, className }) => {
  const [activeId, setActiveId] = useState<string | null>(items[0]?.id || null);

  return (
    <div className={cn('grid grid-cols-1 md:grid-cols-3 gap-6', className)}>
      {items.map((item) => {
        const isOpen = activeId === item.id;
        return (
          <div
            key={item.id}
            className={cn(
              'group relative bg-surface overflow-hidden',
              item.span === 'wide' && 'md:col-span-2'
            )}
          >
            <Image
              src={item.image}
              alt={item.title}
              ratio={item.span === 'wide' ? 'landscape' : 'portrait'}
              scrim="bottom"
            />

            {/* Caption overlay */}
            <div className="absolute inset-x-0 bottom-0 p-6 flex items-end justify-between gap-4">
              <div>
                {item.subtitle && (
                  <Text variant="overline" className="text-stone-300 mb-1">
                    {item.subtitle}
                  </Text>
                )}
                <Heading level="h3" className="text-stone-50">
                  {item.title}
                </Heading>
              </div>

              {item.featuredProduct && (
                <button
                  type="button"
                  onClick={() => setActiveId(isOpen ? null : item.id)}
                  aria-label={`Inspect featured piece: ${item.featuredProduct.name}`}
                  className={cn(
                    'w-9 h-9 rounded-full flex items-center justify-center border transition-all duration-normal cursor-pointer',
                    isOpen
                      ? 'bg-accent text-accent-foreground border-accent rotate-45'
                      : 'bg-surface/90 text-foreground border-border hover:bg-surface'
                  )}
                >
                  <Icon icon={Plus} size="sm" />
                </button>
              )}
            </div>

            {/* Featured product popover card */}
            {item.featuredProduct && isOpen && (
              <div className="absolute top-4 right-4 left-4 sm:left-auto sm:w-64 bg-surface/95 backdrop-blur-xs border border-border p-4 shadow-editorial flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-accent mb-0.5">
                    <Icon icon={Sparkles} size="xs" tone="accent" />
                    <Text variant="micro" tone="accent" className="uppercase tracking-widest">
                      Featured Piece
                    </Text>
                  </div>
                  <Text variant="small" className="truncate">
                    {item.featuredProduct.name}
                  </Text>
                  <Text variant="caption" tone="muted">
                    ${item.featuredProduct.price.toFixed(2)}
                  </Text>
                </div>
                {item.featuredProduct.onSelect && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={item.featuredProduct.onSelect}
                  >
                    View
                  </Button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

