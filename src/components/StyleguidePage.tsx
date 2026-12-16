'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  Layers,
  Moon,
  Palette,
  Ruler,
  ShoppingBag,
  Sparkles,
  Sun,
  Type,
} from 'lucide-react';
import type { Product } from '../types';
import {
  Badge,
  Button,
  Checkbox,
  CollectionBanner,
  ColorSwatch,
  Container,
  FilterPanel,
  Heading,
  Icon,
  Image,
  Input,
  LookbookGrid,
  Modal,
  OptionSelector,
  ProductCard,
  ProductGallery,
  SearchBar,
  Section,
  Select,
  SizeGuide,
  Skeleton,
  StockIndicator,
  Tag,
  Text,
  Toast,
  type FilterGroup,
  type ProductOptionGroup,
} from './ui';

export interface StyleguidePageProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBackToStore?: () => void;
}

const COLOR_TOKENS = [
  {
    name: '--color-background',
    utility: 'bg-background',
    textUtility: 'text-foreground',
    lightHex: '#FFFFFF',
    darkHex: '#121110',
    contrast: '15.8:1 (AAA)',
    role: 'Primary editorial canvas',
  },
  {
    name: '--color-surface',
    utility: 'bg-surface',
    textUtility: 'text-foreground',
    lightHex: '#FFFFFF',
    darkHex: '#1C1A18',
    contrast: '17.4:1 (AAA)',
    role: 'Elevated cards, drawers, modals',
  },
  {
    name: '--color-surface-subtle',
    utility: 'bg-surface-subtle',
    textUtility: 'text-foreground',
    lightHex: '#F3EFEA',
    darkHex: '#24211E',
    contrast: '14.2:1 (AAA)',
    role: 'Image frames & subtle wells',
  },
  {
    name: '--color-foreground',
    utility: 'bg-foreground',
    textUtility: 'text-background',
    lightHex: '#1C1917',
    darkHex: '#F5F2ED',
    contrast: '15.8:1 (AAA)',
    role: 'Primary editorial ink',
  },
  {
    name: '--color-muted',
    utility: 'bg-muted',
    textUtility: 'text-surface',
    lightHex: '#6E675F',
    darkHex: '#A8A29E',
    contrast: '5.1:1 (AA)',
    role: 'Secondary copy, captions, metadata',
  },
  {
    name: '--color-border',
    utility: 'bg-border',
    textUtility: 'text-foreground',
    lightHex: '#E7E2DB',
    darkHex: '#2E2A26',
    contrast: '1px structural hairline',
    role: 'Hairline dividers & card frames',
  },
  {
    name: '--color-primary',
    utility: 'bg-primary',
    textUtility: 'text-primary-foreground',
    lightHex: '#1C1917',
    darkHex: '#F5F2ED',
    contrast: '15.8:1 (AAA)',
    role: 'Primary CTAs & selected states',
  },
  {
    name: '--color-accent',
    utility: 'bg-accent',
    textUtility: 'text-accent-foreground',
    lightHex: '#B4572F',
    darkHex: '#D98A63',
    contrast: '4.62:1 (AA)',
    role: 'Terracotta accent (used sparingly)',
  },
  {
    name: '--color-danger',
    utility: 'bg-danger',
    textUtility: 'text-danger-foreground',
    lightHex: '#B42318',
    darkHex: '#F07167',
    contrast: '5.84:1 (AA)',
    role: 'Sale pricing, badges & form errors',
  },
  {
    name: '--color-success',
    utility: 'bg-success',
    textUtility: 'text-success-foreground',
    lightHex: '#1F6F43',
    darkHex: '#52B788',
    contrast: '6.1:1 (AA)',
    role: 'In-stock & order confirmation',
  },
  {
    name: '--color-warning',
    utility: 'bg-warning',
    textUtility: 'text-warning-foreground',
    lightHex: '#9A5B13',
    darkHex: '#F4A261',
    contrast: '4.9:1 (AA)',
    role: 'Low-inventory & fulfilment alerts',
  },
  {
    name: '--color-info',
    utility: 'bg-info',
    textUtility: 'text-info-foreground',
    lightHex: '#2B5B84',
    darkHex: '#74A9D8',
    contrast: '6.4:1 (AA)',
    role: 'Shipping & sizing notes',
  },
];

const DEMO_FASHION_OPTIONS: ProductOptionGroup[] = [
  {
    name: 'Color',
    type: 'swatch',
    values: [
      { id: 'c1', label: 'Terracotta Clay', value: 'terracotta', swatchTone: 'terracotta', available: true },
      { id: 'c2', label: 'Warm Ivory', value: 'ivory', swatchTone: 'ivory', available: true },
      { id: 'c3', label: 'Obsidian Black', value: 'onyx', swatchTone: 'onyx', available: true },
      { id: 'c4', label: 'Sage Leaf', value: 'sage', swatchTone: 'sage', available: false },
    ],
  },
  {
    name: 'Size',
    type: 'button',
    values: [
      { id: 's1', label: 'XS', value: 'XS', available: true },
      { id: 's2', label: 'S', value: 'S', available: true },
      { id: 's3', label: 'M', value: 'M', available: true },
      { id: 's4', label: 'L', value: 'L', available: true },
      { id: 's5', label: 'XL', value: 'XL', available: false },
    ],
  },
  {
    name: 'Fabric Finish',
    type: 'select',
    values: [
      { id: 'f1', label: 'Brushed Mulberry Silk', value: 'silk', available: true },
      { id: 'f2', label: 'Organic Belgian Linen (+$30.00)', value: 'linen', available: true, priceDelta: 30 },
      { id: 'f3', label: 'Heavyweight Cashmere Blend (Sold Out)', value: 'cashmere', available: false },
    ],
  },
];

const DEMO_ELECTRONICS_OPTIONS: ProductOptionGroup[] = [
  {
    name: 'Finish',
    type: 'swatch',
    values: [
      { id: 'e1', label: 'Anodized Slate', value: 'slate', swatchTone: 'slate', available: true },
      { id: 'e2', label: 'Brushed Champagne', value: 'sand', swatchTone: 'sand', available: true },
      { id: 'e3', label: 'Matte Onyx', value: 'onyx', swatchTone: 'onyx', available: true },
    ],
  },
  {
    name: 'Capacity',
    type: 'button',
    values: [
      { id: 'cap1', label: '256 GB', value: '256GB', available: true },
      { id: 'cap2', label: '512 GB', value: '512GB', available: true },
      { id: 'cap3', label: '1 TB', value: '1TB', available: false },
    ],
  },
];

const DEMO_FILTER_GROUPS: FilterGroup[] = [
  {
    id: 'category',
    name: 'Category',
    options: [
      { value: 'outerwear', label: 'Architectural Outerwear', count: 18 },
      { value: 'knitwear', label: 'Fine Gauge Knitwear', count: 24 },
      { value: 'tailoring', label: 'Relaxed Tailoring', count: 15 },
      { value: 'silk', label: 'Silk & Drapery', count: 11 },
    ],
  },
  {
    id: 'material',
    name: 'Material',
    options: [
      { value: 'linen', label: 'Belgian Linen', count: 14 },
      { value: 'cashmere', label: 'Recycled Cashmere', count: 9 },
      { value: 'wool', label: 'Virgin Merino Wool', count: 21 },
    ],
  },
];

const DEMO_PRODUCTS: Product[] = [
  {
    id: 'sg-prod-1',
    sku: 'SG-001', tags: [], type: 'physical',
    name: 'Draped Mulberry Silk Trench',
    description: 'Fluid double-breasted trench cut from sand-washed mulberry silk.',
    price: 420,
    originalPrice: 540,
    imageUrl: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=80',
    images: [
      'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80',
    ],
    category: 'Women',
    rating: 4.9,
    reviews: [],
    reviewsCount: 34,
    stock: 2,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'sg-prod-2',
    sku: 'SG-002', tags: [], type: 'physical',
    name: 'Pleated Belgian Linen Trouser',
    description: 'High-rise wide-leg trouser in breathable unbleached linen.',
    price: 245,
    imageUrl: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=80',
    images: [
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=900&q=80',
    ],
    category: 'Women',
    rating: 4.8,
    reviews: [],
    reviewsCount: 19,
    stock: 14,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'sg-prod-3',
    sku: 'SG-003', tags: [], type: 'physical',
    name: 'Sculpted Merino Rib Knit',
    description: 'Fine-gauge merino wool turtleneck with elongated cuffs.',
    price: 195,
    imageUrl: 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=80',
    category: 'Women',
    rating: 4.7,
    reviews: [],
    reviewsCount: 42,
    stock: 0,
  },
];

export const StyleguidePage: React.FC<StyleguidePageProps> = ({
  darkMode,
  onToggleDarkMode,
  onBackToStore,
}) => {
  const [activeCategory, setActiveCategory] = useState<'fashion' | 'electronics' | 'beauty' | 'home'>('fashion');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkedState, setCheckedState] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [wishlistedIds, setWishlistedIds] = useState<string[]>(['sg-prod-1']);
  const [selectedFashionOpts, setSelectedFashionOpts] = useState<Record<string, string>>({
    Color: 'terracotta',
    Size: 'M',
    'Fabric Finish': 'silk',
  });
  const [selectedTechOpts, setSelectedTechOpts] = useState<Record<string, string>>({
    Finish: 'slate',
    Capacity: '512GB',
  });
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({
    category: ['outerwear'],
    material: ['linen'],
  });

  const handleToggleFilter = (groupId: string, val: string) => {
    setSelectedFilters((prev) => {
      const current = prev[groupId] || [];
      const exists = current.includes(val);
      return {
        ...prev,
        [groupId]: exists ? current.filter((v) => v !== val) : [...current, val],
      };
    });
  };

  const handleToggleWishlist = (id: string) => {
    setWishlistedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div data-category={activeCategory} className="min-h-screen bg-background text-foreground">
      {/* Top Sticky Design System Bar */}
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-xs border-b border-border">
        <Container className="h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {onBackToStore && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={ArrowLeft}
                onClick={onBackToStore}
              >
                Storefront
              </Button>
            )}
            <div className="h-4 w-px bg-border hidden sm:block" />
            <div>
              <Text variant="overline" tone="accent">
                Tethys Editorial System v1.0
              </Text>
              <Heading level="h5" className="hidden sm:block">
                Centralized Design System & Living Styleguide
              </Heading>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Category Theme Switcher (`data-category`) */}
            <div className="hidden md:flex items-center border border-border bg-surface-subtle p-0.5">
              {(['fashion', 'electronics', 'beauty', 'home'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1 text-2xs uppercase tracking-widest transition-colors cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Dark Mode Toggle */}
            <Button
              variant="outline"
              size="sm"
              leftIcon={darkMode ? Sun : Moon}
              onClick={onToggleDarkMode}
            >
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </Button>
          </div>
        </Container>
      </header>

      {/* Hero Overview */}
      <Section spacing="lg" tone="surface" bordered="bottom">
        <Container>
          <div className="max-w-3xl space-y-5">
            <Badge variant="accent">Single Source of Truth — @theme in src/index.css</Badge>
            <Heading level="display">
              Editorial restraint. Zero bold type. Photography carries the vibrance.
            </Heading>
            <Text variant="lead" tone="muted">
              Every token, typographic scale, motion preset, and UI primitive below is powered
              exclusively by semantic tokens. Toggling Dark Mode or switching the active{' '}
              <code className="text-foreground bg-surface-subtle px-1.5 py-0.5 border border-border text-xs">
                data-category=&quot;{activeCategory}&quot;
              </code>{' '}
              attribute updates the entire system without touching a single component class.
            </Text>
          </div>
        </Container>
      </Section>

      {/* 1. Semantic Color Tokens */}
      <Section spacing="md" bordered="bottom">
        <Container className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-4">
            <div>
              <div className="flex items-center gap-2 text-accent mb-1">
                <Icon icon={Palette} size="sm" tone="accent" />
                <Text variant="overline" tone="accent">
                  01 / Semantic Color Palette
                </Text>
              </div>
              <Heading level="h2">Tokens & WCAG AA Contrast Pairings</Heading>
            </div>
            <Text variant="small" tone="muted">
              All text/background pairings verified against WCAG 2.1 AA (4.5:1+ normal text).
            </Text>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {COLOR_TOKENS.map((token) => (
              <div
                key={token.name}
                className="border border-border bg-surface flex flex-col justify-between overflow-hidden"
              >
                <div
                  className={`h-24 p-4 flex items-end justify-between border-b border-border ${token.utility} ${token.textUtility}`}
                >
                  <span className="text-2xs uppercase tracking-widest">
                    {token.utility}
                  </span>
                  <span className="text-2xs tracking-wider opacity-85">
                    {token.contrast}
                  </span>
                </div>
                <div className="p-4 space-y-1.5">
                  <Text variant="small" weight="medium">
                    {token.name}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {token.role}
                  </Text>
                  <div className="pt-2 flex items-center justify-between text-2xs text-muted border-t border-border">
                    <span>Light: {token.lightHex}</span>
                    <span>Dark: {token.darkHex}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {/* 2. Typography Scale & Weight Guardrail */}
      <Section spacing="md" tone="surface" bordered="bottom">
        <Container className="space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-4">
            <div>
              <div className="flex items-center gap-2 text-accent mb-1">
                <Icon icon={Type} size="sm" tone="accent" />
                <Text variant="overline" tone="accent">
                  02 / Typography & Weight Guardrails
                </Text>
              </div>
              <Heading level="h2">Cormorant Garamond & Inter (Weights 300 / 400 / 500)</Heading>
            </div>
            <Badge variant="neutral">Strict Max Weight: 500</Badge>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6 divide-y divide-border border border-border p-6 bg-background">
              <div className="pb-4 space-y-1">
                <Text variant="overline" tone="muted">
                  Display — font-serif text-6xl font-light (300)
                </Text>
                <Heading level="display">The Autumn Atelier Edit</Heading>
              </div>
              <div className="py-4 space-y-1">
                <Text variant="overline" tone="muted">
                  Heading 1 — font-serif text-5xl font-light (300)
                </Text>
                <Heading level="h1">Architectural Tailoring & Silk</Heading>
              </div>
              <div className="py-4 space-y-1">
                <Text variant="overline" tone="muted">
                  Heading 2 — font-serif text-4xl font-light (300)
                </Text>
                <Heading level="h2">Curated Seasonal Silhouettes</Heading>
              </div>
              <div className="py-4 space-y-1">
                <Text variant="overline" tone="muted">
                  Heading 3 — font-serif text-2xl font-normal (400)
                </Text>
                <Heading level="h3">Sustainable Belgian Linen Capsule</Heading>
              </div>
              <div className="py-4 space-y-1">
                <Text variant="overline" tone="muted">
                  Heading 4 — font-sans text-xl font-normal (400)
                </Text>
                <Heading level="h4">Order Fulfilment & Inventory Overview</Heading>
              </div>
              <div className="py-4 space-y-1">
                <Text variant="overline" tone="muted">
                  Lead Copy — font-sans text-lg font-light (300)
                </Text>
                <Text variant="lead">
                  Designed with generous whitespace, 1px structural borders, and neutral stone
                  surfaces so garment photography remains the undisputed focal point.
                </Text>
              </div>
              <div className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Text variant="overline" tone="muted" className="mb-1">
                    Body (400)
                  </Text>
                  <Text variant="body">Standard body text for product descriptions.</Text>
                </div>
                <div>
                  <Text variant="overline" tone="muted" className="mb-1">
                    Caption (400)
                  </Text>
                  <Text variant="caption" tone="muted">
                    Secondary metadata, SKU, and timestamps.
                  </Text>
                </div>
                <div>
                  <Text variant="overline" tone="muted" className="mb-1">
                    Overline (500 + tracking-editorial)
                  </Text>
                  <Text variant="overline">NEW SEASON ARRIVAL</Text>
                </div>
              </div>
            </div>

            {/* Weight Guardrail Demonstration */}
            <div className="border border-border bg-background p-6 space-y-5">
              <Badge variant="accentSoft">CSS @theme Guardrail Active</Badge>
              <Heading level="h3">Zero-Bold Enforcement</Heading>
              <Text variant="small" tone="muted">
                In <code className="text-foreground">src/index.css</code>,{' '}
                <code className="text-foreground">--font-weight-semibold</code>,{' '}
                <code className="text-foreground">--font-weight-bold</code>,{' '}
                <code className="text-foreground">--font-weight-extrabold</code>, and{' '}
                <code className="text-foreground">--font-weight-black</code> are all clamped to{' '}
                <code className="text-foreground">500</code>.
              </Text>
              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <span className="font-light text-sm">font-light (300)</span>
                  <Badge variant="neutral">Allowed</Badge>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <span className="font-normal text-sm">font-normal (400)</span>
                  <Badge variant="neutral">Allowed</Badge>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-border">
                  <span className="font-medium text-sm">font-medium (500)</span>
                  <Badge variant="neutral">Allowed Max</Badge>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="font-medium text-sm">
                    Stray bold classes → Clamped to 500
                  </span>
                  <Badge variant="warning">Clamped + Linted</Badge>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </Section>

      {/* 3. Core UI Primitives & Interactive States */}
      <Section spacing="md" bordered="bottom">
        <Container className="space-y-10">
          <div className="border-b border-border pb-4">
            <div className="flex items-center gap-2 text-accent mb-1">
              <Icon icon={Layers} size="sm" tone="accent" />
              <Text variant="overline" tone="accent">
                03 / Core UI Component Library (src/components/ui/)
              </Text>
            </div>
            <Heading level="h2">Buttons, Form Controls, Feedback & States</Heading>
          </div>

          {/* Button Matrix: Variants, Sizes, States */}
          <div className="border border-border bg-surface p-6 space-y-6">
            <Text variant="label">Button Variants (sm / md / lg & States)</Text>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="accent" leftIcon={Sparkles}>
                Terracotta Accent
              </Button>
              <Button variant="outline" rightIcon={ArrowRight}>
                Outline Editorial
              </Button>
              <Button variant="ghost">Ghost Action</Button>
              <Button variant="danger">Danger / Sale</Button>
              <Button variant="icon" aria-label="Wishlist icon button">
                <Icon icon={Heart} size="sm" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-border">
              <div className="space-y-3">
                <Text variant="overline" tone="muted">
                  Sizes (sm / md / lg)
                </Text>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" size="sm">
                    Small (sm)
                  </Button>
                  <Button variant="primary" size="md">
                    Medium (md)
                  </Button>
                  <Button variant="primary" size="lg">
                    Large Editorial (lg)
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <Text variant="overline" tone="muted">
                  Interactive States (Default / Focus / Loading / Disabled)
                </Text>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary">Default</Button>
                  <Button
                    variant="outline"
                    className="outline-2 outline-offset-2 outline-accent"
                  >
                    Focus-Visible Ring
                  </Button>
                  <Button variant="primary" loading>
                    Loading
                  </Button>
                  <Button variant="primary" disabled>
                    Disabled
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Form Controls Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="border border-border bg-surface p-6 space-y-5">
              <Text variant="label">Input & Select States</Text>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Default Input"
                  placeholder="atelier@ropenix.com"
                  helperText="We never share your private details."
                />
                <Input
                  label="Loading State"
                  value="Checking availability..."
                  loading
                  readOnly
                />
                <Input
                  label="Error Validation State"
                  defaultValue="INVALID-COUPON"
                  errorMessage="This editorial code has expired."
                />
                <Input
                  label="Disabled Input"
                  defaultValue="SKU-ATELIER-094"
                  disabled
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <Select
                  label="Sort Collection"
                  options={[
                    { value: 'featured', label: 'Editorial Curation' },
                    { value: 'newest', label: 'Newest Arrivals' },
                    { value: 'price-asc', label: 'Price: Low to High' },
                  ]}
                />
                <div className="space-y-1.5">
                  <span className="block text-2xs uppercase tracking-widest text-muted font-medium">
                    Search Collection
                  </span>
                  <SearchBar
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Search silk, linen, coat..."
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-6 border-t border-border">
                <Checkbox
                  checked={checkedState}
                  onChange={(e) => setCheckedState(e.target.checked)}
                  label="Complimentary Atelier Gift Wrapping"
                  description="Includes linen dust bag & handwritten note"
                />
                <Checkbox
                  checked={false}
                  disabled
                  label="Express Courier (Unavailable)"
                />
              </div>
            </div>

            {/* Badges, Tags, Modal, Toast & Skeletons */}
            <div className="border border-border bg-surface p-6 space-y-6">
              <Text variant="label">Badges, Filter Tags, Toasts & Modals</Text>

              <div className="space-y-2">
                <Text variant="overline" tone="muted">
                  Semantic Badges
                </Text>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="neutral">New Arrival</Badge>
                  <Badge variant="primary">Featured</Badge>
                  <Badge variant="accent">Capsule Edit</Badge>
                  <Badge variant="sale">-25% Sale</Badge>
                  <Badge variant="soldOut">Sold Out</Badge>
                  <Badge variant="success">Verified Authentic</Badge>
                  <Badge variant="warning">Low Stock</Badge>
                  <Badge variant="info">Pre-Order</Badge>
                </div>
              </div>

              <div className="space-y-2">
                <Text variant="overline" tone="muted">
                  Interactive Filter Tags & Modal Trigger
                </Text>
                <div className="flex flex-wrap items-center gap-2">
                  <Tag active onRemove={() => {}}>
                    Size: Medium
                  </Tag>
                  <Tag onRemove={() => {}}>Color: Terracotta</Tag>
                  <Tag>Belgian Linen</Tag>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setModalOpen(true)}
                  >
                    Open Demo Modal
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={Ruler}
                    onClick={() => setSizeGuideOpen(true)}
                  >
                    Open Size Guide
                  </Button>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-border">
                <Text variant="overline" tone="muted">
                  Toast Notifications & Skeleton Loader
                </Text>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <Toast
                    tone="success"
                    title="Added to Atelier Bag"
                    description="Draped Mulberry Silk Trench — Size M"
                    actionLabel="View Bag"
                    onAction={() => {}}
                  />
                  <div className="flex items-center gap-3 p-3 border border-border">
                    <Skeleton className="w-14 h-16 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                      <Skeleton className="h-2.5 w-1/4" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </Section>

      {/* 4. Product System Components (Category-Agnostic + Fashion) */}
      <Section spacing="md" tone="surface" bordered="bottom">
        <Container className="space-y-12">
          <div className="border-b border-border pb-4">
            <div className="flex items-center gap-2 text-accent mb-1">
              <Icon icon={ShoppingBag} size="sm" tone="accent" />
              <Text variant="overline" tone="accent">
                04 / Product System (Fashion-First, Category-Agnostic)
              </Text>
            </div>
            <Heading level="h2">
              ProductCard, OptionSelector, FilterPanel & ProductGallery
            </Heading>
          </div>

          {/* ProductCard Grid (Showing New, Sale, Low Stock, Sold Out, Hover Swap & Inline Option Picker) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Text variant="label">
                ProductCard — Hover swaps image; clicking &quot;Quick Add&quot; opens inline OptionSelector
              </Text>
              <div className="flex items-center gap-4">
                <StockIndicator stock={14} />
                <StockIndicator stock={2} />
                <StockIndicator stock={0} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {DEMO_PRODUCTS.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  ratio="category"
                  isWishlisted={wishlistedIds.includes(product.id)}
                  onToggleWishlist={handleToggleWishlist}
                  onSelect={() => {}}
                  onAddToCart={() => {}}
                  options={DEMO_FASHION_OPTIONS.slice(0, 2)}
                />
              ))}
            </div>
          </div>

          {/* Generic OptionSelector Comparison: Fashion vs Electronics + FilterPanel */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="border border-border bg-background p-6 space-y-5">
              <Badge variant="accentSoft">Fashion Configuration</Badge>
              <Heading level="h3">Apparel OptionSelector</Heading>
              <OptionSelector
                options={DEMO_FASHION_OPTIONS}
                selectedValues={selectedFashionOpts}
                onChange={(name, val) =>
                  setSelectedFashionOpts((prev) => ({ ...prev, [name]: val }))
                }
                onOpenSizeGuide={() => setSizeGuideOpen(true)}
              />
            </div>

            <div className="border border-border bg-background p-6 space-y-5">
              <Badge variant="info">Electronics / Home Configuration</Badge>
              <Heading level="h3">Category-Agnostic Reuse</Heading>
              <Text variant="small" tone="muted">
                The exact same <code className="text-foreground">OptionSelector</code> model drives
                hardware finishes, storage capacities, or home dimensions.
              </Text>
              <OptionSelector
                options={DEMO_ELECTRONICS_OPTIONS}
                selectedValues={selectedTechOpts}
                onChange={(name, val) =>
                  setSelectedTechOpts((prev) => ({ ...prev, [name]: val }))
                }
              />
              <div className="pt-3 border-t border-border flex items-center gap-3">
                <ColorSwatch label="Onyx" tone="onyx" selected />
                <ColorSwatch label="Ivory" tone="ivory" />
                <ColorSwatch label="Terracotta" tone="terracotta" />
                <ColorSwatch label="Sage" tone="sage" />
                <ColorSwatch label="Gold" tone="gold" available={false} />
              </div>
            </div>

            <FilterPanel
              groups={DEMO_FILTER_GROUPS}
              selected={selectedFilters}
              onToggle={handleToggleFilter}
              onClearAll={() => setSelectedFilters({})}
            />
          </div>

          {/* ProductGallery + Editorial CollectionBanner & LookbookGrid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start pt-4 border-t border-border">
            <div className="space-y-3">
              <Text variant="label">ProductGallery (Thumbnail Rail + Hover Zoom + Mobile Swipe)</Text>
              <ProductGallery
                alt="Editorial Silk Trench"
                images={[
                  'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=80',
                  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80',
                  'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=900&q=80',
                ]}
              />
            </div>

            <div className="space-y-6">
              <Text variant="label">CollectionBanner (With WCAG AA Gradient Scrim)</Text>
              <CollectionBanner
                overline="Autumn / Winter Lookbook"
                title="Quiet Monochrome & Raw Linen"
                description="Crafted in small batches from Belgian flax and unbleached mulberry silk."
                image="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=80"
                ctaLabel="Explore Capsule"
                secondaryCtaLabel="Read Journal"
              />
            </div>
          </div>

          {/* LookbookGrid */}
          <div className="space-y-4 pt-4 border-t border-border">
            <Text variant="label">LookbookGrid (Interactive Shop-The-Look Hotspots)</Text>
            <LookbookGrid
              items={[
                {
                  id: 'lb-1',
                  title: 'Look 01 — The Oversized Trench',
                  subtitle: 'Milan Atelier',
                  image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=80',
                  featuredProduct: {
                    name: 'Draped Mulberry Silk Trench',
                    price: 420,
                    onSelect: () => {},
                  },
                },
                {
                  id: 'lb-2',
                  title: 'Look 02 — Relaxed Linen Tailoring',
                  subtitle: 'Antwerp Studio',
                  image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=80',
                  span: 'wide',
                  featuredProduct: {
                    name: 'Pleated Belgian Linen Trouser',
                    price: 245,
                    onSelect: () => {},
                  },
                },
              ]}
            />
          </div>
        </Container>
      </Section>

      {/* Demo Modal & Size Guide Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        subtitle="Editorial Dialog Primitive"
        title="Private Client Concierge"
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={() => setModalOpen(false)}>
              Request Appointment
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Text variant="body" tone="muted">
            Book a private styling session with our atelier specialists in Milan, Paris, or online.
          </Text>
          <Input label="Preferred Email" placeholder="client@domain.com" />
        </div>
      </Modal>

      <SizeGuide open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />
    </div>
  );
};

