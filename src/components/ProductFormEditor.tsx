import React, { useState, useEffect, useMemo, useRef } from 'react';
import DOMPurify from 'dompurify';
import {
  Package,
  PackagePlus,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  X,
  Plus,
  Trash2,
  Eye,
  Copy,
  Save,
  Check,
  Upload,
  Image as ImageIcon,
  DollarSign,
  Layers,
  Tag,
  FolderTree,
  FileText,
  Search,
  Truck,
  Globe,
  Clock,
  ShieldAlert,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Info,
  RefreshCw,
  ExternalLink,
  Edit2,
  HelpCircle,
  Zap,
  Sliders,
  Maximize2,
  Video,
  Film,
  GripVertical,
  RotateCw,
  Ruler,
  Scissors,
  Shirt,
  Palette,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Ban,
  Indent,
  Outdent,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Table,
  Link as LinkIcon,
  ImagePlus,
  LayoutTemplate,
  Split,
  MoveUp,
  MoveDown,
  RotateCcw,
  FileSpreadsheet,
  Columns,
  FileVideo,
  Play,
  Pause,
  Building2,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  FolderPlus,
  Loader2
} from 'lucide-react';
import { Product, ProductVariant, Category } from '../types';
import { Supplier, SupplierPaymentTerms } from '../types/supplier';
import { supplierApi } from '../services/supplierApi';
import { categoriesApi } from '../services/api';
import { loadCategoriesFromStorage, saveCategoriesToStorage } from '../utils/categoryUtils';
import {
  getCategoryType,
  getSubcategoriesForCategory,
  COMMON_ALLERGENS,
  COMMON_COUNTRIES,
  COMMON_BRANDS,
  COUNTRY_FLAG_MAP,
  getCountryFlag,
  COMMON_SIZES,
  getDaysUntilExpiry,
  getExpiryStatus,
  CategoryClassification,
  generateSku,
  resolveColorHex,
  dedupeUrls,
} from '../utils/productUtils';
import {
  DEFAULT_TAX_CLASSES,
  getTaxClassConfig,
  getProductTaxInfo,
  TaxStatus,
} from '../utils/taxUtils';
import {
  uploadImageToCloudinary,
  isCloudinaryUrl,
  getOptimizedCloudinaryUrl,
} from '../lib/cloudinary';
import { compressImageClientSide } from '../utils/imageUtils';
import { ProductVariantManager } from './ProductVariantManager';
import { ProductOption, OptionValueImage } from '../types';
import { formatRichDescription, cleanDescriptionExcerpt } from '../utils/formatDescription';
import { SizeGuide } from './ui/FashionComponents';
import MediaLibraryModal from './MediaLibraryModal';

export interface SizeGuidePreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  suggestedSizes: string[];
  markdown: string;
}

export const SIZE_GUIDE_PRESETS: SizeGuidePreset[] = [
  {
    id: 'custom_women',
    name: "Custom Made Women's Fashion",
    badge: 'Bespoke Fit',
    description: 'Custom bespoke measurements tailored to individual client silhouettes',
    suggestedSizes: ['Custom / Made-to-Measure', 'UK 6 (XS)', 'UK 8 (S)', 'UK 10 (M)', 'UK 12 (L)', 'UK 14 (XL)', 'UK 16 (XXL)'],
    markdown: `### Custom Made Women's Fashion Measurement Guide
* **Bespoke Fit**: This garment is crafted to your individual body proportions.
* **Standard Measurements Needed**:
  - **Bust**: Measure around the fullest part of your chest with bra on.
  - **Waist**: Measure around your natural waistline (narrowest point above navel).
  - **High Hips / Low Hips**: Measure across the fullest part of your hips and rear.
  - **Shoulder to Shoulder**: Measure across the back from shoulder bone to shoulder bone.
  - **Hollow to Hem / Desired Length**: Measure from collarbone down to where you want the hemline.
  - **Sleeve Length**: From top of shoulder down to wrist / desired sleeve ending.
* **Fit Notes**: Enter your exact measurements in the Order Notes at checkout or message our tailor concierge immediately after placing your order.`,
  },
  {
    id: 'women_rtw',
    name: "Women's Ready-to-Wear",
    badge: 'UK / US / EU',
    description: 'Standard sizing conversion table for dresses, tops and outerwear',
    suggestedSizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    markdown: `### Women's Ready-to-Wear Size Guide
| Size | UK | US | EU | Bust (in) | Waist (in) | Hips (in) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| XS | 6 | 2 | 34 | 31.5 - 32.5 | 24 - 25 | 34 - 35 |
| S | 8 | 4 | 36 | 33.5 - 34.5 | 26 - 27 | 36 - 37 |
| M | 10 | 6 | 38 | 35.5 - 36.5 | 28 - 29 | 38 - 39 |
| L | 12 | 8 | 40 | 37.5 - 39 | 30 - 31.5 | 40 - 41.5 |
| XL | 14 | 10 | 42 | 40 - 42 | 32.5 - 34 | 42.5 - 44 |
| XXL | 16 | 12 | 44 | 43 - 45 | 35 - 37 | 45.5 - 47.5 |`,
  },
  {
    id: 'bottoms',
    name: "Trousers & Skirts",
    badge: 'Waist & Length',
    description: 'Waist, hips, inseam and rise measurements',
    suggestedSizes: ['26', '28', '30', '32', '34', '36', '38'],
    markdown: `### Bottoms & Skirts Sizing Chart
| Waist Size | Hip (in) | Inseam Regular (in) | Inseam Long (in) |
| :--- | :--- | :--- | :--- |
| 26 (XS) | 35 - 36 | 30 | 32 |
| 28 (S) | 37 - 38 | 30.5 | 32.5 |
| 30 (M) | 39 - 40 | 31 | 33 |
| 32 (L) | 41 - 42 | 31.5 | 33.5 |
| 34 (XL) | 43 - 44 | 32 | 34 |
| 36 (XXL) | 45 - 46 | 32 | 34 |`,
  },
  {
    id: 'mens_tailoring',
    name: "Men's Tailoring & Suits",
    badge: 'Tailored',
    description: 'Chest, waist, neck and arm length',
    suggestedSizes: ['36R', '38R', '40R', '42R', '44R', '46R'],
    markdown: `### Men's Tailoring & Suit Size Guide
| Jacket Size | Chest (in) | Waist (in) | Neck (in) | Sleeve (in) |
| :--- | :--- | :--- | :--- | :--- |
| 36R (S) | 36 - 38 | 30 - 31 | 14.5 - 15 | 32.5 |
| 38R (M) | 38 - 40 | 32 - 33 | 15.5 | 33 |
| 40R (L) | 40 - 42 | 34 - 35 | 16 | 33.5 |
| 42R (XL) | 42 - 44 | 36 - 37 | 16.5 | 34 |
| 44R (XXL) | 44 - 46 | 38 - 40 | 17 | 34.5 |`,
  },
  {
    id: 'shoes',
    name: "Footwear & Shoes",
    badge: 'EU / UK / US',
    description: 'EU, UK, US and Foot Length (cm)',
    suggestedSizes: ['37', '38', '39', '40', '41', '42', '43', '44', '45'],
    markdown: `### Footwear Size Conversion
| EU | UK | US Men | US Women | Foot Length (cm) |
| :--- | :--- | :--- | :--- | :--- |
| 37 | 4 | 5 | 6.5 | 23.5 |
| 38 | 5 | 6 | 7.5 | 24.2 |
| 39 | 6 | 6.5 | 8 | 24.8 |
| 40 | 6.5 | 7.5 | 9 | 25.5 |
| 41 | 7.5 | 8.5 | 10 | 26.2 |
| 42 | 8 | 9 | 10.5 | 26.8 |
| 43 | 9 | 10 | 11.5 | 27.5 |
| 44 | 9.5 | 10.5 | 12 | 28.2 |
| 45 | 10.5 | 11.5 | 13 | 28.8 |`,
  },
];

export const POPULAR_FASHION_COLORS = [
  { name: 'Black', hex: '#000000' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Navy Blue', hex: '#1E3A8A' },
  { name: 'Ivory / Cream', hex: '#FDFBF7' },
  { name: 'Beige', hex: '#E5D3B3' },
  { name: 'Burgundy', hex: '#800020' },
  { name: 'Emerald Green', hex: '#047857' },
  { name: 'Charcoal Gray', hex: '#374151' },
  { name: 'Royal Blue', hex: '#2563EB' },
  { name: 'Rose Gold', hex: '#B76E79' },
  { name: 'Terracotta', hex: '#E2725B' },
  { name: 'Olive Green', hex: '#556B2F' },
];

export const FABRIC_SUGGESTIONS = [
  '100% Organic Cotton',
  'Silk & Satin Blend',
  'Pure Linen',
  'Wool & Cashmere',
  'Denim & Cotton Twill',
  'Velvet',
  'Rayon / Viscose',
  'Spandex / Lycra Stretch',
];

export const CARE_SUGGESTIONS = [
  'Machine wash cold at 30°C',
  'Dry clean only',
  'Hand wash separately',
  'Do not tumble dry',
  'Cool iron on reverse',
  'Line dry in shade',
];

export type UserRole = 'super_admin' | 'store_manager' | 'catalog_editor';

export interface ProductFormEditorProps {
  initialProduct?: Product | null;
  allProducts: Product[];
  categories: { id: string; name: string }[];
  currentUserRole?: UserRole;
  onSaveProduct: (product: Product, publishImmediately: boolean) => void;
  onCancel: () => void;
  onDuplicateProduct?: (product: Product) => void;
  onSwitchProductToEdit?: (product: Product) => void;
  onAddCategory?: (categoryName: string) => Promise<string | void> | string | void;
}

export interface ImageMetadata {
  url: string;
  width: number;
  height: number;
  aspectRatio: number;
  originalSizeKb?: number;
  compressedSizeKb?: number;
  warnings: string[];
  isCompressed?: boolean;
  isTransparent?: boolean;
}

export type SectionTabId =
  | 'basic_info'
  | 'media'
  | 'pricing'
  | 'variants'
  | 'organization'
  | 'category_specs'
  | 'description'
  | 'seo'
  | 'shipping'
  | 'publish';

interface SectionConfig {
  id: SectionTabId;
  label: string;
  shortLabel: string;
  icon: React.ElementType;
}

const SECTION_TABS: SectionConfig[] = [
  { id: 'basic_info', label: 'Basic Info', shortLabel: 'Basic', icon: FileText },
  { id: 'media', label: 'Media Assets', shortLabel: 'Media', icon: ImageIcon },
  { id: 'pricing', label: 'Pricing & Taxes', shortLabel: 'Pricing', icon: DollarSign },
  { id: 'variants', label: 'Variants & Stock', shortLabel: 'Variants', icon: Layers },
  { id: 'organization', label: 'Organization', shortLabel: 'Category', icon: FolderTree },
  { id: 'category_specs', label: 'Category & Expiry', shortLabel: 'Compliance', icon: ShieldAlert },
  { id: 'description', label: 'Features & Description', shortLabel: 'Features', icon: Sparkles },
  { id: 'seo', label: 'SEO & Search', shortLabel: 'SEO', icon: Globe },
  { id: 'shipping', label: 'Shipping & Logistics', shortLabel: 'Shipping', icon: Truck },
  { id: 'publish', label: 'Status & Publish', shortLabel: 'Publish', icon: CheckCircle2 }
];

export const generateSlug = (title: string): string => {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export function ProductFormEditor({
  initialProduct,
  allProducts,
  categories,
  currentUserRole = 'super_admin',
  onSaveProduct,
  onCancel,
  onDuplicateProduct,
  onSwitchProductToEdit,
  onAddCategory,
}: ProductFormEditorProps) {
  const isEditing = !!initialProduct?.id;
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Active section tab in single-page editor
  const [activeTab, setActiveTab] = useState<SectionTabId>('basic_info');

  // Smooth scroll to section in Single-Page layout
  const scrollToSection = (sectionId: SectionTabId) => {
    setActiveTab(sectionId);
    const el = document.getElementById(`section-${sectionId}`);
    const container = scrollContainerRef.current || document.getElementById('product-form-scroll-container');
    if (el && container) {
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const scrollOffset = elRect.top - containerRect.top + container.scrollTop - 24;
      container.scrollTo({ top: Math.max(0, scrollOffset), behavior: 'smooth' });
    } else if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Track active section on scroll
  useEffect(() => {
    const container = scrollContainerRef.current || document.getElementById('product-form-scroll-container');
    if (!container) return;

    const handleScroll = () => {
      const scrollPos = container.scrollTop + 140;
      for (let i = SECTION_TABS.length - 1; i >= 0; i--) {
        const tab = SECTION_TABS[i];
        const el = document.getElementById(`section-${tab.id}`);
        if (el && el.offsetTop <= scrollPos) {
          setActiveTab(tab.id);
          break;
        }
      }
    };
    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);
  const [role, setRole] = useState<UserRole>(currentUserRole);

  // Organization & Dynamic Category Management
  const [localCategories, setLocalCategories] = useState<{ id: string; name: string }[]>(() => {
    return categories && categories.length > 0 ? categories : [];
  });

  useEffect(() => {
    setLocalCategories((prev) => {
      const map = new Map<string, { id: string; name: string }>();
      (categories || []).forEach((c) => map.set(c.id, c));
      prev.forEach((c) => {
        if (!map.has(c.id)) map.set(c.id, c);
      });
      return Array.from(map.values());
    });
  }, [categories]);

  const activeCategories = localCategories.length > 0 ? localCategories : categories;

  // Local draft cache key for product creation and editing
  const draftKey = useMemo(() => {
    return initialProduct ? `veloce_edit_product_draft_${initialProduct.id}` : 'veloce_new_product_draft';
  }, [initialProduct]);

  // Local draft cache for product creation and editing
  const draftData = useMemo(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(draftKey);
        if (saved) return JSON.parse(saved);
      } catch (e) {
        // ignore
      }
    }
    return null;
  }, [draftKey]);

  // --- FORM STATES ---
  // Basic Info
  const [title, setTitle] = useState(initialProduct?.name || draftData?.title || '');
  const [slug, setSlug] = useState(initialProduct?.slug || draftData?.slug || generateSlug(initialProduct?.name || draftData?.title || ''));
  const [isSlugCustom, setIsSlugCustom] = useState(!!initialProduct?.slug || !!draftData?.slug);
  const [brand, setBrand] = useState(initialProduct?.brand || draftData?.brand || 'Veloce Kenya');
  const [countryOfOrigin, setCountryOfOrigin] = useState(
    initialProduct?.countryOfOrigin || draftData?.countryOfOrigin || (initialProduct as any)?.country_of_origin || 'Kenya'
  );
  const [shortDescription, setShortDescription] = useState(
    initialProduct?.shortDescription || draftData?.shortDescription || (initialProduct?.description ? cleanDescriptionExcerpt(initialProduct.description, 200) : '')
  );
  const [status, setStatus] = useState<
    'draft' | 'scheduled' | 'published' | 'archived' | 'Active' | 'Inactive'
  >( (initialProduct?.status as any) || 'draft');
  const [publishAt, setPublishAt] = useState(initialProduct?.publishAt || '');
  const [isFeatured, setIsFeatured] = useState<boolean>(() => {
    const raw =
      initialProduct?.isFeatured !== undefined
        ? initialProduct.isFeatured
        : (initialProduct as any)?.is_featured !== undefined
        ? (initialProduct as any).is_featured
        : draftData?.isFeatured;
    return raw === true || raw === 1 || raw === '1' || raw === 'true';
  });
  const [prodType, setProdType] = useState<'physical' | 'digital' | 'service'>(
    initialProduct?.type || draftData?.prodType || 'physical'
  );

  // Media & Rich Media State
  const [images, setImages] = useState<string[]>(() => {
    if (Array.isArray(draftData?.images) && draftData.images.length > 0) {
      return draftData.images;
    }
    if (initialProduct?.images && initialProduct.images.length > 0) {
      return initialProduct.images;
    }
    if (initialProduct?.imageUrl) {
      return [initialProduct.imageUrl];
    }
    return [];
  });
  const [primaryImageIndex, setPrimaryImageIndex] = useState<number>(0);
  const [imageAltTexts, setImageAltTexts] = useState<Record<number, string>>(
    initialProduct?.imageAltTexts || { 0: initialProduct?.name || '' }
  );
  const [newImageUrlInput, setNewImageUrlInput] = useState('');
  const [videoUrl, setVideoUrl] = useState(initialProduct?.videoUrl || '');
  const [images360, setImages360] = useState<string[]>(initialProduct?.images360 || []);

  const [imagesMeta, setImagesMeta] = useState<Record<string, ImageMetadata>>({});
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [isDropzoneActive, setIsDropzoneActive] = useState(false);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [isMediaLibraryOpen, setIsMediaLibraryOpen] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<{ type: 'info' | 'warning' | 'success'; text: string } | null>(null);

  // 360 Spin Viewer State
  const [spin360Index, setSpin360Index] = useState<number>(0);
  const [isAutoSpinning, setIsAutoSpinning] = useState<boolean>(false);
  const [is360DropzoneActive, setIs360DropzoneActive] = useState(false);

  const galleryFileInputRef = useRef<HTMLInputElement>(null);
  const spin360FileInputRef = useRef<HTMLInputElement>(null);
  const videoFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let interval: any = null;
    if (isAutoSpinning && images360.length > 1) {
      interval = setInterval(() => {
        setSpin360Index((prev) => (prev + 1) % images360.length);
      }, 150);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAutoSpinning, images360.length]);

  // Pricing State Initializer
  const initialOriginalPrice =
    initialProduct?.previousPrice !== undefined && initialProduct?.previousPrice !== null && Number(initialProduct.previousPrice) > (initialProduct.price || 0)
      ? Number(initialProduct.previousPrice)
      : initialProduct?.originalPrice !== undefined && initialProduct?.originalPrice !== null && Number(initialProduct.originalPrice) > (initialProduct.price || 0)
      ? Number(initialProduct.originalPrice)
      : (initialProduct as any)?.original_price !== undefined && (initialProduct as any)?.original_price !== null && Number((initialProduct as any).original_price) > (initialProduct.price || 0)
      ? Number((initialProduct as any).original_price)
      : initialProduct?.basePrice || initialProduct?.price || 0;

  const [basePrice, setBasePrice] = useState<number>(draftData?.basePrice !== undefined ? Number(draftData.basePrice) : initialOriginalPrice);
  const [salePrice, setSalePrice] = useState<number | ''>(() => {
    if (draftData?.salePrice !== undefined && draftData.salePrice !== '') {
      return Number(draftData.salePrice);
    }
    if (initialProduct?.salePrice !== undefined && initialProduct?.salePrice !== null && (initialProduct?.salePrice as any) !== '') {
      const sp = Number(initialProduct.salePrice);
      if (sp > 0 && sp < initialOriginalPrice) {
        return sp;
      }
    }
    if (initialOriginalPrice > (initialProduct?.price || 0) && (initialProduct?.price || 0) > 0) {
      return Number(initialProduct?.price);
    }
    return '';
  });
  const [saleStartAt, setSaleStartAt] = useState(initialProduct?.saleStartAt || '');
  const [saleEndAt, setSaleEndAt] = useState(
    initialProduct?.saleEndAt || initialProduct?.saleEndDate || ''
  );
  const initialCostPrice =
    initialProduct?.costPrice !== undefined && initialProduct?.costPrice !== null && (initialProduct.costPrice as any) !== ''
      ? initialProduct.costPrice
      : (initialProduct as any)?.cost_price !== undefined && (initialProduct as any)?.cost_price !== null && (initialProduct as any)?.cost_price !== ''
      ? (initialProduct as any).cost_price
      : initialProduct?.agreedCostPrice !== undefined && initialProduct?.agreedCostPrice !== null && (initialProduct.agreedCostPrice as any) !== ''
      ? initialProduct.agreedCostPrice
      : (initialProduct as any)?.agreed_cost_price !== undefined && (initialProduct as any)?.agreed_cost_price !== null && (initialProduct as any)?.agreed_cost_price !== ''
      ? (initialProduct as any).agreed_cost_price
      : '';
  const [costPrice, setCostPrice] = useState<number | ''>(
    initialCostPrice !== '' && !isNaN(Number(initialCostPrice)) ? Number(initialCostPrice) : ''
  );
  const initialTaxInfo = getProductTaxInfo(initialProduct || {});
  const [taxStatus, setTaxStatus] = useState<TaxStatus>(initialTaxInfo.taxStatus);
  const [taxRate, setTaxRate] = useState<number>(initialTaxInfo.taxRate);
  const [taxClass, setTaxClass] = useState<string>(initialTaxInfo.taxClass);
  const [currency] = useState('KES');

  // Supplier & Consignment Sourcing State
  const [suppliersList, setSuppliersList] = useState<Supplier[]>([]);
  const [isLoadingSuppliers, setIsLoadingSuppliers] = useState<boolean>(false);
  const [supplierId, setSupplierId] = useState<string>(initialProduct?.supplierId || '');
  const [supplierName, setSupplierName] = useState<string>(initialProduct?.supplierName || '');
  const [supplierSku, setSupplierSku] = useState<string>(initialProduct?.supplierSku || '');
  const [agreedCostPrice, setAgreedCostPrice] = useState<number | ''>(
    initialProduct?.agreedCostPrice !== undefined && initialProduct?.agreedCostPrice !== null && (initialProduct.agreedCostPrice as any) !== ''
      ? Number(initialProduct.agreedCostPrice)
      : (initialCostPrice !== '' && !isNaN(Number(initialCostPrice)) ? Number(initialCostPrice) : '')
  );
  const [leadTimeDays, setLeadTimeDays] = useState<number>(initialProduct?.leadTimeDays || 3);
  const [isPrimarySupplier, setIsPrimarySupplier] = useState<boolean>(
    initialProduct?.isPrimarySupplier !== undefined ? initialProduct.isPrimarySupplier : true
  );
  const [showQuickAddSupplierModal, setShowQuickAddSupplierModal] = useState<boolean>(false);
  const [quickSupplierForm, setQuickSupplierForm] = useState<{
    name: string;
    company_name: string;
    email: string;
    phone: string;
    payment_terms: SupplierPaymentTerms;
    mpesa_number: string;
    notes: string;
  }>({
    name: '',
    company_name: '',
    email: '',
    phone: '',
    payment_terms: 'Consignment Sale',
    mpesa_number: '',
    notes: ''
  });
  const [isSavingQuickSupplier, setIsSavingQuickSupplier] = useState<boolean>(false);

  // Fetch available suppliers on mount
  useEffect(() => {
    let isMounted = true;
    setIsLoadingSuppliers(true);
    supplierApi
      .getSuppliers()
      .then((data) => {
        if (isMounted) {
          setSuppliersList(data);
          if (initialProduct?.supplierId) {
            const matched = data.find((s) => s.id === initialProduct.supplierId);
            if (matched) {
              setSupplierName(matched.name);
            }
          }
        }
      })
      .catch((err) => console.warn('Could not load suppliers for product editor:', err))
      .finally(() => {
        if (isMounted) setIsLoadingSuppliers(false);
      });
    return () => {
      isMounted = false;
    };
  }, [initialProduct?.supplierId]);

  const handleSupplierChange = (newSupId: string) => {
    setSupplierId(newSupId);
    if (!newSupId) {
      setSupplierName('');
      setSupplierSku('');
      return;
    }
    const sup = suppliersList.find((s) => s.id === newSupId);
    if (sup) {
      setSupplierName(sup.name);
      if (!supplierSku || supplierSku.startsWith('SUP-')) {
        const categoryName = activeCategories.find((c) => c.id === categoryId)?.name || initialProduct?.category || 'GEN';
        const prodSkuPart = sku.trim() || generateSku(categoryName, title || 'PROD');
        setSupplierSku(`${sup.code}-${prodSkuPart}`);
      }
      if (costPrice !== '' && (agreedCostPrice === '' || agreedCostPrice === 0)) {
        setAgreedCostPrice(costPrice);
      } else if (agreedCostPrice !== '' && (costPrice === '' || costPrice === 0)) {
        setCostPrice(agreedCostPrice);
      }
    }
  };

  const handleCreateQuickSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSupplierForm.name.trim()) return;
    setIsSavingQuickSupplier(true);
    try {
      const created = await supplierApi.createSupplier(quickSupplierForm);
      setSuppliersList((prev) => [created, ...prev]);
      setSupplierId(created.id);
      setSupplierName(created.name);
      if (sku) {
        setSupplierSku(`${created.code}-${sku}`);
      }
      if (costPrice !== '') {
        setAgreedCostPrice(costPrice);
      }
      setShowQuickAddSupplierModal(false);
      setQuickSupplierForm({
        name: '',
        company_name: '',
        email: '',
        phone: '',
        payment_terms: 'Consignment Sale',
        mpesa_number: '',
        notes: ''
      });
    } catch (err) {
      alert('Failed to register supplier. Please try again.');
    } finally {
      setIsSavingQuickSupplier(false);
    }
  };

  const selectedSupplier = suppliersList.find((s) => s.id === supplierId);

  // Helper to check if a product has variations/variants configured
  const checkHasVariants = (prod?: Product | null): boolean => {
    if (!prod) return false;
    const anyProd = prod as any;

    const prodCategory = String(anyProd.category || '').toLowerCase();
    const prodName = String(anyProd.name || '').toLowerCase();
    const isFood = prodCategory.includes('food') || prodCategory.includes('beverage') || prodCategory.includes('snack') || prodCategory.includes('grocery') || prodName.includes('pepero');

    // Explicit false checks - must strictly respect disabled state when no custom variant matrix exists
    if (
      anyProd.hasVariants === false ||
      anyProd.has_variants === false ||
      anyProd.hasVariants === 0 ||
      anyProd.has_variants === 0 ||
      anyProd.hasVariants === 'false' ||
      anyProd.has_variants === 'false'
    ) {
      const hasMatrix = Array.isArray(anyProd.variantMatrix || anyProd.variant_matrix) && (anyProd.variantMatrix || anyProd.variant_matrix).some((v: any) => v && v.attributes && Object.keys(v.attributes).length > 0);
      if (!hasMatrix) {
        return false;
      }
    }

    if (isFood) {
      // Food products must only have variants if an explicit non-empty variantMatrix with attributes was configured
      const hasMatrix = Array.isArray(anyProd.variantMatrix || anyProd.variant_matrix) && (anyProd.variantMatrix || anyProd.variant_matrix).some((v: any) => v && v.attributes && Object.keys(v.attributes).length > 0);
      return Boolean(hasMatrix);
    }

    const hasMatrixArr = Array.isArray(anyProd.variantMatrix || anyProd.variant_matrix) && (anyProd.variantMatrix || anyProd.variant_matrix).length > 0;
    const hasVariantsArr = Array.isArray(anyProd.variants) && anyProd.variants.length > 0;
    if (hasMatrixArr || hasVariantsArr) {
      return true;
    }

    const hasOptionsArr = Array.isArray(anyProd.options) && anyProd.options.some((o: any) => o && Array.isArray(o.values) && o.values.length > 0);
    const hasVariationsArr = Array.isArray(anyProd.variations) && anyProd.variations.some((v: any) => v && Array.isArray(v.options) && v.options.length > 0);
    if (hasOptionsArr || hasVariationsArr) {
      return true;
    }

    // Explicit true checks
    if (
      anyProd.hasVariants === true ||
      anyProd.has_variants === true ||
      anyProd.hasVariants === 1 ||
      anyProd.has_variants === 1 ||
      anyProd.hasVariants === 'true' ||
      anyProd.has_variants === 'true'
    ) {
      return true;
    }

    return false;
  };

  const extractOptionsFromProduct = (prod?: Product | null): ProductOption[] => {
    if (!prod || !checkHasVariants(prod)) {
      return [];
    }

    const anyProd = prod as any;
    const rawOpts = anyProd.options;
    const parsedOpts: ProductOption[] = Array.isArray(rawOpts)
      ? rawOpts
      : typeof rawOpts === 'string' && (rawOpts as string).trim().startsWith('[')
      ? (() => { try { return JSON.parse(rawOpts); } catch { return []; } })()
      : [];

    if (parsedOpts.length > 0) {
      return parsedOpts.map((opt, oIdx) => ({
        ...opt,
        values: (opt.values || []).map((v, vIdx) => {
          const isColor = opt.name.toLowerCase().trim() === 'color' || opt.name.toLowerCase().trim() === 'colour';
          const hex = isColor ? (v.hexColor || v.hexCode || v.hex_code || resolveColorHex(v.name)) : undefined;
          return {
            ...v,
            hexColor: hex,
            hexCode: hex,
            hex_code: hex,
          };
        }),
      }));
    }

    const rawMatrix = anyProd.variantMatrix || anyProd.variant_matrix || anyProd.variants;
    const parsedMatrix: ProductVariant[] = Array.isArray(rawMatrix)
      ? rawMatrix
      : typeof rawMatrix === 'string' && (rawMatrix as string).trim().startsWith('[')
      ? (() => { try { return JSON.parse(rawMatrix); } catch { return []; } })()
      : [];

    if (parsedMatrix.length > 0) {
      const keys = Array.from(new Set(parsedMatrix.flatMap((v) => Object.keys(v.attributes || {}))));
      if (keys.length > 0) {
        return keys.map((k, idx) => {
          const vals = Array.from(new Set(parsedMatrix.map((v) => v.attributes[k]).filter(Boolean)));
          const isColor = k.toLowerCase().trim() === 'color' || k.toLowerCase().trim() === 'colour';
          return {
            id: `opt-${idx}`,
            name: k.charAt(0).toUpperCase() + k.slice(1),
            position: idx,
            values: vals.map((valName, vIdx) => {
              const hex = isColor ? resolveColorHex(valName) : undefined;
              return {
                id: `val-${idx}-${vIdx}`,
                name: valName,
                position: vIdx,
                hexColor: hex,
                hexCode: hex,
                hex_code: hex,
              };
            }),
          };
        });
      }
    }

    const rawVariations = anyProd.variations;
    const parsedVariations = Array.isArray(rawVariations)
      ? rawVariations
      : typeof rawVariations === 'string' && (rawVariations as string).trim().startsWith('[')
      ? (() => { try { return JSON.parse(rawVariations); } catch { return []; } })()
      : [];

    if (parsedVariations.length > 0) {
      return parsedVariations.map((v: any, idx: number) => {
        const optName = v.name || `Option ${idx + 1}`;
        const rawVals = Array.isArray(v.options) ? v.options : (Array.isArray(v.values) ? v.values : []);
        const isColor = optName.toLowerCase().trim() === 'color' || optName.toLowerCase().trim() === 'colour';
        return {
          id: `opt-${idx}`,
          name: optName,
          position: idx,
          values: rawVals.map((val: any, vIdx: number) => {
            const valName = typeof val === 'string' ? val : (val.name || String(val));
            const hex = isColor ? (val.hexColor || val.hexCode || val.hex_code || resolveColorHex(valName)) : undefined;
            return {
              id: `val-${idx}-${vIdx}`,
              name: valName,
              position: vIdx,
              hexColor: hex,
              hexCode: hex,
              hex_code: hex,
            };
          }),
        };
      });
    }

    return [];
  };

  const extractVariantsFromProduct = (prod?: Product | null): ProductVariant[] => {
    if (!prod || !checkHasVariants(prod)) return [];
    if (prod.variants && Array.isArray(prod.variants) && prod.variants.length > 0) {
      return prod.variants;
    }
    if (prod.variantMatrix && Array.isArray(prod.variantMatrix) && prod.variantMatrix.length > 0) {
      return prod.variantMatrix;
    }
    if ((prod as any).variant_matrix && Array.isArray((prod as any).variant_matrix) && (prod as any).variant_matrix.length > 0) {
      return (prod as any).variant_matrix;
    }
    return [];
  };

  // Variants & Inventory - Disabled by default; only admin can enable
  const [hasVariants, setHasVariants] = useState<boolean>(() => {
    if (!isEditing) return false;
    return checkHasVariants(initialProduct);
  });

  const [options, setOptions] = useState<ProductOption[]>(() => {
    if (!isEditing) return [];
    return extractOptionsFromProduct(initialProduct);
  });

  const [colorImages, setColorImages] = useState<Record<string, OptionValueImage[]>>(() => {
    if (!isEditing) return {};
    return checkHasVariants(initialProduct) ? (initialProduct?.colorImages || (initialProduct as any)?.color_images || {}) : {};
  });

  const [variants, setVariants] = useState<ProductVariant[]>(() => {
    if (!isEditing) return [];
    return extractVariantsFromProduct(initialProduct);
  });

  // Custom Variant Attributes Management (e.g. Material, Storage, Style, Pack Size)
  interface CustomVariantAttr {
    id: string;
    name: string;
    options: string;
  }

  const [customVariantAttrs, setCustomVariantAttrs] = useState<CustomVariantAttr[]>(() => {
    if (initialProduct?.variantMatrix && initialProduct.variantMatrix.length > 0) {
      const keys = new Set<string>();
      initialProduct.variantMatrix.forEach((v) => {
        Object.keys(v.attributes || {}).forEach((k) => {
          if (k !== 'size' && k !== 'color') keys.add(k);
        });
      });
      return Array.from(keys).map((k, idx) => {
        const vals = Array.from(
          new Set(initialProduct.variantMatrix!.map((v) => v.attributes[k]).filter(Boolean))
        );
        return {
          id: `custom-attr-${idx}`,
          name: k.charAt(0).toUpperCase() + k.slice(1),
          options: vals.join(', ')
        };
      });
    }
    return [
      { id: 'ca-1', name: 'Material', options: 'Leather, Synthetic, Canvas' }
    ];
  });

  const [newAttrNameInput, setNewAttrNameInput] = useState('');
  const [newAttrOptionsInput, setNewAttrOptionsInput] = useState('');

  // Dedicated Measurement Unit Pair State
  const [measurementValInput, setMeasurementValInput] = useState<string>('1');
  const [measurementUnitSelect, setMeasurementUnitSelect] = useState<string>('kg');

  // Single Custom Variant Form State
  const [showAddSingleVariant, setShowAddSingleVariant] = useState(false);
  const [singleVariantSku, setSingleVariantSku] = useState('');
  const [singleVariantPrice, setSingleVariantPrice] = useState<string>('');
  const [singleVariantStock, setSingleVariantStock] = useState<number>(5);
  const [singleVariantAttrs, setSingleVariantAttrs] = useState<Record<string, string>>({
    color: '',
    size: '',
    material: '',
    weight: '',
    length: ''
  });

  // Bulk actions for variant prices & stock
  const [bulkPriceInput, setBulkPriceInput] = useState<string>('');
  const [bulkStockInput, setBulkStockInput] = useState<string>('');
  const [sku, setSku] = useState(initialProduct?.sku || '');
  const [isSkuCustom, setIsSkuCustom] = useState<boolean>(!!initialProduct?.sku);
  const [stockQty, setStockQty] = useState<number>(initialProduct?.stock ?? 10);
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(
    initialProduct?.lowStockThreshold ?? 5
  );
  const [trackInventory, setTrackInventory] = useState<boolean>(
    initialProduct?.trackInventory !== false
  );

  // Organization
  const [categoryId, setCategoryId] = useState<string>(
    activeCategories.find((c) => c.name.toLowerCase() === initialProduct?.category?.toLowerCase())?.id ||
      activeCategories[0]?.id ||
      '1'
  );

  // Quick Category Creation States
  const [showCreateCategory, setShowCreateCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [categoryCreationError, setCategoryCreationError] = useState<string | null>(null);
  const [categorySuccessMessage, setCategorySuccessMessage] = useState<string | null>(null);

  const handleQuickCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryCreationError('Please enter a category name');
      return;
    }

    const newSlug = generateSlug(trimmed).toLowerCase();
    const stored = loadCategoriesFromStorage();
    const allKnown = [
      ...activeCategories,
      ...localCategories,
      ...stored,
    ];

    // Check if category name or URL slug already exists (case-insensitive)
    const existing = allKnown.find(
      (c) => c.name && c.name.trim().toLowerCase() === trimmed.toLowerCase()
    ) || allKnown.find(
      (c) => (c as any).slug && (c as any).slug.trim().toLowerCase() === newSlug
    );

    if (existing) {
      setCategoryId(existing.id);
      setSubcategoryId('');
      setShowCreateCategory(false);
      setNewCategoryName('');
      setNewCategoryDesc('');
      setCategoryCreationError(null);
      setCategorySuccessMessage(`Category "${existing.name}" already exists and was selected`);
      setTimeout(() => setCategorySuccessMessage(null), 3500);
      return;
    }

    setIsCreatingCategory(true);
    setCategoryCreationError(null);

    try {
      const newId = `cat-${Date.now()}`;
      const newSlug = generateSlug(trimmed);
      const newCatObj: Category = {
        id: newId,
        name: trimmed,
        slug: newSlug,
        parentId: null,
        description: newCategoryDesc.trim() || `${trimmed} collection`,
        imageUrl: '',
        status: 'Active',
        displayOrder: 99,
        previousSlugs: [],
        productCount: 1,
        createdAt: new Date().toISOString(),
      };

      // 1. Save to localStorage category store
      const currentStored = loadCategoriesFromStorage();
      const updatedList = [
        ...currentStored.filter((c) => c.name.toLowerCase() !== trimmed.toLowerCase()),
        newCatObj,
      ];
      saveCategoriesToStorage(updatedList);

      // 2. Synchronize to backend if API is reachable
      try {
        await categoriesApi.createCategory({
          id: newId,
          name: trimmed,
          slug: newSlug,
          description: newCategoryDesc.trim() || `${trimmed} collection`,
          status: 'Active',
        });
      } catch (backendErr) {
        console.warn('[ProductFormEditor] Single create API call fallback:', backendErr);
      }

      // 3. Update local state in editor
      const newLocalEntry = { id: newId, name: trimmed };
      setLocalCategories((prev) => [...prev, newLocalEntry]);
      setCategoryId(newId);
      setSubcategoryId('');

      // 4. If parent passed onAddCategory callback, notify it
      if (onAddCategory) {
        try {
          await onAddCategory(trimmed);
        } catch {}
      }

      // 5. Broadcast global event so other components refresh
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('veloce_categories_updated', { detail: updatedList }));
      }

      // 6. Reset form & show feedback
      setShowCreateCategory(false);
      setNewCategoryName('');
      setNewCategoryDesc('');
      setCategorySuccessMessage(`✓ Category "${trimmed}" created & selected!`);
      setTimeout(() => setCategorySuccessMessage(null), 4000);
    } catch (err: any) {
      console.error('[ProductFormEditor] Failed to create category:', err);
      setCategoryCreationError(err?.message || 'Failed to create category. Please try again.');
    } finally {
      setIsCreatingCategory(false);
    }
  };
  const sectionNavTabsRef = useRef<HTMLDivElement>(null);

  const scrollSectionTabs = (direction: 'left' | 'right') => {
    if (sectionNavTabsRef.current) {
      const scrollAmount = direction === 'left' ? -220 : 220;
      sectionNavTabsRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };
  const [subcategoryId, setSubcategoryId] = useState<string>(initialProduct?.subcategoryId || '');
  const [tags, setTags] = useState<string[]>(() => {
    if (Array.isArray(initialProduct?.tags)) return initialProduct.tags;
    if (typeof initialProduct?.tags === 'string' && (initialProduct.tags as string).trim()) {
      return (initialProduct.tags as string).split(',').map((t) => t.trim()).filter(Boolean);
    }
    return ['featured', 'express-delivery'];
  });
  const [newTagInput, setNewTagInput] = useState('');
  const [relatedProducts, setRelatedProducts] = useState<string[]>(() => {
    if (Array.isArray(initialProduct?.relatedProducts)) return initialProduct.relatedProducts;
    if (typeof initialProduct?.relatedProducts === 'string' && (initialProduct.relatedProducts as string).trim()) {
      return (initialProduct.relatedProducts as string).split(',').map((r) => r.trim()).filter(Boolean);
    }
    return [];
  });

  // Description & Specs
  const [description, setDescription] = useState(
    initialProduct?.detailedDescription || initialProduct?.description || ''
  );
  const descriptionTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [descViewMode, setDescViewMode] = useState<'edit' | 'preview' | 'split'>('edit');
  const [showImageInsertModal, setShowImageInsertModal] = useState(false);
  const [showLayoutTemplateModal, setShowLayoutTemplateModal] = useState(false);
  const [showTableBuilderModal, setShowTableBuilderModal] = useState(false);
  const [tableBuilderHeading, setTableBuilderHeading] = useState('Technical Specifications');
  const [tableBuilderHeaders, setTableBuilderHeaders] = useState<string[]>(['Feature', 'Specification']);
  const [tableBuilderRows, setTableBuilderRows] = useState<string[][]>([
    ['Brand', ''],
    ['Model', ''],
    ['Key Feature', ''],
    ['Warranty', "Manufacturer's warranty – see our [Warranty Policy](/shipping-returns)"],
  ]);
  const [tableBuilderBulkInput, setTableBuilderBulkInput] = useState('');
  const [showTableBulkPaste, setShowTableBulkPaste] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkModalText, setLinkModalText] = useState('');
  const [linkModalUrl, setLinkModalUrl] = useState('');
  const [imageInsertType, setImageInsertType] = useState<'upload' | 'url' | 'gallery'>('upload');
  const [imageInsertUrl, setImageInsertUrl] = useState('');
  const [imageInsertAlt, setImageInsertAlt] = useState('');
  const [imageInsertCaption, setImageInsertCaption] = useState('');
  const [imageInsertLayout, setImageInsertLayout] = useState<'full' | 'split-left' | 'split-right' | 'center'>('full');
  const [showSpecPresetModal, setShowSpecPresetModal] = useState(false);
  const [specSearchTerm, setSpecSearchTerm] = useState('');
  const [activeToolbarDropdown, setActiveToolbarDropdown] = useState<'paragraph' | 'color' | 'align' | 'table' | 'ai' | null>(null);
  const [activeHeadingLabel, setActiveHeadingLabel] = useState<string>('Paragraph');
  const [isHtmlCodeMode, setIsHtmlCodeMode] = useState<boolean>(false);

  const handleClearFormatting = () => {
    const textarea = descriptionTextareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = description;
    const selectedText = currentText.substring(start, end);
    if (!selectedText) return;
    const cleaned = selectedText
      .replace(/<[^>]*>/g, '')
      .replace(/(\*\*|\*|<u>|<\/u>|~~|#+|>|`)/g, '');
    const newText = currentText.substring(0, start) + cleaned + currentText.substring(end);
    setDescription(newText);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start, start + cleaned.length);
    }, 10);
  };

  const handleIndent = (direction: 'in' | 'out') => {
    const textarea = descriptionTextareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = description;
    const selectedText = currentText.substring(start, end) || '';
    if (direction === 'in') {
      insertIntoDescription('  ', '', 'indented text');
    } else {
      if (selectedText.startsWith('  ')) {
        const newText = currentText.substring(0, start) + selectedText.slice(2) + currentText.substring(end);
        setDescription(newText);
      } else if (selectedText.startsWith('> ')) {
        const newText = currentText.substring(0, start) + selectedText.slice(2) + currentText.substring(end);
        setDescription(newText);
      }
    }
  };

  const handleInsertVideo = () => {
    const url = window.prompt('Enter YouTube, Vimeo, or MP4 video URL:');
    if (!url || !url.trim()) return;
    const trimmed = url.trim();
    let videoEmbed = '';
    if (trimmed.includes('youtube.com/watch?v=') || trimmed.includes('youtu.be/')) {
      const videoId = trimmed.includes('youtu.be/') ? trimmed.split('youtu.be/')[1].split('?')[0] : new URL(trimmed).searchParams.get('v');
      videoEmbed = `\n<div class="my-6 aspect-video rounded-2xl overflow-hidden shadow-lg border border-slate-200">\n  <iframe class="w-full h-full" src="https://www.youtube.com/embed/${videoId}" title="Product Video" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>\n</div>\n`;
    } else if (trimmed.includes('vimeo.com/')) {
      const vimeoId = trimmed.split('vimeo.com/')[1].split('?')[0];
      videoEmbed = `\n<div class="my-6 aspect-video rounded-2xl overflow-hidden shadow-lg border border-slate-200">\n  <iframe class="w-full h-full" src="https://player.vimeo.com/video/${vimeoId}" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>\n</div>\n`;
    } else {
      videoEmbed = `\n<div class="my-6 aspect-video rounded-2xl overflow-hidden shadow-lg border border-slate-200">\n  <video controls class="w-full h-full object-cover">\n    <source src="${trimmed}" type="video/mp4">\n    Your browser does not support the video tag.\n  </video>\n</div>\n`;
    }
    insertIntoDescription(videoEmbed, '', '');
  };

  const handleAIGenerate = (type: 'overview' | 'features' | 'luxury' | 'specs') => {
    setActiveToolbarDropdown(null);
    const prodTitle = title.trim() || 'This premium item';
    const prodBrand = brand.trim() || 'Ropenix Collections';

    let generatedText = '';
    if (type === 'overview') {
      generatedText = `\n### Elevate Your Everyday Style\nDesigned with meticulous attention to detail, **${prodTitle}** embodies modern sophistication and enduring craftsmanship by ${prodBrand}. Ideal for versatile styling across both casual settings and elevated occasions.\n`;
    } else if (type === 'features') {
      generatedText = `\n### Key Features & Benefits\n- **Premium Construction**: Engineered from select high-grade materials for optimal durability.\n- **Precision Tailoring**: Cut for a flattering silhouette that provides ease of movement and structured drape.\n- **Signature Detailing**: Custom hardware accents and clean stitch lines reflective of ${prodBrand}'s dedication to quality.\n- **Care Instructions**: Dry clean or gentle machine wash inside out to maintain color vibrance.\n`;
    } else if (type === 'luxury') {
      generatedText = `\n### The Craftsmanship Story\nEvery stitch of the **${prodTitle}** tells a story of refined East African heritage meeting contemporary global aesthetics. Sourced responsibly and finished by master artisans, this piece promises both tactile luxury and a distinctive wardrobe statement.\n`;
    } else if (type === 'specs') {
      generatedText = `\n### Technical Specifications\n| Specification | Details |\n| :--- | :--- |\n| **Model** | ${prodTitle} |\n| **Brand / Origin** | ${prodBrand} (Nairobi, Kenya) |\n| **Material** | 100% Breathable Structured Cotton / Silk Blend |\n| **Fit Profile** | Modern Tailored Fit |\n| **Care** | Machine wash cold / Tumble dry low |\n| **Warranty** | 30-Day Authentic Merchant Guarantee |\n`;
    }
    insertIntoDescription(generatedText, '', '');
  };

  const handleInsertTable = (type: 'standard' | 'specs' | 'sizing') => {
    setActiveToolbarDropdown(null);
    let tableMd = '';
    if (type === 'standard') {
      tableMd = `\n| Feature | Description | Specifications |\n| :--- | :--- | :--- |\n| Primary Material | 100% Structured Twill | Durable & Breathable |\n| Hardware | YKK Antique Brass | Reinforced Construction |\n\n`;
    } else if (type === 'specs') {
      tableMd = `\n| Technical Attribute | Specification |\n| :--- | :--- |\n| **Material Composition** | Premium Cotton / Polyester Blend |\n| **Weight** | 320 GSM |\n| **Country of Origin** | Kenya |\n| **Closure Type** | YKK Antique Brass Zipper |\n\n`;
    } else if (type === 'sizing') {
      tableMd = `\n| Size | Chest (in) | Waist (in) | Length (in) |\n| :--- | :--- | :--- | :--- |\n| **S** | 36 - 38 | 30 - 32 | 27 |\n| **M** | 39 - 41 | 33 - 35 | 28 |\n| **L** | 42 - 44 | 36 - 38 | 29 |\n| **XL** | 45 - 47 | 39 - 41 | 30 |\n\n`;
    }
    insertIntoDescription(tableMd, '', '');
  };

  const buildMarkdownFromTableBuilder = (): string => {
    const cleanHeaders = tableBuilderHeaders.map((h, i) => (h.trim() || `Column ${i + 1}`).replace(/\|/g, '\\|'));
    const colCount = Math.max(2, cleanHeaders.length);
    const headerRow = `| ${cleanHeaders.slice(0, colCount).join(' | ')} |`;
    const sepRow = `| ${cleanHeaders.slice(0, colCount).map(() => ':---').join(' | ')} |`;
    const bodyRows = tableBuilderRows
      .filter((row) => row.some((cell) => cell && cell.trim().length > 0))
      .map((row) => {
        const normalizedCells = Array.from({ length: colCount }, (_, cIdx) =>
          (row[cIdx] || '').trim().replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
        );
        return `| ${normalizedCells.join(' | ')} |`;
      });

    if (bodyRows.length === 0) return '';
    const headingLine = tableBuilderHeading.trim() ? `### ${tableBuilderHeading.trim()}\n` : '';
    return `\n${headingLine}${headerRow}\n${sepRow}\n${bodyRows.join('\n')}\n\n`;
  };

  const openTableBuilderWithDefaults = () => {
    setActiveToolbarDropdown(null);
    setTableBuilderHeading('Technical Specifications');
    setTableBuilderHeaders(['Feature', 'Specification']);
    if (Array.isArray(specs) && specs.some((s) => s.label?.trim() || s.value?.trim())) {
      setTableBuilderRows(
        specs
          .filter((s) => s.label?.trim() || s.value?.trim())
          .map((s) => [s.label.trim(), s.value.trim()])
      );
    } else {
      setTableBuilderRows([
        ['Brand', brand?.trim() || ''],
        ['Inputs', ''],
        ['Outputs', ''],
        ['Warranty', "Manufacturer's warranty – see our [Warranty Policy](/shipping-returns)"],
      ]);
    }
    setShowTableBulkPaste(false);
    setTableBuilderBulkInput('');
    setShowTableBuilderModal(true);
  };

  const handleImportTableBulkRows = () => {
    const lines = tableBuilderBulkInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const colCount = Math.max(2, tableBuilderHeaders.length);
    const parsedRows = lines.map((line) => {
      let parts: string[];
      if (line.includes('\t')) {
        parts = line.split('\t').map((s) => s.trim());
      } else if (line.includes('|')) {
        parts = line.replace(/^\||\|$/g, '').split('|').map((s) => s.trim());
      } else if (line.includes(':')) {
        const idx = line.indexOf(':');
        parts = [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
      } else {
        parts = [line, ''];
      }
      return Array.from({ length: colCount }, (_, idx) => parts[idx] || '');
    });
    setTableBuilderRows(parsedRows);
    setShowTableBulkPaste(false);
    setTableBuilderBulkInput('');
  };

  const handleFormatHeading = (prefix: string, label: string) => {
    setActiveToolbarDropdown(null);
    setActiveHeadingLabel(label);
    if (!prefix) {
      const textarea = descriptionTextareaRef.current;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const currentText = description;
      const selectedText = currentText.substring(start, end);
      const cleaned = selectedText.replace(/^(#+\s*|> )/gm, '');
      const newText = currentText.substring(0, start) + cleaned + currentText.substring(end);
      setDescription(newText);
      return;
    }
    insertIntoDescription(`\n${prefix}`, '\n', 'Heading text');
  };

  const handleAlignment = (align: 'left' | 'center' | 'right' | 'justify') => {
    setActiveToolbarDropdown(null);
    insertIntoDescription(`\n<div class="text-${align}">\n`, '\n</div>\n', 'Aligned content');
  };

  const handleColorStyle = (style: 'indigo' | 'emerald' | 'amber-callout' | 'strikethrough') => {
    setActiveToolbarDropdown(null);
    if (style === 'strikethrough') {
      insertIntoDescription('~~', '~~', 'strikethrough text');
    } else if (style === 'indigo') {
      insertIntoDescription('<span class="text-indigo-600 font-semibold">', '</span>', 'colored text');
    } else if (style === 'emerald') {
      insertIntoDescription('<span class="text-emerald-600 font-semibold">', '</span>', 'accent text');
    } else if (style === 'amber-callout') {
      insertIntoDescription('\n<div class="p-4 bg-amber-50 border-l-4 border-amber-500 rounded-r-xl my-3 text-amber-950 font-medium">\n💡 ', '\n</div>\n', 'Important note or highlight');
    }
  };

  const insertIntoDescription = (before: string, after: string = '', defaultText: string = '') => {
    const textarea = descriptionTextareaRef.current;
    if (!textarea) {
      setDescription(prev => prev + before + defaultText + after);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = description;
    const selectedText = currentText.substring(start, end) || defaultText;
    const newText = currentText.substring(0, start) + before + selectedText + after + currentText.substring(end);
    setDescription(newText);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selectedText.length);
    }, 10);
  };

  const handleInsertImageFromModal = (url: string, alt: string, caption: string, layout: string) => {
    if (!url.trim()) return;
    let snippet = '';
    const safeAlt = alt.trim() || 'Product Visual';
    const safeCaption = caption.trim();

    if (layout === 'full') {
      snippet = `\n<div class="my-6 rounded-2xl overflow-hidden shadow-md border border-slate-100 bg-slate-900 text-white relative">
  <img src="${url}" alt="${safeAlt}" class="w-full h-72 sm:h-96 object-cover" />
  ${safeCaption ? `<div class="p-4 bg-slate-900/90 backdrop-blur-xs text-xs text-slate-300 italic text-center">${safeCaption}</div>` : ''}
</div>\n`;
    } else if (layout === 'split-left') {
      snippet = `\n<div class="my-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center p-5 rounded-2xl border border-slate-200 bg-slate-50/50">
  <div class="rounded-xl overflow-hidden aspect-video bg-slate-200">
    <img src="${url}" alt="${safeAlt}" class="w-full h-full object-cover" />
  </div>
  <div class="space-y-2">
    <h4 class="font-bold text-sm text-slate-900">${safeAlt}</h4>
    <p class="text-xs text-slate-600 leading-relaxed font-light">${safeCaption || 'Engineered with high-tolerance industrial standards for enduring daily performance.'}</p>
  </div>
</div>\n`;
    } else if (layout === 'split-right') {
      snippet = `\n<div class="my-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center p-5 rounded-2xl border border-slate-200 bg-slate-50/50">
  <div class="space-y-2 order-2 md:order-1">
    <h4 class="font-bold text-sm text-slate-900">${safeAlt}</h4>
    <p class="text-xs text-slate-600 leading-relaxed font-light">${safeCaption || 'Refined aesthetics paired with robust, premium-grade materials.'}</p>
  </div>
  <div class="rounded-xl overflow-hidden aspect-video bg-slate-200 order-1 md:order-2">
    <img src="${url}" alt="${safeAlt}" class="w-full h-full object-cover" />
  </div>
</div>\n`;
    } else {
      snippet = `\n<div class="my-6 text-center">
  <img src="${url}" alt="${safeAlt}" class="max-w-md mx-auto rounded-xl shadow-xs border border-slate-200" />
  ${safeCaption ? `<p class="text-[11px] text-slate-400 mt-2 italic">${safeCaption}</p>` : ''}
</div>\n`;
    }

    insertIntoDescription(snippet, '', '');
    setShowImageInsertModal(false);
    setImageInsertUrl('');
    setImageInsertAlt('');
    setImageInsertCaption('');
  };

  const handleUploadImageFileForDescription = async (file: File) => {
    try {
      const uploadRes = await uploadImageToCloudinary(file, {
        folder: 'veloce_descriptions',
        tags: ['description', 'rich_text'],
      });
      if (uploadRes.success && uploadRes.url) {
        setImageInsertUrl(uploadRes.url);
        return;
      }
    } catch {
      // Fallback below
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const result = uploadEvent.target?.result as string;
      if (result) {
        setImageInsertUrl(result);
      }
    };
    reader.readAsDataURL(file);
  };

  // Key Features State
  const [features, setFeatures] = useState<string[]>(() => {
    if (!isEditing) return [];
    if (Array.isArray(initialProduct?.features) && initialProduct.features.length > 0) {
      return initialProduct.features;
    }
    if (typeof (initialProduct as any)?.features === 'string') {
      try {
        const parsed = JSON.parse((initialProduct as any).features);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return (initialProduct as any).features.split('\n').map((s: string) => s.trim()).filter(Boolean);
      }
    }
    return [];
  });
  const [newFeatureInput, setNewFeatureInput] = useState('');
  const [isBulkFeaturesMode, setIsBulkFeaturesMode] = useState(false);
  const [bulkFeaturesText, setBulkFeaturesText] = useState('');

  const handleAddFeature = (text?: string) => {
    const val = (text ?? newFeatureInput).trim();
    if (!val) return;
    if (!features.includes(val)) {
      setFeatures(prev => [...prev, val]);
    }
    if (!text) {
      setNewFeatureInput('');
    }
  };

  const handleRemoveFeature = (idx: number) => {
    setFeatures(prev => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateFeature = (idx: number, newVal: string) => {
    setFeatures(prev => {
      const updated = [...prev];
      updated[idx] = newVal;
      return updated;
    });
  };

  const handleMoveFeature = (idx: number, direction: 'up' | 'down') => {
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === features.length - 1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    setFeatures(prev => {
      const updated = [...prev];
      const item = updated[idx];
      updated[idx] = updated[targetIdx];
      updated[targetIdx] = item;
      return updated;
    });
  };

  const handleApplyBulkFeatures = () => {
    if (!bulkFeaturesText.trim()) return;
    const lines = bulkFeaturesText
      .split('\n')
      .map(line => line.replace(/^[\s*•\-–—\d.)]+/, '').trim())
      .filter(line => line.length > 0);
    if (lines.length > 0) {
      setFeatures(prev => {
        const next = [...prev];
        lines.forEach(l => {
          if (!next.includes(l)) next.push(l);
        });
        return next;
      });
      setBulkFeaturesText('');
      setIsBulkFeaturesMode(false);
    }
  };

  const [specs, setSpecs] = useState<{ label: string; value: string }[]>(() => {
    if (!isEditing) return [];
    if (Array.isArray(initialProduct?.specs) && initialProduct.specs.length > 0) {
      return initialProduct.specs;
    }
    if (Array.isArray(initialProduct?.specifications) && initialProduct.specifications.length > 0) {
      return initialProduct.specifications.map((s) => ({ label: s.key, value: s.value }));
    }
    return [];
  });

  const handleMoveSpecRow = (idx: number, direction: 'up' | 'down') => {
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === specs.length - 1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    const newSpecs = [...specs];
    const item = newSpecs[idx];
    newSpecs[idx] = newSpecs[targetIdx];
    newSpecs[targetIdx] = item;
    setSpecs(newSpecs);
  };

  const handleDuplicateSpecRow = (idx: number) => {
    const item = specs[idx];
    const newSpecs = [...specs];
    newSpecs.splice(idx + 1, 0, { ...item, label: `${item.label} (Copy)` });
    setSpecs(newSpecs);
  };

  const handleClearAllSpecs = () => {
    if (window.confirm('Are you sure you want to clear all specifications?')) {
      setSpecs([]);
    }
  };

  const handleApplySpecPreset = (presetKey: string) => {
    const PRESETS: Record<string, { label: string; value: string }[]> = {
      electronics: [
        { label: 'Brand & Model', value: 'Veloce Pro Series' },
        { label: 'Display / Dimensions', value: '6.7" Super OLED (1440x3200)' },
        { label: 'Processor / Chipset', value: 'Octa-Core High Performance 3.2GHz' },
        { label: 'Memory & Storage', value: '16GB LPDDR5X RAM + 512GB UFS 4.0' },
        { label: 'Battery & Charging', value: '5000mAh Battery + 65W Fast Charge' },
        { label: 'Connectivity', value: 'Wi-Fi 6E, Bluetooth 5.3, 5G LTE, NFC' },
        { label: 'Weight', value: '185 grams' },
        { label: 'Warranty', value: '12 Months Official Brand Warranty' }
      ],
      apparel: [
        { label: 'Material & Composition', value: '100% Organic Ring-Spun Cotton' },
        { label: 'Fit Type', value: 'Tailored Regular Comfort Fit' },
        { label: 'Fabric Weight', value: '240 GSM Heavyweight Jersey' },
        { label: 'Origin', value: 'Ethically Crafted in Kenya' },
        { label: 'Care Instructions', value: 'Machine wash cold inside-out, tumble dry low' },
        { label: 'Closure / Stitching', value: 'Double-needle reinforced seams' },
        { label: 'Available Sizes', value: 'XS, S, M, L, XL, XXL' }
      ],
      furniture: [
        { label: 'Dimensions (LxWxH)', value: '140cm x 75cm x 73-120cm (Adjustable)' },
        { label: 'Primary Material', value: 'Solid African Teak Wood & Steel Frame' },
        { label: 'Weight Capacity', value: '120 kg max load' },
        { label: 'Assembly', value: 'Tool-free quick assembly (~15 mins)' },
        { label: 'Surface Finish', value: 'Matte Scratch-Resistant Hardwax Oil' },
        { label: 'Warranty', value: '5-Year Structural Frame Warranty' }
      ],
      beauty: [
        { label: 'Net Volume', value: '100ml / 3.4 fl oz' },
        { label: 'Fragrance Profile', value: 'Warm Woody Amber & Citrus Bergamot' },
        { label: 'Formulation', value: 'Concentrated Eau de Parfum (20% Oil)' },
        { label: 'Skin Type', value: 'Suitable for all skin types, dermatologically tested' },
        { label: 'Origin', value: 'Nairobi Botanical Lab, Kenya' },
        { label: 'Shelf Life', value: '36 Months after opening' }
      ],
      food: [
        { label: 'Net Weight', value: '500g (1.1 lbs)' },
        { label: 'Roast / Flavor Notes', value: 'Medium-Dark Roast with Notes of Cocoa & Berry' },
        { label: 'Origin Region', value: 'Nyeri Highlands, Mount Kenya (1,800m ASL)' },
        { label: 'Certification', value: '100% Arabica, Fair Trade Certified' },
        { label: 'Storage', value: 'Keep sealed in cool, dry place away from light' },
        { label: 'Best Before', value: '12 Months from roast date' }
      ]
    };

    if (PRESETS[presetKey]) {
      setSpecs(PRESETS[presetKey]);
      setShowSpecPresetModal(false);
    }
  };

  const renderDescriptionPreview = (text: string) => {
    if (!text || !text.trim()) {
      return '<p class="text-slate-400 italic text-center py-8">No description copy entered yet. Use the editor toolbar or template blocks to compose long-form product details.</p>';
    }
    return formatRichDescription(text);
  };
  const [whatsInTheBox, setWhatsInTheBox] = useState(
    initialProduct?.whatsInTheBox || '1x Main Unit, 1x Charging/Connect Cable, 1x Quick Start Guide, 1x Warranty Card'
  );

  // Helper to detect if initial product is food/beverage or pepero
  const isInitialFood = (() => {
    if (!initialProduct) return false;
    const cat = String(initialProduct.category || '').toLowerCase();
    const name = String(initialProduct.name || '').toLowerCase();
    return cat.includes('food') || cat.includes('beverage') || cat.includes('drink') || cat.includes('snack') || cat.includes('grocery') || name.includes('pepero');
  })();

  // Category Specific States: Clothes & Wearables & Custom Made Fashion
  const [includeSizeGuide, setIncludeSizeGuide] = useState<boolean>(() => {
    if (isInitialFood) return false;
    const rawGuide = (initialProduct as any)?.hasSizeGuide ?? (initialProduct as any)?.has_size_guide;
    const explicitFalse =
      rawGuide === false ||
      rawGuide === 0 ||
      rawGuide === 'false' ||
      rawGuide === '0';
    if (explicitFalse) return false;
    if (rawGuide !== undefined) return Boolean(rawGuide);
    return false;
  });
  const [sizeGuidePreset, setSizeGuidePreset] = useState<string>(() => {
    if (initialProduct?.sizeGuideType) return initialProduct.sizeGuideType;
    if ((initialProduct as any)?.size_guide_type) return (initialProduct as any).size_guide_type;
    return 'custom_women';
  });
  const [isSizeGuidePreviewOpen, setIsSizeGuidePreviewOpen] = useState(false);
  const [sizeGuideTab, setSizeGuideTab] = useState<'edit' | 'preview'>('edit');
  const [sizeGuide, setSizeGuide] = useState<string>(() => {
    if (isInitialFood) return '';
    const raw = initialProduct?.sizeGuide ?? (initialProduct as any)?.size_guide;
    return typeof raw === 'string' ? raw : (raw ? String(raw) : '');
  });
  const [availableSizes, setAvailableSizes] = useState<string[]>(() => {
    if (isInitialFood) return [];
    const raw = initialProduct?.availableSizes ?? (initialProduct as any)?.available_sizes;
    if (Array.isArray(raw)) return raw.filter(Boolean);
    if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter(Boolean);
      } catch {}
      return raw.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  });
  const [material, setMaterial] = useState(initialProduct?.material || '');
  const [colorOptions, setColorOptions] = useState<string[]>(() => {
    if (isInitialFood) return [];
    const raw = initialProduct?.colorOptions ?? (initialProduct as any)?.color_options;
    if (Array.isArray(raw)) return raw.filter(Boolean);
    if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter(Boolean);
      } catch {}
      return raw.split(',').map((c) => c.trim()).filter(Boolean);
    }
    return [];
  });
  const [careInstructions, setCareInstructions] = useState(initialProduct?.careInstructions || '');
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [customColorInput, setCustomColorInput] = useState('');

  // Safe normalized state accessors
  const safeAvailableSizes: string[] = useMemo(() => {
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

  const safeColorOptions: string[] = useMemo(() => {
    if (Array.isArray(colorOptions)) return colorOptions.filter(Boolean);
    if (typeof colorOptions === 'string') {
      try {
        const parsed = JSON.parse(colorOptions);
        if (Array.isArray(parsed)) return parsed.filter(Boolean);
      } catch {}
      return (colorOptions as string).split(',').map((c) => c.trim()).filter(Boolean);
    }
    return [];
  }, [colorOptions]);

  const safeSizeGuide: string = typeof sizeGuide === 'string' ? sizeGuide : (sizeGuide ? String(sizeGuide) : '');

  // Category Specific States: Food & Beverages
  const [ingredients, setIngredients] = useState(initialProduct?.ingredients || '');
  const [manufacturer, setManufacturer] = useState(
    initialProduct?.manufacturer || initialProduct?.brand || 'Veloce Foods Kenya'
  );
  const [allergyInfo, setAllergyInfo] = useState<string[]>(() => {
    if (Array.isArray(initialProduct?.allergyInfo)) return initialProduct.allergyInfo;
    if (typeof initialProduct?.allergyInfo === 'string' && (initialProduct.allergyInfo as string).trim()) {
      return (initialProduct.allergyInfo as string).split(',').map((a) => a.trim()).filter(Boolean);
    }
    return [];
  });
  const [allergyTracesNotes, setAllergyTracesNotes] = useState(initialProduct?.allergyTracesNotes || '');
  const [nutritionalInfo, setNutritionalInfo] = useState(initialProduct?.nutritionalInfo || '');
  const [storageInstructions, setStorageInstructions] = useState(
    initialProduct?.storageInstructions || 'Store in a cool, dry place away from direct sunlight.'
  );

  // Category Specific States: Perfumes & Beauty
  const [beautyIngredients, setBeautyIngredients] = useState(
    initialProduct?.beautyIngredients || initialProduct?.ingredients || ''
  );
  const [howToUse, setHowToUse] = useState(initialProduct?.howToUse || '');
  const [beautyManufacturer, setBeautyManufacturer] = useState(
    initialProduct?.beautyManufacturer || initialProduct?.manufacturer || initialProduct?.brand || 'Veloce Beauty'
  );
  const [beautyCountryOfOrigin, setBeautyCountryOfOrigin] = useState(
    initialProduct?.beautyCountryOfOrigin || initialProduct?.countryOfOrigin || 'France'
  );
  const [beautyAllergyInfo, setBeautyAllergyInfo] = useState<string[]>(() => {
    if (Array.isArray(initialProduct?.beautyAllergyInfo)) return initialProduct.beautyAllergyInfo;
    if (typeof initialProduct?.beautyAllergyInfo === 'string' && (initialProduct.beautyAllergyInfo as string).trim()) {
      return (initialProduct.beautyAllergyInfo as string).split(',').map((a) => a.trim()).filter(Boolean);
    }
    return [];
  });
  const [volumeNetWeight, setVolumeNetWeight] = useState(initialProduct?.volumeNetWeight || '100ml');

  // Expiry Date Tracking States
  const [hasExpiryDate, setHasExpiryDate] = useState<boolean>(initialProduct?.hasExpiryDate ?? false);
  const [expiryDate, setExpiryDate] = useState(initialProduct?.expiryDate || '');
  const [batchLotNumber, setBatchLotNumber] = useState(initialProduct?.batchLotNumber || '');

  // Active Category Type helper (resolves by ID, name, or slug)
  const selectedCategoryObj = activeCategories.find(
    (c) => c.id === categoryId || c.name.toLowerCase() === categoryId?.toLowerCase() || (c as any).slug?.toLowerCase() === categoryId?.toLowerCase()
  );
  const resolvedCategoryName = selectedCategoryObj?.name || categoryId || initialProduct?.category || '';
  const activeCategoryType = getCategoryType(`${resolvedCategoryName} ${subcategoryId || ''}`);
  const availableSubcategories = useMemo(() => {
    return getSubcategoriesForCategory(resolvedCategoryName);
  }, [resolvedCategoryName]);

  // SEO
  const [metaTitle, setMetaTitle] = useState(initialProduct?.metaTitle || '');
  const [metaDescription, setMetaDescription] = useState(initialProduct?.metaDescription || '');
  const [ogImage, setOgImage] = useState(initialProduct?.ogImage || '');

  // Shipping
  const [weightKg, setWeightKg] = useState<number | ''>(
    initialProduct?.weightKg !== undefined ? initialProduct.weightKg : 0.8
  );
  const [dimensionsCm, setDimensionsCm] = useState<{ length: number; width: number; height: number }>(
    initialProduct?.dimensionsCm || { length: 30, width: 20, height: 12 }
  );
  const [shippingClass, setShippingClass] = useState<'standard' | 'fragile' | 'oversized'>(
    initialProduct?.shippingClass || 'standard'
  );
  const [deliveryZones, setDeliveryZones] = useState<string[]>(() => {
    if (Array.isArray(initialProduct?.deliveryZones)) return initialProduct.deliveryZones;
    if (typeof initialProduct?.deliveryZones === 'string' && (initialProduct.deliveryZones as string).trim()) {
      return (initialProduct.deliveryZones as string).split(',').map((d) => d.trim()).filter(Boolean);
    }
    return ['Nairobi CBD & Environs', 'Mombasa & Coastal Region', 'Countrywide Express'];
  });

  // --- UI & VALIDATION STATES ---
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [apiLogMessage, setApiLogMessage] = useState<{
    type: 'success' | 'error';
    text: string;
    errors?: { section: SectionTabId; field: string; message: string }[];
  } | null>(null);

  // Auto-generate slug when title changes unless custom edited
  useEffect(() => {
    if (!isSlugCustom && title.trim()) {
      setSlug(generateSlug(title));
    }
  }, [title, isSlugCustom]);

  // Sync categoryId when categories list or initialProduct changes
  useEffect(() => {
    if (activeCategories.length > 0) {
      const matchExists = activeCategories.some(
        (c) => c.id === categoryId || c.name.toLowerCase() === categoryId?.toLowerCase() || (c as any).slug?.toLowerCase() === categoryId?.toLowerCase()
      );
      if (!categoryId || !matchExists) {
        const match = activeCategories.find((c) => c.name.toLowerCase() === initialProduct?.category?.toLowerCase());
        if (match) {
          setCategoryId(match.id);
        } else if (!categoryId && activeCategories[0]) {
          setCategoryId(activeCategories[0].id);
        }
      } else if (categoryId && !activeCategories.some((c) => c.id === categoryId)) {
        // If categoryId was passed as a name or slug, map to the registered ID
        const matchedObj = activeCategories.find(
          (c) => c.name.toLowerCase() === categoryId.toLowerCase() || (c as any).slug?.toLowerCase() === categoryId.toLowerCase()
        );
        if (matchedObj) {
          setCategoryId(matchedObj.id);
        }
      }
    }
  }, [activeCategories, initialProduct?.category, categoryId]);

  // Auto-adapt size guide preset and enable toggle when fashion/clothing/men/women category is selected
  useEffect(() => {
    const isFashionOrClothing = activeCategoryType === 'clothing';
    if (!initialProduct?.id && isFashionOrClothing && !includeSizeGuide && !safeSizeGuide.trim()) {
      const lowerName = (resolvedCategoryName || '').toLowerCase();
      let targetPresetId = 'custom_women';
      if (lowerName.includes('men') && !lowerName.includes('women')) {
        targetPresetId = 'mens_tailoring';
      } else if (lowerName.includes('shoe') || lowerName.includes('footwear') || lowerName.includes('boot') || lowerName.includes('sneaker')) {
        targetPresetId = 'shoes';
      } else if (lowerName.includes('pant') || lowerName.includes('trouser') || lowerName.includes('skirt') || lowerName.includes('jean') || lowerName.includes('bottom')) {
        targetPresetId = 'bottoms';
      } else if (lowerName.includes('rtw') || lowerName.includes('ready')) {
        targetPresetId = 'women_rtw';
      }

      const preset = SIZE_GUIDE_PRESETS.find((p) => p.id === targetPresetId) || SIZE_GUIDE_PRESETS[0];
      setSizeGuidePreset(preset.id);
      setSizeGuide(preset.markdown);
      setIncludeSizeGuide(true);
      if (safeAvailableSizes.length === 0 || (safeAvailableSizes.length === 4 && safeAvailableSizes.includes('S') && safeAvailableSizes.includes('M'))) {
        setAvailableSizes(preset.suggestedSizes);
      }
    } else if (!isFashionOrClothing && !initialProduct && !includeSizeGuide) {
      setSizeGuide('');
      setAvailableSizes([]);
      setColorOptions([]);
    }
  }, [categoryId, activeCategoryType, resolvedCategoryName]);

  // Guard against browser focus-scrolling on locked admin-mode viewport ancestors when toggling size guide
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const resetAncestorScroll = () => {
      try {
        if (document.documentElement.scrollTop !== 0) document.documentElement.scrollTop = 0;
        if (document.body.scrollTop !== 0) document.body.scrollTop = 0;
        const rootEl = document.getElementById('root');
        if (rootEl && rootEl.scrollTop !== 0) rootEl.scrollTop = 0;
        const vpEl = document.getElementById('product-form-viewport');
        if (vpEl && vpEl.scrollTop !== 0) vpEl.scrollTop = 0;
        const parentVp = vpEl?.parentElement;
        if (parentVp && parentVp.scrollTop !== 0) parentVp.scrollTop = 0;
        if (parentVp?.parentElement && parentVp.parentElement.scrollTop !== 0) {
          parentVp.parentElement.scrollTop = 0;
        }
      } catch {}
    };
    resetAncestorScroll();
    const raf = window.requestAnimationFrame(resetAncestorScroll);
    return () => window.cancelAnimationFrame(raf);
  }, [includeSizeGuide, sizeGuideTab, sizeGuidePreset]);

  // Sync all product fields and media assets if initialProduct is updated or switched
  useEffect(() => {
    if (initialProduct) {
      const currentDraftKey = `veloce_edit_product_draft_${initialProduct.id}`;
      let draftImages: string[] | null = null;
      try {
        const saved = localStorage.getItem(currentDraftKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed?.images) && parsed.images.length > 0) {
            draftImages = parsed.images;
          }
        }
      } catch {}

      if (draftImages && draftImages.length > 0) {
        setImages(draftImages);
      } else {
        const rawGallery = initialProduct.images || (initialProduct as any).gallery_images;
        if (Array.isArray(rawGallery) && rawGallery.length > 0) {
          setImages(dedupeUrls([initialProduct.imageUrl, ...rawGallery]));
        } else if (initialProduct.imageUrl) {
          setImages([initialProduct.imageUrl]);
        }
      }
      if (initialProduct.imageAltTexts) {
        setImageAltTexts(initialProduct.imageAltTexts);
      }
      if (initialProduct.videoUrl) {
        setVideoUrl(initialProduct.videoUrl);
      }
      if (initialProduct.images360) {
        setImages360(initialProduct.images360);
      }

      // Sync Cost Price & Pricing
      const extractedCost =
        initialProduct.costPrice !== undefined && initialProduct.costPrice !== null && (initialProduct.costPrice as any) !== ''
          ? initialProduct.costPrice
          : (initialProduct as any).cost_price !== undefined && (initialProduct as any).cost_price !== null && (initialProduct as any).cost_price !== ''
          ? (initialProduct as any).cost_price
          : initialProduct.agreedCostPrice !== undefined && initialProduct.agreedCostPrice !== null && (initialProduct.agreedCostPrice as any) !== ''
          ? initialProduct.agreedCostPrice
          : (initialProduct as any).agreed_cost_price !== undefined && (initialProduct as any).agreed_cost_price !== null && (initialProduct as any).agreed_cost_price !== ''
          ? (initialProduct as any).agreed_cost_price
          : '';

      if (extractedCost !== '' && !isNaN(Number(extractedCost))) {
        setCostPrice(Number(extractedCost));
      }

      const extractedAgreedCost =
        initialProduct.agreedCostPrice !== undefined && initialProduct.agreedCostPrice !== null && (initialProduct.agreedCostPrice as any) !== ''
          ? Number(initialProduct.agreedCostPrice)
          : (extractedCost !== '' && !isNaN(Number(extractedCost)) ? Number(extractedCost) : '');
      if (extractedAgreedCost !== '') {
        setAgreedCostPrice(extractedAgreedCost);
      }

      if (initialProduct.name) setTitle(initialProduct.name);
      if (initialProduct.slug) {
        setSlug(initialProduct.slug);
        setIsSlugCustom(true);
      }
      if (initialProduct.brand) setBrand(initialProduct.brand);
      if (initialProduct.countryOfOrigin || (initialProduct as any).country_of_origin) {
        setCountryOfOrigin(initialProduct.countryOfOrigin || (initialProduct as any).country_of_origin);
      }
      if (initialProduct.shortDescription) setShortDescription(initialProduct.shortDescription);
      if (initialProduct.description) setDescription(initialProduct.detailedDescription || initialProduct.description);
      const origPrice =
        initialProduct.previousPrice && Number(initialProduct.previousPrice) > (initialProduct.price || 0)
          ? Number(initialProduct.previousPrice)
          : initialProduct.originalPrice && Number(initialProduct.originalPrice) > (initialProduct.price || 0)
          ? Number(initialProduct.originalPrice)
          : (initialProduct as any)?.original_price && Number((initialProduct as any).original_price) > (initialProduct.price || 0)
          ? Number((initialProduct as any).original_price)
          : initialProduct.basePrice || initialProduct.price || 0;
      if (origPrice > 0) {
        setBasePrice(origPrice);
      }
      if (initialProduct.salePrice !== undefined && initialProduct.salePrice !== null && (initialProduct.salePrice as any) !== '') {
        const sp = Number(initialProduct.salePrice);
        if (sp > 0 && sp < origPrice) {
          setSalePrice(sp);
        } else {
          setSalePrice('');
        }
      } else if (
        origPrice > (initialProduct.price || 0) &&
        (initialProduct.price || 0) > 0
      ) {
        setSalePrice(Number(initialProduct.price));
      } else {
        setSalePrice('');
      }
      if (initialProduct.sku) {
        setSku(initialProduct.sku);
        setIsSkuCustom(true);
      }
      if (isEditing) {
        const isProductVar = checkHasVariants(initialProduct);
        setHasVariants(isProductVar);
        if (isProductVar) {
          const loadedOptions = extractOptionsFromProduct(initialProduct);
          setOptions(loadedOptions);
          if (initialProduct.colorImages || (initialProduct as any).color_images) {
            setColorImages(initialProduct.colorImages || (initialProduct as any).color_images || {});
          }
          const loadedVariants = extractVariantsFromProduct(initialProduct);
          setVariants(loadedVariants);
        } else {
          setOptions([]);
          setColorImages({});
          setVariants([]);
        }
      } else {
        setHasVariants(false);
        setOptions([]);
        setColorImages({});
        setVariants([]);
      }
      if (initialProduct.supplierId) setSupplierId(initialProduct.supplierId);
      if (initialProduct.supplierName) setSupplierName(initialProduct.supplierName);
      if (initialProduct.supplierSku) setSupplierSku(initialProduct.supplierSku);

      if (Array.isArray(initialProduct.features)) {
        setFeatures(initialProduct.features);
      } else if (typeof (initialProduct as any)?.features === 'string') {
        try {
          setFeatures(JSON.parse((initialProduct as any).features));
        } catch {
          setFeatures((initialProduct as any).features.split('\n').map((s: string) => s.trim()).filter(Boolean));
        }
      } else {
        setFeatures([]);
      }

      if (Array.isArray(initialProduct.specs) && initialProduct.specs.length > 0) {
        setSpecs(initialProduct.specs);
      } else if (Array.isArray(initialProduct.specifications) && initialProduct.specifications.length > 0) {
        setSpecs(initialProduct.specifications.map((s) => ({ label: s.key, value: s.value })));
      } else {
        setSpecs([]);
      }

      // Sync Sizing, Size Guide, Materials, and Care Instructions
      const rawHasGuide = (initialProduct as any)?.hasSizeGuide ?? (initialProduct as any)?.has_size_guide;
      const explicitFalse =
        rawHasGuide === false ||
        rawHasGuide === 0 ||
        rawHasGuide === 'false' ||
        rawHasGuide === '0';

      const hasGuide = !explicitFalse && Boolean(rawHasGuide);
      setIncludeSizeGuide(hasGuide);
      if (initialProduct.sizeGuideType || (initialProduct as any).size_guide_type) {
        setSizeGuidePreset(initialProduct.sizeGuideType || (initialProduct as any).size_guide_type);
      }
      const rawGuideText = initialProduct.sizeGuide ?? (initialProduct as any).size_guide;
      if (rawGuideText !== undefined && rawGuideText !== null) {
        setSizeGuide(typeof rawGuideText === 'string' ? rawGuideText : String(rawGuideText));
      }
      const rawSizes = initialProduct.availableSizes ?? (initialProduct as any).available_sizes;
      if (Array.isArray(rawSizes)) {
        setAvailableSizes(rawSizes.filter(Boolean));
      } else if (typeof rawSizes === 'string' && rawSizes.trim()) {
        try {
          const parsed = JSON.parse(rawSizes);
          if (Array.isArray(parsed)) setAvailableSizes(parsed.filter(Boolean));
          else setAvailableSizes(rawSizes.split(',').map((s: string) => s.trim()).filter(Boolean));
        } catch {
          setAvailableSizes(rawSizes.split(',').map((s: string) => s.trim()).filter(Boolean));
        }
      } else {
        setAvailableSizes([]);
      }
      const rawColors = initialProduct.colorOptions ?? (initialProduct as any).color_options;
      if (Array.isArray(rawColors)) {
        setColorOptions(rawColors.filter(Boolean));
      } else if (typeof rawColors === 'string' && rawColors.trim()) {
        try {
          const parsed = JSON.parse(rawColors);
          if (Array.isArray(parsed)) setColorOptions(parsed.filter(Boolean));
          else setColorOptions(rawColors.split(',').map((c: string) => c.trim()).filter(Boolean));
        } catch {
          setColorOptions(rawColors.split(',').map((c: string) => c.trim()).filter(Boolean));
        }
      } else {
        setColorOptions([]);
      }
      if (initialProduct.material) setMaterial(initialProduct.material);
      if (initialProduct.careInstructions || (initialProduct as any).care_instructions) {
        setCareInstructions(initialProduct.careInstructions || (initialProduct as any).care_instructions || '');
      }
      const rawFeatured = (initialProduct as any)?.isFeatured ?? (initialProduct as any)?.is_featured;
      setIsFeatured(rawFeatured === true || rawFeatured === 1 || rawFeatured === '1' || rawFeatured === 'true');
    } else {
      setIsFeatured(false);
      setHasVariants(false);
      setOptions([]);
      setColorImages({});
      setVariants([]);
      setFeatures([]);
      setSpecs([]);
      setIncludeSizeGuide(false);
      setSizeGuide('');
      setAvailableSizes([]);
      setColorOptions([]);
      setMaterial('');
      setCareInstructions('');
    }
  }, [initialProduct, isEditing]);

  // Auto-generate unique SKU when category or title changes unless user custom overridden
  useEffect(() => {
    if (!isSkuCustom) {
      const selectedCatObj = activeCategories.find((c) => c.id === categoryId);
      const catName = selectedCatObj?.name || '';
      if (title.trim() || catName) {
        const autoGeneratedSku = generateSku(catName, title, allProducts);
        setSku(autoGeneratedSku);
      }
    }
  }, [title, categoryId, isSkuCustom, activeCategories, allProducts]);

  const handleForceRegenerateSku = () => {
    const selectedCatObj = activeCategories.find((c) => c.id === categoryId);
    const catName = selectedCatObj?.name || '';
    const freshSku = generateSku(catName, title || 'Product', allProducts);
    setSku(freshSku);
    setIsSkuCustom(false);
  };

  // Debounced Autosave simulation & local draft caching
  useEffect(() => {
    const timer = setTimeout(() => {
      const hasContent = Boolean(
        title.trim() ||
        (images && images.length > 0) ||
        description.trim() ||
        shortDescription.trim() ||
        (basePrice && Number(basePrice) > 0) ||
        sku.trim()
      );
      if (hasContent) {
        setAutosaveStatus('saving');
        try {
          localStorage.setItem(
            draftKey,
            JSON.stringify({
              title,
              slug,
              brand,
              countryOfOrigin,
              shortDescription,
              description,
              basePrice,
              salePrice,
              costPrice,
              categoryId,
              stockQty,
              sku,
              tags,
              images,
              prodType,
              isFeatured,
            })
          );
        } catch {
          // ignore
        }
        setTimeout(() => {
          setAutosaveStatus('saved');
          setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }, 300);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [draftKey, title, slug, brand, countryOfOrigin, shortDescription, description, basePrice, salePrice, costPrice, categoryId, stockQty, sku, tags, images, prodType]);

  // Real-time Slug & SKU Async Uniqueness Validation
  const isSlugDuplicate = useMemo(() => {
    if (!slug.trim()) return false;
    return allProducts.some(
      (p) => p.id !== initialProduct?.id && (p.slug === slug || generateSlug(p.name) === slug)
    );
  }, [slug, allProducts, initialProduct?.id]);

  const isSkuDuplicate = useMemo(() => {
    if (!sku.trim()) return false;
    return allProducts.some(
      (p) => p.id !== initialProduct?.id && p.sku?.trim().toUpperCase() === sku.trim().toUpperCase()
    );
  }, [sku, allProducts, initialProduct?.id]);

  // --- SECTION VALIDITY CALCULATIONS ---
  const basicInfoValidation = useMemo(() => {
    const errors: string[] = [];
    if (!title.trim()) errors.push('Product name is required');
    if (!slug.trim()) errors.push('Slug is required');
    if (isSlugDuplicate) errors.push('Slug already exists in catalog');
    if (status === 'scheduled' && !publishAt) errors.push('Publish date required for scheduled status');
    return { isValid: errors.length === 0, errors };
  }, [title, slug, isSlugDuplicate, status, publishAt]);

  const mediaValidation = useMemo(() => {
    const errors: string[] = [];
    if (images.length === 0 && !initialProduct?.imageUrl) errors.push('At least 1 product image is required');
    if (images.length > 15) errors.push('Maximum 15 images allowed');
    return { isValid: errors.length === 0, errors };
  }, [images, initialProduct?.imageUrl]);

  const pricingValidation = useMemo(() => {
    const errors: string[] = [];
    const costNum = costPrice !== '' ? Number(costPrice) : 0;
    const baseNum = Number(basePrice || 0);

    if (costPrice === '' || costPrice === undefined || costPrice === null || costNum <= 0) {
      errors.push('Cost Price is required and must be greater than 0 ' + currency);
    }
    if (!basePrice || baseNum <= 0) {
      errors.push('Base Selling Price must be greater than 0 ' + currency);
    } else if (costNum > 0 && baseNum < costNum) {
      errors.push(`Base Selling Price (${currency} ${baseNum.toLocaleString()}) cannot be lower than Cost Price (${currency} ${costNum.toLocaleString()})`);
    }
    if (salePrice !== '' && Number(salePrice) >= baseNum) {
      errors.push('Sale price must be strictly lower than base price');
    }
    if (salePrice !== '' && costNum > 0 && Number(salePrice) < costNum) {
      errors.push(`Sale promotional price (${currency} ${Number(salePrice).toLocaleString()}) cannot be lower than Cost Price (${currency} ${costNum.toLocaleString()})`);
    }
    if (saleStartAt && saleEndAt && new Date(saleEndAt) <= new Date(saleStartAt)) {
      errors.push('Sale end date must be after sale start date');
    }
    return { isValid: errors.length === 0, errors };
  }, [costPrice, basePrice, salePrice, saleStartAt, saleEndAt, currency]);

  const variantsValidation = useMemo(() => {
    const errors: string[] = [];
    if (!sku.trim()) errors.push('SKU is required');
    if (isSkuDuplicate) errors.push('SKU code already exists in catalog');
    if (hasVariants && variants.length === 0) {
      errors.push('Variants enabled but no matrix items generated');
    }
    return { isValid: errors.length === 0, errors };
  }, [sku, isSkuDuplicate, hasVariants, variants]);

  const organizationValidation = useMemo(() => {
    const errors: string[] = [];
    if (!categoryId) errors.push('Category is required');
    return { isValid: errors.length === 0, errors };
  }, [categoryId]);

  const descriptionValidation = useMemo(() => {
    return { isValid: true, errors: [] };
  }, []);

  const seoValidation = useMemo(() => {
    return { isValid: true, errors: [] };
  }, []);

  const shippingValidation = useMemo(() => {
    return { isValid: true, errors: [] };
  }, []);

  const categorySpecsValidation = useMemo(() => {
    const errors: string[] = [];

    // Expiry Date Tracking validation only if explicitly enabled
    if (hasExpiryDate && !expiryDate) {
      errors.push('Expiry Date is required when Expiry Tracking is enabled.');
    }

    return { isValid: errors.length === 0, errors };
  }, [hasExpiryDate, expiryDate]);

  const sectionStatusMap = useMemo(() => {
    return {
      basic_info: basicInfoValidation,
      media: mediaValidation,
      pricing: pricingValidation,
      variants: variantsValidation,
      organization: organizationValidation,
      category_specs: categorySpecsValidation,
      description: descriptionValidation,
      seo: seoValidation,
      shipping: shippingValidation,
      publish: { isValid: true, errors: [] }
    };
  }, [
    basicInfoValidation,
    mediaValidation,
    pricingValidation,
    variantsValidation,
    organizationValidation,
    categorySpecsValidation,
    descriptionValidation,
    seoValidation,
    shippingValidation
  ]);

  // Overall publish readiness check
  const allPublishBlockingErrors = useMemo(() => {
    const list: { section: SectionTabId; field: string; message: string }[] = [];
    if (!basicInfoValidation.isValid) {
      basicInfoValidation.errors.forEach((e) => list.push({ section: 'basic_info', field: 'Basic Info', message: e }));
    }
    if (!mediaValidation.isValid) {
      mediaValidation.errors.forEach((e) => list.push({ section: 'media', field: 'Media Assets', message: e }));
    }
    if (!pricingValidation.isValid) {
      pricingValidation.errors.forEach((e) => list.push({ section: 'pricing', field: 'Pricing', message: e }));
    }
    if (!variantsValidation.isValid) {
      variantsValidation.errors.forEach((e) => list.push({ section: 'variants', field: 'Inventory / SKU', message: e }));
    }
    if (!organizationValidation.isValid) {
      organizationValidation.errors.forEach((e) => list.push({ section: 'organization', field: 'Category', message: e }));
    }
    if (!categorySpecsValidation.isValid) {
      categorySpecsValidation.errors.forEach((e) => list.push({ section: 'category_specs', field: 'Category Specs & Expiry', message: e }));
    }
    if (!descriptionValidation.isValid) {
      descriptionValidation.errors.forEach((e) => list.push({ section: 'description', field: 'Description', message: e }));
    }
    if (!seoValidation.isValid) {
      seoValidation.errors.forEach((e) => list.push({ section: 'seo', field: 'SEO Meta', message: e }));
    }
    if (!shippingValidation.isValid) {
      shippingValidation.errors.forEach((e) => list.push({ section: 'shipping', field: 'Shipping Weight', message: e }));
    }
    return list;
  }, [
    basicInfoValidation,
    mediaValidation,
    pricingValidation,
    variantsValidation,
    organizationValidation,
    categorySpecsValidation,
    descriptionValidation,
    seoValidation,
    shippingValidation
  ]);

  const canPublishDirectly = role === 'super_admin' || role === 'store_manager';

  // --- ACTIONS ---
  // Inspect image dimensions and check storefront guidelines with safety timeout
  const inspectAndGetMeta = (url: string): Promise<ImageMetadata> => {
    return new Promise((resolve) => {
      let resolved = false;
      const timeoutId = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          resolve({
            url,
            width: 800,
            height: 800,
            aspectRatio: 1,
            warnings: [],
          });
        }
      }, 6000);

      const img = new Image();
      img.onload = () => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timeoutId);
        const width = img.naturalWidth || 800;
        const height = img.naturalHeight || 800;
        const aspectRatio = Number((width / height).toFixed(2));
        const warnings: string[] = [];

        if (width < 600 || height < 600) {
          warnings.push(`Low resolution (${width}x${height}px). Recommended minimum is 600x600px.`);
        }
        if (aspectRatio < 0.6 || aspectRatio > 1.8) {
          warnings.push(`Non-standard aspect ratio (${aspectRatio}:1). Recommended 1:1 square or 4:3.`);
        }

        let isTransparent = false;
        if (
          url.startsWith('data:image/png') ||
          url.startsWith('data:image/webp') ||
          url.startsWith('data:image/svg') ||
          /\.(png|webp|svg)$/i.test(url)
        ) {
          try {
            const probeCanvas = document.createElement('canvas');
            const sampleW = Math.min(width, 100);
            const sampleH = Math.min(height, 100);
            probeCanvas.width = sampleW;
            probeCanvas.height = sampleH;
            const probeCtx = probeCanvas.getContext('2d');
            if (probeCtx) {
              probeCtx.drawImage(img, 0, 0, sampleW, sampleH);
              const pData = probeCtx.getImageData(0, 0, sampleW, sampleH).data;
              for (let i = 3; i < pData.length; i += 16) {
                if (pData[i] < 250) {
                  isTransparent = true;
                  break;
                }
              }
            }
          } catch (_) {
            isTransparent = url.startsWith('data:image/png') || /\.png$/i.test(url);
          }
        }

        resolve({
          url,
          width,
          height,
          aspectRatio,
          warnings,
          isTransparent,
        });
      };
      img.onerror = () => {
        if (resolved) return;
        resolved = true;
        clearTimeout(timeoutId);
        resolve({
          url,
          width: 800,
          height: 600,
          aspectRatio: 1.33,
          warnings: ['Unable to inspect remote image header.'],
          isTransparent: false,
        });
      };
      img.src = url;
    });
  };

  // Client-Side Image Compression & Self-Hosted WebP Upload
  const processImageFile = async (file: File): Promise<{ dataUrl: string; meta: ImageMetadata }> => {
    const originalSizeKb = Math.round(file.size / 1024);
    const isPngOrWebp = file.type === 'image/png' || file.type === 'image/webp' || /\.(png|webp)$/i.test(file.name || '');

    const uploadRes = await uploadImageToCloudinary(file, {
      folder: 'veloce_products',
      tags: ['product', 'gallery', title || 'item'],
    });

    if (!uploadRes.success || !uploadRes.url || uploadRes.url.startsWith('data:')) {
      throw new Error(
        uploadRes.error ||
        `Server failed to store "${file.name}" on disk. Verify /api/upload and folder permissions.`
      );
    }

    const meta = await inspectAndGetMeta(uploadRes.url);
    return {
      dataUrl: uploadRes.url,
      meta: {
        ...meta,
        originalSizeKb,
        compressedSizeKb: uploadRes.bytes ? Math.round(uploadRes.bytes / 1024) : originalSizeKb,
        isCompressed: true,
        isTransparent: meta.isTransparent ?? isPngOrWebp,
      },
    };
  };

  // Add URL Image Handler (Auto-optimizes Cloudinary URLs)
  const handleAddImageFromUrl = async () => {
    if (!newImageUrlInput.trim()) return;
    const rawUrl = newImageUrlInput.trim();
    const url = getOptimizedCloudinaryUrl(rawUrl);

    if (images.length >= 10) {
      setMediaNotice({ type: 'warning', text: 'Maximum 10 product images allowed.' });
      return;
    }

    const updated = dedupeUrls([...images, url]);
    setImages(updated);
    try {
      const currentSaved = localStorage.getItem(draftKey);
      const parsed = currentSaved ? JSON.parse(currentSaved) : {};
      localStorage.setItem(draftKey, JSON.stringify({
        ...parsed,
        images: updated,
        title: title || parsed.title || initialProduct?.name || '',
      }));
    } catch {}
    const newIdx = updated.length - 1;
    setImageAltTexts({ ...imageAltTexts, [newIdx]: title || `Product angle ${newIdx + 1}` });
    setNewImageUrlInput('');

    const meta = await inspectAndGetMeta(url);
    setImagesMeta((prev) => ({ ...prev, [url]: meta }));

    if (meta.warnings.length > 0) {
      setMediaNotice({
        type: 'warning',
        text: `Image added with quality warning: ${meta.warnings.join(' ')}`,
      });
    } else {
      setMediaNotice({ type: 'success', text: 'Product image URL added successfully.' });
    }
  };

  // Batch Dropzone Upload Handler
  const handleBatchImageUpload = async (files: FileList | File[]) => {
    const isImageCandidate = (f: File) => {
      if (f.type && f.type.startsWith('image/')) return true;
      const ext = f.name?.split('.').pop()?.toLowerCase() || '';
      return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'heic', 'heif', 'avif'].includes(ext);
    };
    const fileList = Array.from(files).filter(isImageCandidate);
    if (fileList.length === 0) return;

    if (images.length + fileList.length > 10) {
      setMediaNotice({
        type: 'warning',
        text: `Maximum 10 images allowed. You currently have ${images.length}.`,
      });
      return;
    }

    setIsProcessingImages(true);
    setMediaNotice({ type: 'info', text: `Compressing and validating ${fileList.length} image(s)...` });

    try {
      const settled = await Promise.allSettled(fileList.map((f) => processImageFile(f)));
      const results = settled
        .filter((s): s is PromiseFulfilledResult<{ dataUrl: string; meta: ImageMetadata }> => s.status === 'fulfilled')
        .map((s) => s.value);
      const failures = settled
        .filter((s): s is PromiseRejectedResult => s.status === 'rejected')
        .map((s) => s.reason?.message || 'Upload failed');

      const newUrls = results.map((r) => r.dataUrl).filter(Boolean);

      if (newUrls.length === 0) {
        setMediaNotice({
          type: 'warning',
          text: failures[0] || 'Could not upload images to server. Check upload permissions.',
        });
        return;
      }

      const updatedImages = dedupeUrls([...images, ...newUrls]);
      setImages(updatedImages);
      try {
        const currentSaved = localStorage.getItem(draftKey);
        const parsed = currentSaved ? JSON.parse(currentSaved) : {};
        localStorage.setItem(draftKey, JSON.stringify({
          ...parsed,
          images: updatedImages,
          title: title || parsed.title || initialProduct?.name || '',
        }));
      } catch {}

      const newAltTexts = { ...imageAltTexts };
      const newMetaMap = { ...imagesMeta };

      results.forEach((r, index) => {
        if (!r.dataUrl) return;
        const targetIndex = images.length + index;
        newAltTexts[targetIndex] = title ? `${title} - View ${targetIndex + 1}` : `Product view ${targetIndex + 1}`;
        newMetaMap[r.dataUrl] = r.meta;
      });

      setImageAltTexts(newAltTexts);
      setImagesMeta(newMetaMap);

      const totalWarnings = results.reduce((acc, r) => acc + r.meta.warnings.length, 0);
      if (failures.length > 0) {
        setMediaNotice({
          type: 'warning',
          text: `Uploaded ${results.length} image(s), ${failures.length} failed (${failures[0]}).`,
        });
      } else if (totalWarnings > 0) {
        setMediaNotice({
          type: 'warning',
          text: `Uploaded ${results.length} image(s). ${totalWarnings} quality warning(s) detected (resolution or aspect ratio).`,
        });
      } else {
        setMediaNotice({
          type: 'success',
          text: `Uploaded and saved ${results.length} WebP image(s) to server!`,
        });
      }
    } catch (err: any) {
      setMediaNotice({ type: 'warning', text: err.message || 'Error processing images.' });
    } finally {
      setIsProcessingImages(false);
    }
  };

  const handleSelectFromMediaLibrary = (selectedUrls: string[]) => {
    if (!selectedUrls || selectedUrls.length === 0) return;
    setImages((prev) => {
      const combined = [...prev];
      selectedUrls.forEach((url) => {
        if (!combined.includes(url) && combined.length < 10) {
          combined.push(url);
        }
      });
      // Synchronously write to localStorage draft immediately so page reload retains selections
      try {
        const currentSaved = localStorage.getItem(draftKey);
        const parsed = currentSaved ? JSON.parse(currentSaved) : {};
        localStorage.setItem(draftKey, JSON.stringify({
          ...parsed,
          images: combined,
          title: title || parsed.title || initialProduct?.name || '',
          brand: brand || parsed.brand || initialProduct?.brand || 'Veloce Kenya',
          slug: slug || parsed.slug || initialProduct?.slug || '',
        }));
      } catch (err) {
        console.warn('Failed to cache media selection in local draft:', err);
      }
      return combined;
    });
    setMediaNotice({
      type: 'success',
      text: `Added ${selectedUrls.length} image(s) from Media Library.`,
    });
  };

  const handleRemoveImage = (index: number) => {
    const updated = images.filter((_, i) => i !== index);
    setImages(updated);
    if (primaryImageIndex >= updated.length) {
      setPrimaryImageIndex(Math.max(0, updated.length - 1));
    }
    try {
      const currentSaved = localStorage.getItem(draftKey);
      const parsed = currentSaved ? JSON.parse(currentSaved) : {};
      localStorage.setItem(draftKey, JSON.stringify({
        ...parsed,
        images: updated,
      }));
    } catch {}
  };

  // Reorder Images (Move Left/Right or Drag & Drop)
  const handleMoveImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= images.length || fromIdx === toIdx) return;
    const updated = [...images];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);

    setImages(updated);

    if (primaryImageIndex === fromIdx) {
      setPrimaryImageIndex(toIdx);
    } else if (primaryImageIndex > fromIdx && primaryImageIndex <= toIdx) {
      setPrimaryImageIndex(primaryImageIndex - 1);
    } else if (primaryImageIndex < fromIdx && primaryImageIndex >= toIdx) {
      setPrimaryImageIndex(primaryImageIndex + 1);
    }

    const newAltTexts: Record<number, string> = {};
    updated.forEach((url, idx) => {
      const oldIdx = images.indexOf(url);
      if (oldIdx !== -1 && imageAltTexts[oldIdx]) {
        newAltTexts[idx] = imageAltTexts[oldIdx];
      } else {
        newAltTexts[idx] = imageAltTexts[idx] || title || 'Product view';
      }
    });
    setImageAltTexts(newAltTexts);

    try {
      const currentSaved = localStorage.getItem(draftKey);
      const parsed = currentSaved ? JSON.parse(currentSaved) : {};
      localStorage.setItem(draftKey, JSON.stringify({
        ...parsed,
        images: updated,
      }));
    } catch {}
  };

  // 360 Spin Sequence Batch Upload
  const handleBatch360Upload = async (files: FileList | File[]) => {
    const fileList = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileList.length === 0) return;

    setIsProcessingImages(true);
    try {
      const results = await Promise.all(fileList.map((f) => processImageFile(f)));
      const newUrls = results.map((r) => r.dataUrl);
      setImages360((prev) => [...prev, ...newUrls]);
      setMediaNotice({
        type: 'success',
        text: `Loaded ${fileList.length} 360° spin frame(s). Total frames: ${images360.length + fileList.length}.`,
      });
    } catch (err: any) {
      setMediaNotice({ type: 'warning', text: 'Error processing 360° spin images.' });
    } finally {
      setIsProcessingImages(false);
    }
  };

  // Video Upload Handler
  const handleVideoFileUpload = (file: File) => {
    if (!file.type.startsWith('video/')) {
      setMediaNotice({ type: 'warning', text: 'Selected file is not a supported video file.' });
      return;
    }
    const blobUrl = URL.createObjectURL(file);
    setVideoUrl(blobUrl);
    setMediaNotice({
      type: 'success',
      text: `Product video attached: ${file.name} (${Math.round(file.size / (1024 * 1024))} MB).`,
    });
  };

  const handleAddTag = () => {
    if (!newTagInput.trim()) return;
    const normalized = newTagInput.trim().toLowerCase().replace(/\s+/g, '-');
    const currentTags = Array.isArray(tags) ? tags : [];
    if (!currentTags.includes(normalized) && currentTags.length < 15) {
      setTags([...currentTags, normalized]);
      setNewTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const currentTags = Array.isArray(tags) ? tags : [];
    setTags(currentTags.filter((t) => t !== tagToRemove));
  };

  const handleAddSpecRow = () => {
    setSpecs([...specs, { label: 'Feature', value: 'Value' }]);
  };

  const handleRemoveSpecRow = (idx: number) => {
    setSpecs(specs.filter((_, i) => i !== idx));
  };

  const handleSaveSubmit = (publishImmediately: boolean) => {
    const costNum = costPrice !== '' ? Number(costPrice) : 0;
    const baseNum = Number(basePrice || 0);

    if (costNum > 0 && baseNum > 0 && baseNum < costNum) {
      setTouched((prev) => ({ ...prev, basePrice: true, costPrice: true }));
      scrollToSection('pricing');
      setApiLogMessage({
        type: 'error',
        text: `Pricing Error: Base Selling Price (${currency} ${baseNum.toLocaleString()}) cannot be lower than Cost Price (${currency} ${costNum.toLocaleString()}).`,
      });
      return;
    }

    if (salePrice !== '' && costNum > 0 && Number(salePrice) > 0 && Number(salePrice) < costNum) {
      setTouched((prev) => ({ ...prev, salePrice: true, costPrice: true }));
      scrollToSection('pricing');
      setApiLogMessage({
        type: 'error',
        text: `Pricing Error: Sale promotional price (${currency} ${Number(salePrice).toLocaleString()}) cannot be lower than Cost Price (${currency} ${costNum.toLocaleString()}).`,
      });
      return;
    }

    if (publishImmediately && allPublishBlockingErrors.length > 0) {
      setTouched({
        title: true,
        slug: true,
        costPrice: true,
        basePrice: true,
        sku: true,
        categoryId: true,
        images: true,
      });
      setIsChecklistOpen(true);
      const errorBulletSummary = allPublishBlockingErrors.map((e) => `[${e.field}] ${e.message}`).join(' • ');
      setApiLogMessage({
        type: 'error',
        text: `HTTP 422 Unprocessable Entity: Product is not publish-ready. Missing or invalid ${allPublishBlockingErrors.length} required field${allPublishBlockingErrors.length > 1 ? 's' : ''}: ${errorBulletSummary}`,
        errors: allPublishBlockingErrors,
      });
      if (allPublishBlockingErrors[0]?.section) {
        scrollToSection(allPublishBlockingErrors[0].section);
      }
      return;
    }

    const categoryObj = activeCategories.find((c) => c.id === categoryId);

    // Ensure primary image is at index 0 and all valid gallery images are kept without duplication
    let finalImages: string[] = [];
    if (images.length > 0) {
      if (primaryImageIndex >= 0 && primaryImageIndex < images.length) {
        const primaryImg = images[primaryImageIndex];
        finalImages = dedupeUrls([primaryImg, ...images]);
      } else {
        finalImages = dedupeUrls(images);
      }
    } else if (initialProduct?.images && initialProduct.images.length > 0) {
      finalImages = dedupeUrls([initialProduct.imageUrl, ...initialProduct.images]);
    } else if (initialProduct?.imageUrl) {
      finalImages = [initialProduct.imageUrl];
    }

    const finalPrimaryCover = finalImages[0] || initialProduct?.imageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600';
    if (finalImages.length === 0 && finalPrimaryCover) {
      finalImages = [finalPrimaryCover];
    } else {
      finalImages = dedupeUrls([finalPrimaryCover, ...finalImages]);
    }

    const updatedProduct: Product = {
      ...(initialProduct || {}),
      id: initialProduct?.id || `prod-${Date.now()}`,
      sku: sku.trim() || initialProduct?.sku || generateSlug(title).toUpperCase().slice(0, 10),
      slug: slug.trim() || initialProduct?.slug || generateSlug(title),
      name: title.trim() || initialProduct?.name || '',
      brand: brand.trim() || initialProduct?.brand || 'Veloce Kenya',
      countryOfOrigin: countryOfOrigin.trim() || initialProduct?.countryOfOrigin || 'Kenya',
      country_of_origin: countryOfOrigin.trim() || initialProduct?.countryOfOrigin || 'Kenya',
      description: description.trim() || shortDescription.trim() || initialProduct?.description || '',
      shortDescription: shortDescription.trim() || initialProduct?.shortDescription || '',
      detailedDescription: description.trim() || initialProduct?.detailedDescription || '',
      price: salePrice !== '' && Number(salePrice) > 0 && Number(salePrice) < basePrice ? Number(salePrice) : basePrice,
      basePrice,
      salePrice: salePrice !== '' && Number(salePrice) > 0 && Number(salePrice) < basePrice ? Number(salePrice) : null,
      previousPrice: salePrice !== '' && Number(salePrice) > 0 && basePrice > Number(salePrice) ? basePrice : undefined,
      originalPrice: salePrice !== '' && Number(salePrice) > 0 && basePrice > Number(salePrice) ? basePrice : undefined,
      original_price: salePrice !== '' && Number(salePrice) > 0 && basePrice > Number(salePrice) ? basePrice : null,
      saleStartAt: saleStartAt || initialProduct?.saleStartAt || undefined,
      saleEndAt: saleEndAt || initialProduct?.saleEndAt || undefined,
      costPrice: costPrice !== '' && !isNaN(Number(costPrice))
        ? Number(costPrice)
        : initialProduct?.costPrice !== undefined && initialProduct?.costPrice !== null
        ? Number(initialProduct.costPrice)
        : (initialProduct as any)?.cost_price !== undefined && (initialProduct as any)?.cost_price !== null
        ? Number((initialProduct as any).cost_price)
        : agreedCostPrice !== '' && !isNaN(Number(agreedCostPrice))
        ? Number(agreedCostPrice)
        : undefined,
      cost_price: costPrice !== '' && !isNaN(Number(costPrice))
        ? Number(costPrice)
        : initialProduct?.costPrice !== undefined && initialProduct?.costPrice !== null
        ? Number(initialProduct.costPrice)
        : (initialProduct as any)?.cost_price !== undefined && (initialProduct as any)?.cost_price !== null
        ? Number((initialProduct as any).cost_price)
        : agreedCostPrice !== '' && !isNaN(Number(agreedCostPrice))
        ? Number(agreedCostPrice)
        : undefined,
      taxStatus,
      taxRate,
      taxClass,
      currency,
      category: categoryObj?.name || initialProduct?.category || 'General',
      subcategoryId: subcategoryId || initialProduct?.subcategoryId || undefined,
      tags: tags.length > 0 ? tags : (initialProduct?.tags || ['Catalog']),
      type: prodType || initialProduct?.type || 'physical',
      imageUrl: finalPrimaryCover,
      images: finalImages,
      gallery_images: finalImages as any,
      imageAltTexts: Object.keys(imageAltTexts).length > 0 ? imageAltTexts : (initialProduct?.imageAltTexts || {}),
      videoUrl: videoUrl || initialProduct?.videoUrl || undefined,
      images360: images360.length > 0 ? images360 : (initialProduct?.images360 || undefined),
      stock: prodType === 'physical' ? Number(stockQty) : (initialProduct?.stock ?? null),
      lowStockThreshold: Number(lowStockThreshold),
      ...(() => {
        const isClothingOrWearable = activeCategoryType === 'clothing' || includeSizeGuide;
        if (!hasVariants) {
          return {
            hasVariants: false,
            has_variants: false,
            options: [],
            colorImages: {},
            color_images: {},
            variantAttributes: [],
            variantMatrix: [],
            variants: [],
            variations: [],
          };
        }

        const finalAvailableSizes = (isClothingOrWearable || safeAvailableSizes.length > 0) ? (safeAvailableSizes.length > 0 ? safeAvailableSizes : (Array.isArray(initialProduct?.availableSizes) ? initialProduct.availableSizes : [])) : [];
        const finalColorOptions = (isClothingOrWearable || safeColorOptions.length > 0) ? (safeColorOptions.length > 0 ? safeColorOptions : (Array.isArray(initialProduct?.colorOptions) ? initialProduct.colorOptions : [])) : [];
        const mergedOptions: ProductOption[] = [...options];

        if ((isClothingOrWearable || finalColorOptions.length > 0) && finalColorOptions.length > 0 && !mergedOptions.some((o) => o.name.toLowerCase() === 'color' || o.name.toLowerCase() === 'colour')) {
          mergedOptions.push({
            id: 'opt-color',
            name: 'Color',
            position: mergedOptions.length,
            values: finalColorOptions.map((c, idx) => {
              const hex = resolveColorHex(c);
              return { id: `val-color-${idx}`, name: c, position: idx, hexColor: hex, hexCode: hex, hex_code: hex };
            }),
          });
        }
        if ((isClothingOrWearable || finalAvailableSizes.length > 0) && finalAvailableSizes.length > 0 && !mergedOptions.some((o) => o.name.toLowerCase() === 'size')) {
          mergedOptions.push({
            id: 'opt-size',
            name: 'Size',
            position: mergedOptions.length,
            values: finalAvailableSizes.map((s, idx) => ({ id: `val-size-${idx}`, name: s, position: idx })),
          });
        }

        const effectiveHasVariants = Boolean(mergedOptions.length > 0 || variants.length > 0);
        return {
          hasVariants: effectiveHasVariants,
          has_variants: effectiveHasVariants,
          options: effectiveHasVariants ? mergedOptions : [],
          colorImages: effectiveHasVariants ? colorImages : {},
          color_images: effectiveHasVariants ? colorImages : {},
          variantAttributes: effectiveHasVariants ? mergedOptions.map((o) => o.name.toLowerCase()) : [],
          variantMatrix: effectiveHasVariants ? variants : [],
          variants: effectiveHasVariants ? variants : [],
          variations: effectiveHasVariants ? mergedOptions.map((o) => ({ name: o.name, options: o.values.map((v) => v.name) })) : [],
        };
      })(),
      rating: initialProduct?.rating !== undefined ? Number(initialProduct.rating) : 0,
      reviewsCount: initialProduct?.reviewsCount !== undefined ? Number(initialProduct.reviewsCount) : 0,
      reviews: initialProduct?.reviews || [],
      status: publishImmediately
        ? 'Active'
        : status === 'archived' || status === ('Archived' as any)
        ? 'Archived'
        : status === 'Inactive'
        ? 'Inactive'
        : status === 'published' || status === 'Active'
        ? 'Active'
        : 'Draft',
      publishAt: publishAt || initialProduct?.publishAt || undefined,
      isFeatured: Boolean(isFeatured),
      is_featured: Boolean(isFeatured),
      paymentRestriction: initialProduct?.paymentRestriction || 'both',
      features: features.length > 0
        ? features.map((f) => f.trim()).filter(Boolean)
        : (specs.length > 0 ? specs.map((s) => `${s.label}: ${s.value}`) : (Array.isArray(initialProduct?.features) ? initialProduct.features : [])),
      specifications: specs.length > 0 ? specs.map((s) => ({ key: s.label, value: s.value })) : (initialProduct?.specifications || []),
      specs: specs.length > 0 ? specs : (initialProduct?.specs || []),
      whatsInTheBox: whatsInTheBox.trim() || initialProduct?.whatsInTheBox || '',
      // Category Specific Fields: Clothes & Wearables & Custom Made Fashion
      hasSizeGuide: activeCategoryType !== 'food' ? Boolean(includeSizeGuide) : false,
      has_size_guide: activeCategoryType !== 'food' ? Boolean(includeSizeGuide) : false,
      sizeGuideType: includeSizeGuide ? (sizeGuidePreset || 'custom_women') : undefined,
      size_guide_type: includeSizeGuide ? (sizeGuidePreset || 'custom_women') : undefined,
      sizeGuide: includeSizeGuide ? (safeSizeGuide.trim() || initialProduct?.sizeGuide || '') : '',
      size_guide: includeSizeGuide ? (safeSizeGuide.trim() || initialProduct?.sizeGuide || '') : '',
      availableSizes: activeCategoryType !== 'food' ? (safeAvailableSizes.length > 0 ? safeAvailableSizes : (Array.isArray(initialProduct?.availableSizes) ? initialProduct.availableSizes : [])) : [],
      available_sizes: activeCategoryType !== 'food' ? (safeAvailableSizes.length > 0 ? safeAvailableSizes : (Array.isArray(initialProduct?.availableSizes) ? initialProduct.availableSizes : [])) : [],
      material: material.trim() || initialProduct?.material || '',
      colorOptions: activeCategoryType !== 'food' ? (safeColorOptions.length > 0 ? safeColorOptions : (Array.isArray(initialProduct?.colorOptions) ? initialProduct.colorOptions : [])) : [],
      color_options: activeCategoryType !== 'food' ? (safeColorOptions.length > 0 ? safeColorOptions : (Array.isArray(initialProduct?.colorOptions) ? initialProduct.colorOptions : [])) : [],
      careInstructions: careInstructions.trim() || initialProduct?.careInstructions || '',
      care_instructions: careInstructions.trim() || initialProduct?.careInstructions || '',
      // Category Specific Fields: Food & Beverages
      ingredients: ingredients.trim() || initialProduct?.ingredients || '',
      manufacturer: manufacturer.trim() || initialProduct?.manufacturer || '',
      allergyInfo: allergyInfo.length > 0 ? allergyInfo : (initialProduct?.allergyInfo || []),
      allergyTracesNotes: allergyTracesNotes.trim() || initialProduct?.allergyTracesNotes || '',
      nutritionalInfo: nutritionalInfo.trim() || initialProduct?.nutritionalInfo || '',
      storageInstructions: storageInstructions.trim() || initialProduct?.storageInstructions || '',
      // Category Specific Fields: Perfumes & Beauty Products
      beautyIngredients: beautyIngredients.trim() || initialProduct?.beautyIngredients || '',
      howToUse: howToUse.trim() || initialProduct?.howToUse || '',
      beautyManufacturer: beautyManufacturer.trim() || initialProduct?.beautyManufacturer || '',
      beautyCountryOfOrigin: beautyCountryOfOrigin || initialProduct?.beautyCountryOfOrigin || 'France',
      beautyAllergyInfo: beautyAllergyInfo.length > 0 ? beautyAllergyInfo : (initialProduct?.beautyAllergyInfo || []),
      volumeNetWeight: volumeNetWeight.trim() || initialProduct?.volumeNetWeight || '',
      // Expiry Date Tracking
      hasExpiryDate: hasExpiryDate ?? initialProduct?.hasExpiryDate ?? false,
      expiryDate: expiryDate || initialProduct?.expiryDate || '',
      batchLotNumber: batchLotNumber.trim() || initialProduct?.batchLotNumber || '',
      metaTitle: metaTitle.trim() || initialProduct?.metaTitle || title.trim(),
      metaDescription: metaDescription.trim() || initialProduct?.metaDescription || shortDescription.trim(),
      ogImage: ogImage.trim() || initialProduct?.ogImage || images[0] || '',
      weightKg: weightKg !== '' ? Number(weightKg) : (initialProduct?.weightKg ?? 0),
      dimensionsCm: dimensionsCm || initialProduct?.dimensionsCm || { length: 30, width: 20, height: 12 },
      shippingClass: shippingClass || initialProduct?.shippingClass || 'standard',
      deliveryZones: deliveryZones.length > 0 ? deliveryZones : (initialProduct?.deliveryZones || []),
      relatedProducts: relatedProducts.length > 0 ? relatedProducts : (initialProduct?.relatedProducts || []),
      // Supplier Sourcing Link
      supplierId: supplierId || undefined,
      supplierName: supplierName || undefined,
      supplierSku: supplierSku || undefined,
      agreedCostPrice: agreedCostPrice !== '' ? Number(agreedCostPrice) : (costPrice !== '' ? Number(costPrice) : undefined),
      leadTimeDays: leadTimeDays || 3,
      isPrimarySupplier: isPrimarySupplier,
    };

    // Clear draft cache for this product since it was saved
    try {
      localStorage.removeItem(draftKey);
      if (initialProduct?.id) {
        localStorage.removeItem(`veloce_edit_product_draft_${initialProduct.id}`);
      }
      localStorage.removeItem('veloce_new_product_draft');
    } catch {}

    onSaveProduct(updatedProduct, publishImmediately);

    // If linked to a supplier, record the relationship in supplier backend
    if (supplierId) {
      supplierApi.linkProductToSupplier({
        supplier: supplierId,
        supplierId: supplierId,
        product: updatedProduct.id,
        productId: updatedProduct.id,
        name: updatedProduct.name,
        product_name: updatedProduct.name,
        agreed_cost_price: agreedCostPrice !== '' ? Number(agreedCostPrice) : (costPrice !== '' ? Number(costPrice) : 0),
        costPrice: agreedCostPrice !== '' ? Number(agreedCostPrice) : (costPrice !== '' ? Number(costPrice) : 0),
        selling_price: updatedProduct.price,
        sellingPrice: updatedProduct.price,
        supplier_sku: supplierSku || updatedProduct.sku,
        lead_time_days: leadTimeDays || 3,
      } as any).catch((err) => console.warn('Supplier link synchronization note:', err));
    }
  };

  return (
    <div 
      ref={scrollContainerRef}
      id="product-form-scroll-container"
      className="w-full h-full flex-1 min-h-0 overflow-y-auto overflow-x-clip px-3 sm:px-5 lg:px-6 xl:px-8 py-5 font-sans text-gray-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 pb-16"
    >
      {/* HEADER & ACTION TOOLBAR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            id="btn-back-to-product-catalog"
            onClick={(e) => {
              e.preventDefault();
              if (onCancel) onCancel();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-indigo-600 transition-colors uppercase tracking-wider mb-2.5 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Product Catalog
          </button>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
              <PackagePlus className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                {isEditing ? `Edit Product: ${initialProduct?.name}` : 'Add Product'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage product details, media assets, pricing, variants, and stock on a single page.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
          {/* Switch product dropdown if editing */}
          {isEditing && onSwitchProductToEdit && allProducts && allProducts.length > 1 && (
            <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl px-2.5 py-1.5 border border-slate-200" title="Quickly switch to editing another product">
              <Sliders className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
              <select
                id="select-quick-switch-product"
                value={initialProduct?.id || ''}
                onChange={(e) => {
                  const targetProd = allProducts.find((p) => p.id === e.target.value);
                  if (targetProd) onSwitchProductToEdit(targetProd);
                }}
                className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer max-w-[150px] sm:max-w-[200px] truncate"
              >
                {allProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Autosave Status Badge */}
          <div className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-mono flex items-center gap-2">
            {autosaveStatus === 'saving' ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 text-indigo-600 animate-spin" />
                <span className="font-bold text-indigo-600">Autosaving...</span>
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Saved draft {lastSavedTime ? `at ${lastSavedTime}` : 'locally'}</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsPreviewModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer border border-slate-200"
          >
            <Eye className="h-4 w-4 text-slate-500" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          {isEditing && onDuplicateProduct && (
            <button
              type="button"
              onClick={() => initialProduct && onDuplicateProduct(initialProduct)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer border border-slate-200"
            >
              <Copy className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">Duplicate</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer transition flex items-center gap-1.5 border border-slate-300 shadow-2xs"
          >
            Discard
          </button>

          <button
            type="button"
            onClick={() => handleSaveSubmit(false)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer transition flex items-center gap-1.5 shadow-xs"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveSubmit(true)}
            disabled={!canPublishDirectly}
            className={`px-5 py-2 rounded-xl font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-xs ${
              canPublishDirectly
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{isEditing ? 'Save Product Changes' : 'Publish Product'}</span>
          </button>
        </div>
      </div>

      {/* API RESPONSE OR VALIDATION ERROR BANNER */}
      {apiLogMessage && (
        <div
          className={`mb-6 p-5 rounded-2xl border shadow-sm animate-slide-down ${
            apiLogMessage.type === 'error'
              ? 'bg-rose-50/95 border-rose-200 text-rose-900'
              : 'bg-emerald-50/95 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 flex-1 min-w-0">
              <div className={`p-2 rounded-xl mt-0.5 shrink-0 ${
                apiLogMessage.type === 'error' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
              }`}>
                {apiLogMessage.type === 'error' ? <AlertCircle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
              </div>
              <div className="space-y-2 flex-1 min-w-0">
                <div className="font-bold text-sm leading-snug">
                  {apiLogMessage.text}
                </div>
                {apiLogMessage.errors && apiLogMessage.errors.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-rose-200 space-y-2">
                    <p className="text-[11px] font-black text-rose-950 uppercase tracking-wider font-mono">
                      Action Required — Exactly what is missing or invalid:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {apiLogMessage.errors.map((err, idx) => (
                        <div
                          key={idx}
                          onClick={() => scrollToSection(err.section)}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-rose-200/90 text-xs text-rose-950 font-sans hover:bg-rose-100 hover:border-rose-300 transition cursor-pointer group shadow-2xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 pr-2">
                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                            <span className="font-bold text-rose-950 truncate font-mono text-[11px]">
                              [{err.field}]
                            </span>
                            <span className="truncate text-rose-800">{err.message}</span>
                          </div>
                          <span className="shrink-0 text-[10px] font-bold text-indigo-600 group-hover:text-indigo-800 flex items-center gap-0.5 font-mono">
                            Fix <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setApiLogMessage(null)}
              className="p-1.5 hover:bg-black/5 rounded-lg text-slate-500 hover:text-slate-800 cursor-pointer transition shrink-0"
              title="Dismiss banner"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2-COLUMN MODERN SINGLE-PAGE LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 xl:gap-8 items-start mb-12">
        {/* LEFT COLUMN: MAIN PRODUCT SPECS (2/3 width) */}
        <div className="lg:col-span-2 space-y-8">
<section id="section-basic_info" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24">
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-indigo-600" /> Basic Specification & Identity
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Define primary naming, human-readable slug, status lifecycle, and short summary.
                </p>
              </div>
              
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                  Product Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onBlur={() => setTouched((prev) => ({ ...prev, title: true }))}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Veloce Ergonomic Motorized Desk"
                  className={`w-full h-11 px-3.5 rounded-xl border text-sm font-medium focus:outline-hidden focus:ring-2 transition ${
                    touched.title && !title.trim()
                      ? 'border-rose-400 bg-rose-50/40 text-rose-900 focus:ring-rose-500 focus:border-rose-500'
                      : 'border-slate-300 focus:ring-indigo-500 focus:border-indigo-500'
                  }`}
                />
                {touched.title && !title.trim() ? (
                  <span className="text-[11px] text-rose-600 font-bold mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> Product Title is required.
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 mt-1 block">Length: {title.length}/150 characters</span>
                )}
              </div>

              {/* Slug with Async Uniqueness check */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono">
                    URL Slug <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSlug(generateSlug(title));
                      setIsSlugCustom(false);
                    }}
                    className="text-[11px] font-bold text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" /> Reset to Kebab Title
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlug(e.target.value);
                      setIsSlugCustom(true);
                    }}
                    placeholder="e.g. veloce-ergonomic-desk"
                    className={`w-full h-11 px-3.5 rounded-xl border text-sm font-mono transition ${
                      isSlugDuplicate
                        ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-rose-500'
                        : 'border-slate-300 focus:ring-indigo-500 focus:border-indigo-500'
                    }`}
                  />
                </div>
                {isSlugDuplicate ? (
                  <span className="text-[11px] text-rose-600 font-bold mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5" /> Slug already in use by another product!
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 mt-1 block font-mono">
                    Permalink: https://ropenix.co.ke/products/{slug || '...'}
                  </span>
                )}
              </div>

              {/* Brand */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-indigo-600" /> Brand / Label
                  </label>
                  {brand && (
                    <button
                      type="button"
                      onClick={() => setBrand('')}
                      className="text-[10px] text-slate-400 hover:text-slate-600 font-mono"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="text"
                    list="product-form-brand-suggestions"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Veloce Kenya or Ropenix Atelier"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500 bg-white"
                  />
                  <datalist id="product-form-brand-suggestions">
                    {COMMON_BRANDS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
                {/* Quick Brand Pills */}
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  <span className="text-[10px] text-slate-400 font-mono">Quick select:</span>
                  {['Veloce Kenya', 'Ropenix Atelier', 'Apple', 'Samsung', 'Nike', 'Generic'].map((qb) => (
                    <button
                      key={qb}
                      type="button"
                      onClick={() => setBrand(qb)}
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md border transition cursor-pointer ${
                        brand === qb
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200 font-bold'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {qb}
                    </button>
                  ))}
                </div>
              </div>

              {/* Country of Origin */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-emerald-600" /> Country of Origin
                  </label>
                  <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60">
                    {getCountryFlag(countryOfOrigin)} {countryOfOrigin || 'Select / Enter'}
                  </span>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-base">
                    {getCountryFlag(countryOfOrigin)}
                  </div>
                  <input
                    type="text"
                    list="product-form-country-suggestions"
                    value={countryOfOrigin}
                    onChange={(e) => setCountryOfOrigin(e.target.value)}
                    placeholder="e.g. Kenya, Italy, Japan..."
                    className="w-full h-11 pl-9 pr-3.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500 bg-white"
                  />
                  <datalist id="product-form-country-suggestions">
                    {COMMON_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {getCountryFlag(c)} {c}
                      </option>
                    ))}
                  </datalist>
                </div>
                {/* Quick Country Pills */}
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  <span className="text-[10px] text-slate-400 font-mono">Popular:</span>
                  {[
                    { name: 'Kenya', flag: '🇰🇪' },
                    { name: 'Italy', flag: '🇮🇹' },
                    { name: 'Japan', flag: '🇯🇵' },
                    { name: 'United States', flag: '🇺🇸' },
                    { name: 'Germany', flag: '🇩🇪' },
                    { name: 'United Kingdom', flag: '🇬🇧' },
                    { name: 'China', flag: '🇨🇳' },
                  ].map((qc) => (
                    <button
                      key={qc.name}
                      type="button"
                      onClick={() => setCountryOfOrigin(qc.name)}
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-md border transition cursor-pointer flex items-center gap-1 ${
                        countryOfOrigin === qc.name
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      <span>{qc.flag}</span>
                      <span>{qc.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700 uppercase font-mono">
                    Product Category <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateCategory((prev) => !prev);
                      setCategoryCreationError(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Create Category</span>
                  </button>
                </div>
                <select
                  value={categoryId}
                  onBlur={() => setTouched((prev) => ({ ...prev, categoryId: true }))}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__create_new__') {
                      setShowCreateCategory(true);
                      setCategoryCreationError(null);
                      return;
                    }
                    setCategoryId(val);
                    setSubcategoryId('');
                  }}
                  className={`w-full h-11 px-3.5 rounded-xl border text-sm font-medium bg-white focus:outline-hidden focus:ring-2 transition cursor-pointer ${
                    touched.categoryId && !categoryId
                      ? 'border-rose-400 bg-rose-50/40 text-rose-900 focus:ring-rose-500'
                      : 'border-slate-300 focus:ring-indigo-500'
                  }`}
                >
                  <option value="">-- Select Product Category --</option>
                  {activeCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__create_new__" className="text-indigo-600 font-medium bg-indigo-50/50">
                    + Create New Category...
                  </option>
                </select>

                {/* Inline Quick Category Creation Panel */}
                {showCreateCategory && (
                  <div className="mt-2.5 p-4 rounded-xl border border-indigo-200/90 bg-indigo-50/60 shadow-xs space-y-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-950">
                        <FolderPlus className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Create &amp; Assign New Category</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateCategory(false);
                          setNewCategoryName('');
                          setNewCategoryDesc('');
                          setCategoryCreationError(null);
                        }}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer p-0.5 rounded-md hover:bg-white"
                        aria-label="Close"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-600 font-normal leading-relaxed">
                      Add a new category (e.g. <em>Custom made Women Fashion</em>) to your catalog taxonomy and immediately assign it to this product.
                    </p>

                    <div className="space-y-2">
                      <div>
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => {
                            setNewCategoryName(e.target.value);
                            if (categoryCreationError) setCategoryCreationError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickCreateCategory();
                            }
                          }}
                          placeholder="e.g. Custom made Women Fashion"
                          className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-mono bg-white focus:ring-2 focus:ring-indigo-500"
                          autoFocus
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
                        <span className="text-[10px] text-slate-400 font-normal font-mono">
                          {newCategoryName.trim() ? `Slug: ${generateSlug(newCategoryName.trim())}` : 'Slug generated automatically'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowCreateCategory(false);
                              setNewCategoryName('');
                              setNewCategoryDesc('');
                              setCategoryCreationError(null);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleQuickCreateCategory}
                            disabled={isCreatingCategory || !newCategoryName.trim()}
                            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium transition cursor-pointer flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
                          >
                            {isCreatingCategory ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Creating...</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5 stroke-[2]" />
                                <span>Create &amp; Select</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {categoryCreationError && (
                        <p className="text-[11px] text-rose-600 font-normal flex items-center gap-1 pt-0.5">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{categoryCreationError}</span>
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {categorySuccessMessage && (
                  <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1.5 animate-in fade-in">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{categorySuccessMessage}</span>
                  </div>
                )}

                {touched.categoryId && !categoryId ? (
                  <span className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> Category selection is required.
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 mt-1 block">Determines store department and compliance parameters.</span>
                )}
              </div>

              {/* Subcategory Selection (if available) */}
              {availableSubcategories.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                    Subcategory (Optional)
                  </label>
                  <select
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="">-- Select Subcategory --</option>
                    {availableSubcategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Product Type */}
              <div>
                <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">Inventory Type</label>
                <select
                  value={prodType}
                  onChange={(e) => setProdType(e.target.value as any)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="physical">Physical Goods (Shipped via Logistics)</option>
                  <option value="digital">Digital Product (Download File / Key)</option>
                  <option value="service">Service / Subscription</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">Publish Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="draft">Draft (Private in admin)</option>
                  <option value="scheduled">Scheduled (Auto-publish at datetime)</option>
                  <option value="published">Published (Live in catalog)</option>
                  <option value="archived">Archived (Hidden)</option>
                </select>
                <label className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/40 px-3.5 py-2.5 cursor-pointer relative">
                  <div className="min-w-0">
                    <span className="text-xs font-medium text-slate-900 block">
                      Featured Product (Homepage Spotlight)
                    </span>
                    <span className="text-[10.5px] text-slate-500 block">
                      Display right after Weekly Curation (Trending &amp; New In)
                    </span>
                  </div>
                  <div className="relative inline-flex items-center shrink-0">
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.checked)}
                      className="sr-only peer"
                      aria-label="Featured Product on Homepage"
                    />
                    <div className="w-10 h-5.5 bg-slate-300 peer-focus:outline-hidden peer-focus:ring-2 peer-focus:ring-indigo-500/30 rounded-full peer peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-[18px]" />
                  </div>
                </label>
              </div>

              {/* Scheduled DateTime */}
              {status === 'scheduled' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                    Scheduled Publish Date & Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={publishAt}
                    onChange={(e) => setPublishAt(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}
            </div>

            {/* Short Description */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono">
                  Short Description (Used in cards & listings) <span className="text-rose-500">*</span>
                </label>
                <span
                  className={`text-[11px] font-mono font-bold ${
                    shortDescription.length > 300 ? 'text-rose-600' : 'text-slate-400'
                  }`}
                >
                  {shortDescription.length}/300 chars
                </span>
              </div>
              <textarea
                rows={3}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Concise overview summarizing key benefits..."
                className="w-full p-3.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </section>
        <section id="section-description" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24 space-y-8">
          {/* Key Product Features & Highlights Input Block */}
          <div className="bg-linear-to-br from-indigo-50/40 via-white to-slate-50/40 rounded-2xl border border-indigo-100 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-indigo-50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-slate-900">
                      Key Product Features & Highlights
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-700">
                      {features.length} {features.length === 1 ? 'Feature' : 'Features'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bullet highlights displayed on the product page beneath the price for fast customer scanning.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setIsBulkFeaturesMode(!isBulkFeaturesMode)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition flex items-center gap-1.5 cursor-pointer shadow-3xs"
                >
                  <List className="h-3.5 w-3.5 text-indigo-600" />
                  {isBulkFeaturesMode ? 'Standard List Mode' : 'Bulk Paste Mode'}
                </button>
                {features.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Are you sure you want to remove all product features?')) {
                        setFeatures([]);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                    title="Clear all features"
                  >
                    Clear All
                  </button>
                )}
              </div>
            </div>

            {/* Bulk Mode */}
            {isBulkFeaturesMode ? (
              <div className="space-y-3 bg-white p-4 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase font-mono">
                    Paste Features (One per line)
                  </label>
                  <span className="text-[11px] text-slate-400">Lines will be automatically cleaned and converted into bullet items</span>
                </div>
                <textarea
                  rows={5}
                  value={bulkFeaturesText}
                  onChange={(e) => setBulkFeaturesText(e.target.value)}
                  placeholder={`e.g.\n• Aerospace-Grade Aluminum Frame\n• Fast 65W GaN Quick Charge Support\n• High-Resolution 120Hz AMOLED Display\n• IP68 Water & Dust Resistance`}
                  className="w-full p-3.5 text-xs font-mono rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 bg-slate-50/50"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsBulkFeaturesMode(false);
                      setBulkFeaturesText('');
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyBulkFeatures}
                    disabled={!bulkFeaturesText.trim()}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Bulk Features
                  </button>
                </div>
              </div>
            ) : (
              /* Standard Add Input */
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      id="input-product-feature"
                      value={newFeatureInput}
                      onChange={(e) => setNewFeatureInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddFeature();
                        }
                      }}
                      placeholder="Type a key selling point (e.g. 100% Genuine Kenyan Leather, 1-Year Warranty)..."
                      className="w-full h-11 pl-4 pr-10 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-3xs"
                    />
                    {newFeatureInput && (
                      <button
                        type="button"
                        onClick={() => setNewFeatureInput('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    id="btn-add-product-feature"
                    onClick={() => handleAddFeature()}
                    disabled={!newFeatureInput.trim()}
                    className="h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition flex items-center gap-2 shadow-xs cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" /> Add Feature
                  </button>
                </div>

                {/* Quick Preset Badges */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1 mr-1">
                    <Sparkles className="h-3 w-3 text-indigo-500" /> Quick Add:
                  </span>
                  {[
                    '100% Genuine Certified Quality',
                    '1-Year Official Manufacturer Warranty',
                    'Ergonomic & Lightweight Design',
                    'Fast Same-Day Delivery in Nairobi',
                    '7-Day Return & Exchange Guarantee',
                    'Premium Long-Lasting Durability',
                  ].map((preset) => {
                    const alreadyAdded = features.includes(preset);
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          if (!alreadyAdded) handleAddFeature(preset);
                        }}
                        disabled={alreadyAdded}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer border ${
                          alreadyAdded
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                            : 'bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border-slate-200 hover:border-indigo-300 shadow-3xs'
                        }`}
                      >
                        {alreadyAdded ? '✓ ' : '+ '}
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Rendered Features List */}
            {features.length === 0 ? (
              <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-xl bg-white/70">
                <Sparkles className="h-8 w-8 text-indigo-400 mx-auto mb-2 opacity-60" />
                <p className="text-xs font-bold text-slate-700">No Key Features Added Yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Add bullet points above to highlight key specs, quality guarantees, and benefits to customers.
                </p>
              </div>
            ) : (
              <div className="space-y-2 pt-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 font-bold px-1">
                  Active Feature Bullet Points ({features.length})
                </div>
                <div className="space-y-2">
                  {features.map((feat, idx) => (
                    <div
                      key={idx}
                      className="group flex items-center gap-2 p-2.5 bg-white hover:bg-slate-50/80 rounded-xl border border-slate-200 hover:border-indigo-200 transition shadow-3xs"
                    >
                      <span className="w-6 h-6 rounded-md bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="flex-1">
                        <input
                          type="text"
                          value={feat}
                          onChange={(e) => handleUpdateFeature(idx, e.target.value)}
                          className="w-full px-2.5 py-1 text-xs text-slate-800 font-medium bg-transparent border border-transparent hover:border-slate-200 focus:border-indigo-400 focus:bg-white rounded-lg focus:outline-hidden transition"
                        />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveFeature(idx, 'up')}
                          disabled={idx === 0}
                          title="Move Up"
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                        >
                          <MoveUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveFeature(idx, 'down')}
                          disabled={idx === features.length - 1}
                          title="Move Down"
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                        >
                          <MoveDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveFeature(idx)}
                          title="Delete Feature"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Detailed Rich Description - Shopify Polaris Style */}
          <div className="space-y-6 pt-2">
            <div className="space-y-2">
              {/* Header: Description Label and View Mode Switcher */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Description
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 hidden sm:block">
                  Format long-form copy, upload images, insert structured layout blocks, and manage technical specifications.
                </p>
              </div>

              {/* View Mode Switcher */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setDescViewMode('edit')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    descViewMode === 'edit'
                      ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Rich Editor"
                >
                  <Edit2 className="h-3.5 w-3.5" /> Editor
                </button>
                <button
                  type="button"
                  onClick={() => setDescViewMode('preview')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    descViewMode === 'preview'
                      ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Live Preview"
                >
                  <Eye className="h-3.5 w-3.5" /> Preview
                </button>
                <button
                  type="button"
                  onClick={() => setDescViewMode('split')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    descViewMode === 'split'
                      ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Split View"
                >
                  <Split className="h-3.5 w-3.5" /> Split
                </button>
              </div>
            </div>

            {/* Shopify-Styled Editor Card Container */}
            <div className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xs transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-indigo-500/20">
              {/* Shopify Polaris Top Toolbar */}
              <div className="bg-[#f8f9fa] dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 px-3 py-1.5 flex items-center justify-between flex-wrap gap-y-1.5 gap-x-1 rounded-t-2xl relative select-none">
                {/* Left Controls: Formats, Styles, Media, Lists */}
                <div className="flex items-center flex-wrap gap-y-1 gap-x-0.5">
                  {/* 1. ✨ Shopify Magic / AI Copy Assistant */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveToolbarDropdown(activeToolbarDropdown === 'ai' ? null : 'ai')}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center ${
                        activeToolbarDropdown === 'ai' ? 'bg-indigo-100 text-indigo-700 dark:bg-slate-700' : ''
                      }`}
                      title="Shopify Magic / AI Assistant"
                    >
                      <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    </button>
                    {activeToolbarDropdown === 'ai' && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setActiveToolbarDropdown(null)} />
                        <div className="absolute left-0 top-full mt-1.5 z-40 w-64 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 animate-in fade-in zoom-in-95 duration-100">
                          <div className="px-3 py-1 text-[10px] uppercase font-bold text-slate-400 tracking-wider">AI Copy Assistant</div>
                          <button
                            type="button"
                            onClick={() => handleAIGenerate('overview')}
                            className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-purple-600" /> Elevate Everyday Style (Overview)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAIGenerate('features')}
                            className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                          >
                            <Zap className="h-3.5 w-3.5 text-indigo-600" /> Key Features & Care Bullets
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAIGenerate('luxury')}
                            className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                          >
                            <Tag className="h-3.5 w-3.5 text-amber-600" /> Luxury Craftsmanship Story
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAIGenerate('specs')}
                            className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                          >
                            <Table className="h-3.5 w-3.5 text-emerald-600" /> Auto-Generated Specs Table
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Divider */}
                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1 self-center" />

                  {/* 2. Format Dropdown (Paragraph ⌄) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveToolbarDropdown(activeToolbarDropdown === 'paragraph' ? null : 'paragraph')}
                      className={`px-2 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center gap-1.5 ${
                        activeToolbarDropdown === 'paragraph' ? 'bg-slate-200 dark:bg-slate-700' : ''
                      }`}
                      title="Formatting Paragraph / Headings"
                    >
                      <span>{activeHeadingLabel}</span>
                      <ChevronDown className="h-3 w-3 text-slate-500" />
                    </button>
                    {activeToolbarDropdown === 'paragraph' && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setActiveToolbarDropdown(null)} />
                        <div className="absolute left-0 top-full mt-1.5 z-40 w-44 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 animate-in fade-in zoom-in-95 duration-100">
                          <button
                            type="button"
                            onClick={() => handleFormatHeading('', 'Paragraph')}
                            className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                          >
                            Paragraph
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFormatHeading('# ', 'Heading 1')}
                            className="w-full text-left px-3 py-1.5 text-sm font-bold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                          >
                            Heading 1
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFormatHeading('## ', 'Heading 2')}
                            className="w-full text-left px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                          >
                            Heading 2
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFormatHeading('### ', 'Heading 3')}
                            className="w-full text-left px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                          >
                            Heading 3
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFormatHeading('#### ', 'Heading 4')}
                            className="w-full text-left px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                          >
                            Heading 4
                          </button>
                          <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                          <button
                            type="button"
                            onClick={() => handleFormatHeading('> ', 'Blockquote')}
                            className="w-full text-left px-3 py-1.5 text-xs italic text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                          >
                            Blockquote
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Divider */}
                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1 self-center" />

                  {/* 3. Text Styling: B, I, U, A ⌄ */}
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => insertIntoDescription('**', '**', 'bold text')}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-200 font-sans font-medium text-sm cursor-pointer transition-colors"
                      title="Bold (Ctrl+B)"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => insertIntoDescription('*', '*', 'italic text')}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-200 font-sans italic font-medium text-sm cursor-pointer transition-colors"
                      title="Italic (Ctrl+I)"
                    >
                      I
                    </button>
                    <button
                      type="button"
                      onClick={() => insertIntoDescription('<u>', '</u>', 'underlined text')}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-800 dark:text-slate-200 font-sans underline font-medium text-sm cursor-pointer transition-colors"
                      title="Underline (<u>text</u>)"
                    >
                      U
                    </button>

                    {/* Color / Highlight / Strikethrough Dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setActiveToolbarDropdown(activeToolbarDropdown === 'color' ? null : 'color')}
                        className={`px-1.5 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center gap-0.5 text-slate-800 dark:text-slate-200 font-sans font-medium text-sm cursor-pointer transition-colors ${
                          activeToolbarDropdown === 'color' ? 'bg-slate-200 dark:bg-slate-700' : ''
                        }`}
                        title="Text Color & Highlights"
                      >
                        <span className="underline decoration-indigo-600 decoration-2">A</span>
                        <ChevronDown className="h-3 w-3 text-slate-500" />
                      </button>
                      {activeToolbarDropdown === 'color' && (
                        <>
                          <div className="fixed inset-0 z-30" onClick={() => setActiveToolbarDropdown(null)} />
                          <div className="absolute left-0 top-full mt-1.5 z-40 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 animate-in fade-in zoom-in-95 duration-100">
                            <button
                              type="button"
                              onClick={() => handleColorStyle('indigo')}
                              className="w-full text-left px-3 py-1.5 text-xs text-indigo-600 font-semibold hover:bg-indigo-50 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                            >
                              <span className="w-3 h-3 rounded-full bg-indigo-600" /> Indigo Highlight
                            </button>
                            <button
                              type="button"
                              onClick={() => handleColorStyle('emerald')}
                              className="w-full text-left px-3 py-1.5 text-xs text-emerald-600 font-semibold hover:bg-emerald-50 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                            >
                              <span className="w-3 h-3 rounded-full bg-emerald-600" /> Emerald Highlight
                            </button>
                            <button
                              type="button"
                              onClick={() => handleColorStyle('amber-callout')}
                              className="w-full text-left px-3 py-1.5 text-xs text-amber-700 font-medium hover:bg-amber-50 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                            >
                              <span className="w-3 h-3 rounded-full bg-amber-500" /> Callout Alert Box
                            </button>
                            <button
                              type="button"
                              onClick={() => handleColorStyle('strikethrough')}
                              className="w-full text-left px-3 py-1.5 text-xs text-slate-600 line-through hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                            >
                              <span className="w-3 h-3 rounded-full bg-slate-400" /> Strikethrough
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1 self-center" />

                  {/* 4. Text Alignment: ≡ ⌄ */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveToolbarDropdown(activeToolbarDropdown === 'align' ? null : 'align')}
                      className={`px-1.5 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center gap-0.5 text-slate-700 dark:text-slate-300 cursor-pointer transition-colors ${
                        activeToolbarDropdown === 'align' ? 'bg-slate-200 dark:bg-slate-700' : ''
                      }`}
                      title="Text Alignment"
                    >
                      <AlignLeft className="h-4 w-4" />
                      <ChevronDown className="h-3 w-3 text-slate-500" />
                    </button>
                    {activeToolbarDropdown === 'align' && (
                      <>
                        <div className="fixed inset-0 z-30" onClick={() => setActiveToolbarDropdown(null)} />
                        <div className="absolute left-0 top-full mt-1.5 z-40 w-36 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 animate-in fade-in zoom-in-95 duration-100">
                          <button
                            type="button"
                            onClick={() => handleAlignment('left')}
                            className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                          >
                            <AlignLeft className="h-3.5 w-3.5" /> Left
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAlignment('center')}
                            className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                          >
                            <AlignCenter className="h-3.5 w-3.5" /> Center
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAlignment('right')}
                            className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                          >
                            <AlignRight className="h-3.5 w-3.5" /> Right
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAlignment('justify')}
                            className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                          >
                            <AlignJustify className="h-3.5 w-3.5" /> Justify
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Divider */}
                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1 self-center" />

                  {/* 5. Media & Tables: Link, Image, Video, Table ⌄ */}
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setShowLinkModal(true)}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                      title="Insert Hyperlink"
                    >
                      <LinkIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowImageInsertModal(true)}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                      title="Insert Image (Upload or Gallery)"
                    >
                      <ImageIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleInsertVideo}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                      title="Insert Video (YouTube, Vimeo, MP4)"
                    >
                      <div className="w-4 h-4 rounded-full border border-slate-700 dark:border-slate-300 flex items-center justify-center">
                        <Play className="h-2 w-2 fill-current ml-0.5" />
                      </div>
                    </button>

                    {/* Table Dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setActiveToolbarDropdown(activeToolbarDropdown === 'table' ? null : 'table')}
                        className={`px-1.5 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center gap-0.5 text-slate-700 dark:text-slate-300 cursor-pointer transition-colors ${
                          activeToolbarDropdown === 'table' ? 'bg-slate-200 dark:bg-slate-700' : ''
                        }`}
                        title="Insert Structured Table"
                      >
                        <Table className="h-4 w-4" />
                        <ChevronDown className="h-3 w-3 text-slate-500" />
                      </button>
                      {activeToolbarDropdown === 'table' && (
                        <>
                          <div className="fixed inset-0 z-30" onClick={() => setActiveToolbarDropdown(null)} />
                          <div className="absolute left-0 top-full mt-1.5 z-40 w-64 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 animate-in fade-in zoom-in-95 duration-100">
                            <button
                              type="button"
                              onClick={openTableBuilderWithDefaults}
                              className="w-full text-left px-3 py-2 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/50 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/60 flex items-center gap-2 cursor-pointer border-b border-slate-100 dark:border-slate-700"
                            >
                              <Plus className="h-3.5 w-3.5 text-indigo-600" /> Custom Table Builder (Rows &amp; Columns)...
                            </button>
                            <button
                              type="button"
                              onClick={() => handleInsertTable('specs')}
                              className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                            >
                              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> Quick Technical Specs Template
                            </button>
                            <button
                              type="button"
                              onClick={() => handleInsertTable('standard')}
                              className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                            >
                              <Table className="h-3.5 w-3.5 text-indigo-600" /> Quick 3-Column Comparison
                            </button>
                            <button
                              type="button"
                              onClick={() => handleInsertTable('sizing')}
                              className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer"
                            >
                              <Columns className="h-3.5 w-3.5 text-amber-600" /> Quick Sizing &amp; Fit Chart
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={openTableBuilderWithDefaults}
                      className="px-2 h-7 rounded-md bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ml-0.5"
                      title="Build a custom Specifications or Feature table visually"
                    >
                      <Table className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Build Table</span>
                    </button>
                  </div>

                  {/* Divider */}
                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1 self-center" />

                  {/* 6. Lists & Indentation: Bullet, Numbered, Outdent, Indent */}
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => insertIntoDescription('- ', '\n', 'Bullet item')}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                      title="Bulleted List"
                    >
                      <List className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertIntoDescription('1. ', '\n', 'Numbered step')}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                      title="Numbered List"
                    >
                      <ListOrdered className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleIndent('out')}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                      title="Decrease Indent"
                    >
                      <Outdent className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleIndent('in')}
                      className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                      title="Increase Indent"
                    >
                      <Indent className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Divider */}
                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-600 mx-1 self-center" />

                  {/* 7. Clear Formatting (⃠) */}
                  <button
                    type="button"
                    onClick={handleClearFormatting}
                    className="w-7 h-7 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                    title="Clear Formatting"
                  >
                    <Ban className="h-4 w-4 text-slate-700 dark:text-slate-300" />
                  </button>
                </div>

                {/* Right Controls: Design Blocks & HTML Code Toggle (</>) */}
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => setShowLayoutTemplateModal(true)}
                    className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 rounded-lg flex items-center gap-1.5 cursor-pointer shadow-3xs"
                    title="Insert Pre-styled Design Blocks"
                  >
                    <LayoutTemplate className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span className="hidden sm:inline">Blocks</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsHtmlCodeMode(!isHtmlCodeMode)}
                    className={`p-1.5 rounded-lg text-xs transition cursor-pointer flex items-center gap-1 ${
                      isHtmlCodeMode
                        ? 'bg-slate-900 text-white dark:bg-indigo-600'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                    title="Show HTML / Markdown Code (</>)"
                  >
                    <Code className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Editor / Live Preview Canvas */}
              {descViewMode === 'edit' && (
                <div className="relative">
                  <textarea
                    ref={descriptionTextareaRef}
                    rows={12}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Enter product description, key highlights, materials, and care instructions..."
                    className={`w-full p-4 rounded-b-2xl border-0 focus:ring-0 focus:outline-hidden min-h-[260px] resize-y ${
                      isHtmlCodeMode
                        ? 'bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed'
                        : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm leading-relaxed'
                    }`}
                  />
                </div>
              )}

              {descViewMode === 'preview' && (
                <div className="p-6 rounded-b-2xl bg-white dark:bg-slate-900 min-h-[260px]">
                  <div className="w-full max-w-full space-y-3 product-detailed-description">
                    <div
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(renderDescriptionPreview(description))
                      }}
                    />
                  </div>
                </div>
              )}

              {descViewMode === 'split' && (
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 rounded-b-2xl overflow-hidden bg-white dark:bg-slate-900">
                  <div className="relative">
                    <textarea
                      ref={descriptionTextareaRef}
                      rows={12}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Type markdown or HTML copy here..."
                      className="w-full h-full p-4 text-xs font-mono leading-relaxed border-0 focus:ring-0 focus:outline-hidden bg-slate-50/50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 resize-none min-h-[300px]"
                    />
                  </div>
                  <div className="p-5 overflow-y-auto max-h-[380px] bg-white dark:bg-slate-900">
                    <div className="text-[10px] uppercase font-mono font-bold text-slate-400 mb-2 border-b border-slate-100 dark:border-slate-800 pb-1 flex items-center gap-1">
                      <Eye className="h-3 w-3" /> Live Customer Presentation Preview
                    </div>
                    <div
                      className="w-full max-w-full space-y-2 text-slate-700 dark:text-slate-300 product-detailed-description"
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(renderDescriptionPreview(description))
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Description Stats Bar */}
            <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1 pt-0.5">
              <div className="flex items-center gap-4">
                <span>
                  <strong>{description.trim() ? description.trim().split(/\s+/).length : 0}</strong> Words
                </span>
                <span>
                  <strong>{description.length}</strong> Characters
                </span>
                <span>
                  <strong>~{Math.max(1, Math.ceil((description.trim() ? description.trim().split(/\s+/).length : 0) / 200))} min</strong> Read Time
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Shopify Rich Text & Markdown Active
                </span>
              </div>
            </div>
          </div>

            {/* Technical Specs Key-Value Table */}
            <div className="mt-8 pt-6 border-t border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div>
                  <h4 className="font-bold text-xs text-slate-900 uppercase font-mono flex items-center gap-1.5">
                    <FileSpreadsheet className="h-4 w-4 text-indigo-600" /> Structured Technical Specifications
                  </h4>
                  <p className="text-[11px] text-slate-500 font-normal mt-0.5">
                    Maintain an accurate, crawlable tabular breakdown of technical dimensions, materials, and compliance standards.
                  </p>
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSpecPresetModal(true)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> Load Industry Presets
                  </button>
                  {specs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllSpecs}
                      className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs rounded-lg transition cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddSpecRow}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Spec Line
                  </button>
                </div>
              </div>

              {specs.length === 0 ? (
                <div className="text-center py-8 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50">
                  <FileSpreadsheet className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-700">No specifications added yet</p>
                  <p className="text-[11px] text-slate-400 mt-1 max-w-md mx-auto">
                    Add custom specification rows or load industry presets for Electronics, Apparel, Furniture, Beauty, or Food items.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplySpecPreset('electronics')}
                      className="px-2.5 py-1 text-xs font-mono font-bold bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      🖥️ Electronics
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplySpecPreset('apparel')}
                      className="px-2.5 py-1 text-xs font-mono font-bold bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      👔 Apparel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplySpecPreset('furniture')}
                      className="px-2.5 py-1 text-xs font-mono font-bold bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      🪑 Furniture
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {specs.map((sp, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-slate-50/60 p-2 rounded-xl border border-slate-200 hover:border-indigo-200 transition">
                      <span className="text-[10px] font-mono font-bold text-slate-400 w-6 text-center shrink-0">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={sp.label}
                        onChange={(e) => {
                          const updated = [...specs];
                          updated[idx].label = e.target.value;
                          setSpecs(updated);
                        }}
                        placeholder="Specification Name (e.g. Battery Life)"
                        className="w-1/3 h-10 px-3 rounded-lg border border-slate-300 text-xs font-bold bg-white focus:ring-2 focus:ring-indigo-500"
                      />
                      <input
                        type="text"
                        value={sp.value}
                        onChange={(e) => {
                          const updated = [...specs];
                          updated[idx].value = e.target.value;
                          setSpecs(updated);
                        }}
                        placeholder="Value / Detail (e.g. 5000 mAh Fast Charge)"
                        className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono bg-white focus:ring-2 focus:ring-indigo-500"
                      />
                      
                      {/* Row Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSpecRow(idx, 'up')}
                          className="p-1.5 text-slate-500 hover:text-slate-800 disabled:opacity-25 rounded hover:bg-slate-200 transition cursor-pointer"
                          title="Move row up"
                        >
                          <MoveUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === specs.length - 1}
                          onClick={() => handleMoveSpecRow(idx, 'down')}
                          className="p-1.5 text-slate-500 hover:text-slate-800 disabled:opacity-25 rounded hover:bg-slate-200 transition cursor-pointer"
                          title="Move row down"
                        >
                          <MoveDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateSpecRow(idx)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 rounded hover:bg-slate-200 transition cursor-pointer"
                          title="Duplicate row"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSpecRow(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition cursor-pointer"
                          title="Delete row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Modal: Image Inserter & Custom Image Layouts */}
        {showImageInsertModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <ImagePlus className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-bold text-sm text-slate-900">Upload & Embed Product Visual</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowImageInsertModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Source Tabs */}
              <div className="flex gap-2 border-b border-slate-100 pb-3">
                <button
                  type="button"
                  onClick={() => setImageInsertType('upload')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    imageInsertType === 'upload' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setImageInsertType('url')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    imageInsertType === 'url' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Direct URL
                </button>
                {images && images.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setImageInsertType('gallery')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      imageInsertType === 'gallery' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    From Product Gallery
                  </button>
                )}
              </div>

              {/* Tab 1: Upload File */}
              {imageInsertType === 'upload' && (
                <div className="space-y-3">
                  <label className="block p-6 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/20 hover:bg-indigo-50/40 text-center cursor-pointer transition">
                    <Upload className="h-8 w-8 text-indigo-500 mx-auto mb-2" />
                    <span className="text-xs font-bold text-indigo-900 block">Click or drag an image here to upload</span>
                    <span className="text-[11px] text-slate-400 mt-1 block">Supports PNG, JPG, WebP up to 10MB</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadImageFileForDescription(file);
                      }}
                    />
                  </label>
                  {imageInsertUrl && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3">
                      <img src={imageInsertUrl} alt="Preview" className="w-16 h-16 object-cover rounded-lg border border-slate-300" />
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-slate-800 block">Image Ready for Insertion</span>
                        <span className="text-[10px] text-slate-400 block truncate">{imageInsertUrl.slice(0, 50)}...</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Direct URL */}
              {imageInsertType === 'url' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1">Image URL</label>
                    <input
                      type="text"
                      value={imageInsertUrl}
                      onChange={(e) => setImageInsertUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/photo-..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono"
                    />
                  </div>
                  {imageInsertUrl && (
                    <div className="rounded-xl overflow-hidden aspect-video max-h-48 bg-slate-100 border border-slate-200">
                      <img src={imageInsertUrl} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Select from Gallery */}
              {imageInsertType === 'gallery' && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono">Select Uploaded Product Photo</label>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-48 overflow-y-auto p-1">
                    {images.filter(Boolean).map((imgUrl, i) => (
                      <div
                        key={i}
                        onClick={() => setImageInsertUrl(imgUrl)}
                        className={`relative aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition ${
                          imageInsertUrl === imgUrl ? 'border-indigo-600 ring-2 ring-indigo-200' : 'border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        <img src={imgUrl} alt={`Gallery ${i}`} className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Layout Choices */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono">Display Layout</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setImageInsertLayout('full')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                      imageInsertLayout === 'full' ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 font-bold' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="text-xs block font-bold">Full Banner</span>
                    <span className="text-[10px] text-slate-400 block font-light">Hero presentation</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageInsertLayout('split-left')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                      imageInsertLayout === 'split-left' ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 font-bold' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="text-xs block font-bold">Image Left</span>
                    <span className="text-[10px] text-slate-400 block font-light">Split copy right</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageInsertLayout('split-right')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                      imageInsertLayout === 'split-right' ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 font-bold' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="text-xs block font-bold">Image Right</span>
                    <span className="text-[10px] text-slate-400 block font-light">Split copy left</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageInsertLayout('center')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                      imageInsertLayout === 'center' ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 font-bold' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="text-xs block font-bold">Centered</span>
                    <span className="text-[10px] text-slate-400 block font-light">Medium graphic</span>
                  </button>
                </div>
              </div>

              {/* Alt & Caption */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1">Alt Text / Headline</label>
                  <input
                    type="text"
                    value={imageInsertAlt}
                    onChange={(e) => setImageInsertAlt(e.target.value)}
                    placeholder="e.g. Ergonomic Cushion Structure"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1">Caption / Subtext</label>
                  <input
                    type="text"
                    value={imageInsertCaption}
                    onChange={(e) => setImageInsertCaption(e.target.value)}
                    placeholder="e.g. Precision stitching designed for comfort."
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowImageInsertModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!imageInsertUrl}
                  onClick={() => handleInsertImageFromModal(imageInsertUrl, imageInsertAlt, imageInsertCaption, imageInsertLayout)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="h-4 w-4" /> Embed in Description
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Ready-to-use Design Block Templates */}
        {showLayoutTemplateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <LayoutTemplate className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-bold text-sm text-slate-900">1-Click Content Layout Blocks</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLayoutTemplateModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3">
                {/* Block 1 */}
                <div className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/10 transition flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                      🌟 Hero Spotlight Feature Banner
                    </span>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Dark-themed hero card with bold uppercase badge, main headline, and craftsmanship story narrative.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      insertIntoDescription(
                        `\n<div class="my-6 p-6 rounded-2xl bg-slate-900 text-white shadow-xl relative overflow-hidden">
  <span class="text-[10px] font-mono font-bold tracking-widest text-indigo-400 uppercase">SIGNATURE CRAFTSMANSHIP</span>
  <h3 class="text-xl font-bold mt-1 mb-2">Uncompromising Performance & Elegance</h3>
  <p class="text-xs text-slate-300 leading-relaxed font-light">Every component is precision-engineered from top-tier materials to deliver unparalleled longevity and flawless daily utility.</p>
</div>\n`,
                        '',
                        ''
                      );
                      setShowLayoutTemplateModal(false);
                    }}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shrink-0 cursor-pointer shadow-xs"
                  >
                    Insert Block
                  </button>
                </div>

                {/* Block 2 */}
                <div className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/10 transition flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                      ⚡ 3-Pillar Highlight Grid
                    </span>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Three responsive side-by-side cards highlighting speed, military-grade durability, and sustainability.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      insertIntoDescription(
                        `\n<div class="my-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
  <div class="p-4 rounded-xl border border-indigo-100 bg-white shadow-xs text-center">
    <div class="text-2xl mb-1">⚡</div>
    <h5 class="font-bold text-xs text-slate-900 uppercase tracking-tight">Ultra Fast</h5>
    <p class="text-[11px] text-slate-500 mt-1 font-light">Instant responsiveness and low-latency interaction.</p>
  </div>
  <div class="p-4 rounded-xl border border-indigo-100 bg-white shadow-xs text-center">
    <div class="text-2xl mb-1">🛡️</div>
    <h5 class="font-bold text-xs text-slate-900 uppercase tracking-tight">Military Grade</h5>
    <p class="text-[11px] text-slate-500 mt-1 font-light">Tested against extreme stress and continuous daily strain.</p>
  </div>
  <div class="p-4 rounded-xl border border-indigo-100 bg-white shadow-xs text-center">
    <div class="text-2xl mb-1">🌱</div>
    <h5 class="font-bold text-xs text-slate-900 uppercase tracking-tight">Sustainable</h5>
    <p class="text-[11px] text-slate-500 mt-1 font-light">Responsibly sourced materials crafted for longevity.</p>
  </div>
</div>\n`,
                        '',
                        ''
                      );
                      setShowLayoutTemplateModal(false);
                    }}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shrink-0 cursor-pointer shadow-xs"
                  >
                    Insert Block
                  </button>
                </div>

                {/* Block 3 */}
                <div className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/10 transition flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                      📦 Package Contents & Unboxing Box
                    </span>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Emerald-accented container itemizing all included accessories, chargers, and manuals.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      insertIntoDescription(
                        `\n<div class="my-6 p-5 rounded-xl border border-emerald-200 bg-emerald-50/40">
  <h4 class="font-bold text-xs text-emerald-900 uppercase tracking-wider font-mono flex items-center gap-1.5">📦 What's Inside The Box</h4>
  <ul class="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
    <li>• 1x Main Unit</li>
    <li>• 1x High-Speed Braided Cable</li>
    <li>• 1x Certificate of Authenticity</li>
    <li>• 1x User Manual & Quick Guide</li>
  </ul>
</div>\n`,
                        '',
                        ''
                      );
                      setShowLayoutTemplateModal(false);
                    }}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shrink-0 cursor-pointer shadow-xs"
                  >
                    Insert Block
                  </button>
                </div>

                {/* Block 4 */}
                <div className="p-4 rounded-xl border border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/10 transition flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                      🛡️ Official Warranty & Guarantee Callout
                    </span>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Prominent brand assurance callout guaranteeing customer satisfaction and genuine parts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      insertIntoDescription(
                        `\n<div class="my-6 p-4 rounded-xl border-l-4 border-indigo-600 bg-indigo-50/60 flex items-start gap-3">
  <div class="text-lg">🛡️</div>
  <div>
    <h5 class="font-bold text-xs text-indigo-950 uppercase font-mono">Official Veloce 1-Year Guarantee</h5>
    <p class="text-xs text-slate-600 mt-0.5 font-light">Backed by our comprehensive hassle-free replacement warranty and local East Africa support center.</p>
  </div>
</div>\n`,
                        '',
                        ''
                      );
                      setShowLayoutTemplateModal(false);
                    }}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg shrink-0 cursor-pointer shadow-xs"
                  >
                    Insert Block
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Visual Table Builder for Product Description */}
        {showTableBuilderModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
            onClick={() => setShowTableBuilderModal(false)}
          >
            <div
              className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 max-h-[92vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Table className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                      Visual Feature &amp; Specification Table Builder
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Build crisp two-column or multi-column feature tables with optional links like{' '}
                      <code className="font-mono text-[10px] bg-slate-100 dark:bg-slate-800 px-1 rounded">[Warranty Policy](/shipping-returns)</code>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTableBuilderModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Section Heading + Quick Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 uppercase font-mono mb-1">
                    Section Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={tableBuilderHeading}
                    onChange={(e) => setTableBuilderHeading(e.target.value)}
                    placeholder="e.g. Technical Specifications"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTableBuilderHeading('Technical Specifications');
                      setTableBuilderHeaders(['Feature', 'Specification']);
                      setTableBuilderRows([
                        ['Brand', brand?.trim() || ''],
                        ['Inputs', ''],
                        ['Outputs', ''],
                        ['Video / Resolution', ''],
                        ['Housing / Material', ''],
                        ['Colour', ''],
                        ['Warranty', "Manufacturer's warranty – see our [Warranty Policy](/shipping-returns)"],
                      ]);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    2-Col Tech Specs
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTableBuilderHeading('Feature Comparison');
                      setTableBuilderHeaders(['Feature', 'Specification', 'Notes']);
                      setTableBuilderRows([
                        ['', '', ''],
                        ['', '', ''],
                        ['', '', ''],
                      ]);
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    3-Col Comparison
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTableBulkPaste((p) => !p)}
                    className="px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 cursor-pointer"
                  >
                    {showTableBulkPaste ? 'Hide Quick Paste' : 'Quick Paste Lines'}
                  </button>
                </div>
              </div>

              {showTableBulkPaste && (
                <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/30 space-y-2">
                  <label className="block text-[11px] font-medium text-indigo-900 dark:text-indigo-200">
                    Paste one item per line (<code className="font-mono">Feature: Value</code>, <code className="font-mono">Feature | Value</code>, or tab-separated):
                  </label>
                  <textarea
                    rows={4}
                    value={tableBuilderBulkInput}
                    onChange={(e) => setTableBuilderBulkInput(e.target.value)}
                    placeholder={`Brand: Vention\nInputs: 1 × HDMI\nOutputs: 2 × HDMI\nVideo: 4K@30Hz\nHousing: Aluminium alloy\nColour: Gold\nWarranty: Manufacturer's warranty – see our [Warranty Policy](/shipping-returns)`}
                    className="w-full p-2.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleImportTableBulkRows}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
                    >
                      Populate Table Rows
                    </button>
                  </div>
                </div>
              )}

              {/* Editable Spreadsheet Grid */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto bg-white dark:bg-slate-950">
                <table className="w-full border-collapse text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      {tableBuilderHeaders.map((hdr, colIdx) => (
                        <th key={colIdx} className="p-2 border-r border-slate-200 dark:border-slate-800 min-w-[160px]">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={hdr}
                              onChange={(e) => {
                                const next = [...tableBuilderHeaders];
                                next[colIdx] = e.target.value;
                                setTableBuilderHeaders(next);
                              }}
                              placeholder={`Header ${colIdx + 1}`}
                              className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-800 dark:text-slate-100 text-center"
                            />
                            {tableBuilderHeaders.length > 2 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setTableBuilderHeaders(tableBuilderHeaders.filter((_, i) => i !== colIdx));
                                  setTableBuilderRows(tableBuilderRows.map((r) => r.filter((_, i) => i !== colIdx)));
                                }}
                                title="Remove column"
                                className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer shrink-0"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                      <th className="p-2 w-24 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            if (tableBuilderHeaders.length >= 5) return;
                            setTableBuilderHeaders([...tableBuilderHeaders, `Column ${tableBuilderHeaders.length + 1}`]);
                            setTableBuilderRows(tableBuilderRows.map((r) => [...r, '']));
                          }}
                          disabled={tableBuilderHeaders.length >= 5}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-200/80 dark:bg-slate-800 hover:bg-indigo-100 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" /> Col
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {tableBuilderRows.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        {tableBuilderHeaders.map((_, colIdx) => (
                          <td key={colIdx} className="p-2 border-r border-slate-200 dark:border-slate-800">
                            <input
                              type="text"
                              value={row[colIdx] || ''}
                              onChange={(e) => {
                                const next = tableBuilderRows.map((r, rI) =>
                                  rI === rowIdx
                                    ? Array.from({ length: tableBuilderHeaders.length }, (__, cI) =>
                                        cI === colIdx ? e.target.value : (r[cI] || '')
                                      )
                                    : r
                                );
                                setTableBuilderRows(next);
                              }}
                              placeholder={colIdx === 0 ? 'e.g. Inputs' : 'e.g. 1 × HDMI'}
                              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                            />
                          </td>
                        ))}
                        <td className="p-2 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (rowIdx === 0) return;
                                const next = [...tableBuilderRows];
                                [next[rowIdx - 1], next[rowIdx]] = [next[rowIdx], next[rowIdx - 1]];
                                setTableBuilderRows(next);
                              }}
                              disabled={rowIdx === 0}
                              title="Move Up"
                              className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (rowIdx === tableBuilderRows.length - 1) return;
                                const next = [...tableBuilderRows];
                                [next[rowIdx + 1], next[rowIdx]] = [next[rowIdx], next[rowIdx + 1]];
                                setTableBuilderRows(next);
                              }}
                              disabled={rowIdx === tableBuilderRows.length - 1}
                              title="Move Down"
                              className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (tableBuilderRows.length <= 1) {
                                  setTableBuilderRows([tableBuilderHeaders.map(() => '')]);
                                } else {
                                  setTableBuilderRows(tableBuilderRows.filter((_, i) => i !== rowIdx));
                                }
                              }}
                              title="Delete Row"
                              className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setTableBuilderRows([...tableBuilderRows, tableBuilderHeaders.map(() => '')])}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-indigo-600" /> Add Row
                </button>
                <span className="text-[11px] font-mono text-slate-400">
                  {tableBuilderRows.filter((r) => r.some((c) => c.trim())).length} populated row(s)
                </span>
              </div>

              {/* Live Customer Preview */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4">
                <div className="text-[10px] uppercase font-mono font-medium text-slate-400 mb-2 flex items-center gap-1">
                  <Eye className="h-3 w-3" /> Live Customer Preview
                </div>
                <div
                  className="w-full max-w-full product-detailed-description"
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(
                      formatRichDescription(
                        buildMarkdownFromTableBuilder() || 'Fill in at least one row above to preview your table.'
                      )
                    ),
                  }}
                />
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowTableBuilderModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!buildMarkdownFromTableBuilder()}
                  onClick={() => {
                    const md = buildMarkdownFromTableBuilder();
                    if (!md) return;
                    insertIntoDescription(md, '', '');
                    setShowTableBuilderModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-medium shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="h-4 w-4" /> Insert Table into Description
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Hyperlink Inserter */}
        {showLinkModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <LinkIcon className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-bold text-sm text-slate-900">Insert Hyperlink</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1">Link Display Text</label>
                  <input
                    type="text"
                    value={linkModalText}
                    onChange={(e) => setLinkModalText(e.target.value)}
                    placeholder="e.g. View Technical Certificate"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1">Destination URL</label>
                  <input
                    type="text"
                    value={linkModalUrl}
                    onChange={(e) => setLinkModalUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowLinkModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!linkModalUrl}
                  onClick={() => {
                    const text = linkModalText.trim() || 'Link';
                    insertIntoDescription(`[${text}](${linkModalUrl.trim()})`, '', '');
                    setShowLinkModal(false);
                    setLinkModalText('');
                    setLinkModalUrl('');
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
                >
                  Insert Link
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Specification Industry Presets */}
        {showSpecPresetModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-indigo-600" />
                  <h3 className="font-bold text-sm text-slate-900">Industry Technical Specification Templates</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSpecPresetModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-xs text-slate-500">
                Choose a pre-filled specification template tailored to your product category. You can edit, add, or remove rows anytime.
              </p>

              <div className="space-y-2.5">
                <div
                  onClick={() => handleApplySpecPreset('electronics')}
                  className="p-4 rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50/50 hover:bg-indigo-50/20 transition cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      🖥️ Electronics & Smart Hardware
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Includes Display, Processor, RAM/Storage, Battery, Connectivity, Weight & Warranty.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-indigo-600">Apply Template &rarr;</span>
                </div>

                <div
                  onClick={() => handleApplySpecPreset('apparel')}
                  className="p-4 rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50/50 hover:bg-indigo-50/20 transition cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      👔 Apparel, Footwear & Fashion
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Includes Composition, Fit Type, Fabric Weight (GSM), Origin, Wash Care & Stitching.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-indigo-600">Apply Template &rarr;</span>
                </div>

                <div
                  onClick={() => handleApplySpecPreset('furniture')}
                  className="p-4 rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50/50 hover:bg-indigo-50/20 transition cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      🪑 Furniture & Workspace Objects
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Includes Dimensions, Primary Wood/Metal, Weight Capacity, Assembly Time & Surface Finish.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-indigo-600">Apply Template &rarr;</span>
                </div>

                <div
                  onClick={() => handleApplySpecPreset('beauty')}
                  className="p-4 rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50/50 hover:bg-indigo-50/20 transition cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      💄 Beauty, Fragrance & Skincare
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Includes Net Volume, Scent Profile, Formulation, Dermatological Testing & Shelf Life.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-indigo-600">Apply Template &rarr;</span>
                </div>

                <div
                  onClick={() => handleApplySpecPreset('food')}
                  className="p-4 rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50/50 hover:bg-indigo-50/20 transition cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <h5 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      ☕ Food, Gourmet & Beverages
                    </h5>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Includes Net Weight, Flavor Notes, Geographic Origin, Fair Trade Certification & Expiry.
                    </p>
                  </div>
                  <span className="text-xs font-bold text-indigo-600">Apply Template &rarr;</span>
                </div>
              </div>
            </div>
          </div>
        )}
<section id="section-media" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24">
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ImageIcon className="h-5 w-5 text-indigo-600" /> Rich Media & Image Gallery
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Drag-and-drop image upload, automatic client-side compression, storefront quality checks, 360° product spin set, and video previews.
                </p>
              </div>
              
            </div>

            {/* Notice Banner */}
            {mediaNotice && (
              <div
                className={`p-3.5 rounded-xl text-xs font-medium flex items-center justify-between border ${
                  mediaNotice.type === 'success'
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                    : mediaNotice.type === 'warning'
                    ? 'bg-amber-50 text-amber-900 border-amber-200'
                    : 'bg-indigo-50 text-indigo-900 border-indigo-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {mediaNotice.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : mediaNotice.type === 'warning' ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  ) : (
                    <Info className="h-4 w-4 text-indigo-600 shrink-0" />
                  )}
                  <span>{mediaNotice.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMediaNotice(null)}
                  className="p-1 rounded-lg hover:bg-black/5 cursor-pointer text-slate-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* DRAG AND DROP MULTI-IMAGE DROPZONE */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDropzoneActive(true);
              }}
              onDragLeave={() => setIsDropzoneActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDropzoneActive(false);
                if (e.dataTransfer.files) {
                  handleBatchImageUpload(e.dataTransfer.files);
                }
              }}
              className={`p-8 rounded-2xl border-2 border-dashed transition text-center relative overflow-hidden ${
                isDropzoneActive
                  ? 'border-indigo-500 bg-indigo-50/60 ring-4 ring-indigo-500/10'
                  : 'border-slate-300 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-400'
              }`}
            >
              <input
                ref={galleryFileInputRef}
                type="file"
                multiple
                accept="image/*,.heic,.heif,.png,.jpg,.jpeg,.webp,.gif,.svg"
                onChange={(e) => e.target.files && handleBatchImageUpload(e.target.files)}
                className="hidden"
              />

              <div className="max-w-md mx-auto space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto shadow-xs">
                  {isProcessingImages ? (
                    <RefreshCw className="h-6 w-6 animate-spin text-indigo-600" />
                  ) : (
                    <Upload className="h-6 w-6" />
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    {isDropzoneActive ? 'Drop Images Here to Upload' : 'Drag & Drop Product Images Here'}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Select multiple high-res files from your device or drop them directly.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsMediaLibraryOpen(true)}
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon className="h-4 w-4" /> Select from Media Library
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryFileInputRef.current?.click()}
                    disabled={isProcessingImages}
                    className="px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-medium text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" /> Browse Local Images
                  </button>
                </div>

                {/* Feature Tags */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-[10px] font-mono text-slate-500">
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">✨ Canvas Compressed</span>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">📐 Min 600x600px Check</span>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">🔄 Drag to Reorder</span>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200">📸 Max 10 Photos</span>
                </div>
              </div>
            </div>

            {/* Add Image via URL */}
            <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
              <label className="block text-xs font-medium text-slate-700 uppercase font-mono">
                Or Import via Image URL / Web CDN
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={newImageUrlInput}
                  onChange={(e) => setNewImageUrlInput(e.target.value)}
                  placeholder="https://images.unsplash.com/photo-... or CDN URL"
                  className="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddImageFromUrl}
                  className="px-4 h-10 bg-slate-800 hover:bg-slate-900 text-white font-medium text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Add URL
                </button>
              </div>
            </div>

            {/* GALLERY GRID WITH DRAG-TO-REORDER */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-medium text-slate-800 uppercase font-mono flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-indigo-600" /> Catalog Image Gallery ({images.length}/10)
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMediaLibraryOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-medium transition-colors cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5" /> Media Library
                  </button>
                  {images.length > 0 && (
                    <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">
                      Drag items or use arrow controls to reorder cover priority
                    </span>
                  )}
                </div>
              </div>

              {images.length === 0 ? (
                <div className="p-8 text-center border border-slate-200 rounded-2xl bg-white flex flex-col items-center">
                  <ImageIcon className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                  <h4 className="text-xs font-medium text-slate-600">No Product Images Added Yet</h4>
                  <p className="text-[11px] text-slate-400 mt-1 mb-3">At least 1 product image is required before publishing.</p>
                  <button
                    type="button"
                    onClick={() => setIsMediaLibraryOpen(true)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5" /> Open Media Library
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {images.map((imgUrl, idx) => {
                    const isPrimary = primaryImageIndex === idx;
                    const meta = imagesMeta[imgUrl];
                    const warnings = meta?.warnings || [];

                    return (
                      <div
                        key={idx}
                        draggable
                        onDragStart={() => setDraggedIndex(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (draggedIndex !== null && draggedIndex !== idx) {
                            handleMoveImage(draggedIndex, idx);
                            setDraggedIndex(null);
                          }
                        }}
                        className={`p-3.5 rounded-2xl border transition flex flex-col gap-3 relative group ${
                          isPrimary
                            ? 'border-indigo-500 bg-indigo-50/20 ring-2 ring-indigo-500/20 shadow-xs'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        {/* Drag Handle & Primary Badge Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="cursor-grab active:cursor-grabbing p-1 hover:bg-slate-100 rounded-md text-slate-400">
                              <GripVertical className="h-4 w-4" />
                            </span>
                            <span className="text-[10px] font-medium font-mono text-slate-500">
                              #{idx + 1} {isPrimary ? '• Cover' : ''}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            {/* Reorder Left/Right Arrow Controls */}
                            <button
                              type="button"
                              onClick={() => handleMoveImage(idx, idx - 1)}
                              disabled={idx === 0}
                              className="p-1 rounded-md hover:bg-slate-100 text-slate-500 disabled:opacity-20 cursor-pointer"
                              title="Move Left"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveImage(idx, idx + 1)}
                              disabled={idx === images.length - 1}
                              className="p-1 rounded-md hover:bg-slate-100 text-slate-500 disabled:opacity-20 cursor-pointer"
                              title="Move Right"
                            >
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(idx)}
                              className="p-1 rounded-md hover:bg-rose-100 text-rose-600 transition cursor-pointer ml-1"
                              title="Delete Image"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Image Preview Canvas */}
                        <div className="relative aspect-video rounded-xl bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] overflow-hidden border border-slate-200">
                          <img src={imgUrl} alt={`Product view ${idx + 1}`} className="w-full h-full object-contain" />

                          {isPrimary && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-indigo-600 text-white font-medium text-[9px] uppercase tracking-wider font-mono shadow-md">
                              Primary Cover
                            </span>
                          )}

                          {meta?.isCompressed && (
                            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-slate-900 text-emerald-300 text-[9px] font-mono font-medium">
                              Compressed ({meta.compressedSizeKb} KB)
                            </span>
                          )}

                          {meta?.isTransparent && (
                            <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-indigo-900/90 text-indigo-200 text-[9px] font-mono font-medium flex items-center gap-1 backdrop-blur-xs">
                              Transparent PNG
                            </span>
                          )}
                        </div>

                        {/* Image Metadata Badges */}
                        {meta && (
                          <div className="flex flex-wrap items-center justify-between text-[10px] font-mono text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-150">
                            <span>Dimensions: {meta.width}×{meta.height}px</span>
                            <span>Ratio: {meta.aspectRatio}:1</span>
                          </div>
                        )}

                        {/* Storefront Quality Warnings */}
                        {warnings.length > 0 && (
                          <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[10px] space-y-1">
                            <div className="font-medium flex items-center gap-1 text-amber-800">
                              <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
                              <span>Storefront Quality Warning:</span>
                            </div>
                            <ul className="list-disc list-inside space-y-0.5 pl-0.5">
                              {warnings.map((w, wIdx) => (
                                <li key={wIdx}>{w}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Primary Image Toggle Button */}
                        {!isPrimary && (
                          <button
                            type="button"
                            onClick={() => setPrimaryImageIndex(idx)}
                            className="w-full py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/50 hover:bg-indigo-600 hover:text-white text-indigo-700 font-medium text-xs transition cursor-pointer flex items-center justify-center gap-1"
                          >
                            <Sparkles className="h-3.5 w-3.5" /> Set as Primary Cover
                          </button>
                        )}

                        {/* Alt Text input */}
                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 uppercase font-mono mb-1">
                            Accessibility & SEO Alt Text <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={imageAltTexts[idx] || ''}
                            onChange={(e) =>
                              setImageAltTexts({ ...imageAltTexts, [idx]: e.target.value })
                            }
                            placeholder="Describe item angle for SEO..."
                            className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* SHORT PRODUCT VIDEO SECTION */}
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-100 text-indigo-600">
                    <Video className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 uppercase font-mono">Short Product Video (Optional)</h4>
                    <p className="text-[11px] text-slate-500">Provide a product showcase video link or upload a short MP4 file.</p>
                  </div>
                </div>
                <input
                  ref={videoFileInputRef}
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={(e) => e.target.files?.[0] && handleVideoFileUpload(e.target.files[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => videoFileInputRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
                >
                  <FileVideo className="h-3.5 w-3.5 text-indigo-600" /> Upload Video File
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or direct MP4 URL"
                  className="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                />
                {videoUrl && (
                  <button
                    type="button"
                    onClick={() => setVideoUrl('')}
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-600 cursor-pointer"
                    title="Remove Video"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Video Player Preview */}
              {videoUrl && (
                <div className="rounded-2xl bg-black overflow-hidden border border-slate-300 aspect-video max-w-xl mx-auto relative group">
                  {videoUrl.startsWith('data:') || videoUrl.startsWith('blob:') || videoUrl.endsWith('.mp4') || videoUrl.endsWith('.webm') ? (
                    <video controls src={videoUrl} className="w-full h-full object-contain" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white p-6 text-center space-y-2">
                      <Film className="h-10 w-10 text-indigo-400" />
                      <p className="text-xs font-bold font-mono">External Video Stream Attached</p>
                      <p className="text-[11px] text-slate-400 truncate max-w-md">{videoUrl}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 360° INTERACTIVE PRODUCT SPIN SET */}
            <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-100 text-indigo-600">
                    <RotateCw className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 uppercase font-mono">360° Interactive Product Spin Set</h4>
                    <p className="text-[11px] text-slate-500">Upload 8 to 36 frame images in sequential angle order for interactive 360° rotating view.</p>
                  </div>
                </div>

                <input
                  ref={spin360FileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => e.target.files && handleBatch360Upload(e.target.files)}
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => spin360FileInputRef.current?.click()}
                    disabled={isProcessingImages}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add 360° Frames
                  </button>
                  {images360.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setImages360([]);
                        setIsAutoSpinning(false);
                      }}
                      className="px-3 py-1.5 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 font-bold text-xs cursor-pointer"
                    >
                      Clear Frames
                    </button>
                  )}
                </div>
              </div>

              {/* 360 Spin Viewer Widget */}
              {images360.length === 0 ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIs360DropzoneActive(true);
                  }}
                  onDragLeave={() => setIs360DropzoneActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIs360DropzoneActive(false);
                    if (e.dataTransfer.files) {
                      handleBatch360Upload(e.dataTransfer.files);
                    }
                  }}
                  className={`p-6 text-center border-2 border-dashed rounded-xl transition ${
                    is360DropzoneActive ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <RotateCw className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <h5 className="text-xs font-bold text-slate-700">No 360° Spin Sequence Loaded</h5>
                  <p className="text-[11px] text-slate-400 mt-1">Drag and drop a series of sequential photo frames here (e.g. 12 or 24 angles).</p>
                </div>
              ) : (
                <div className="space-y-4 max-w-lg mx-auto bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div className="relative aspect-square max-w-xs mx-auto rounded-xl bg-white border border-slate-200 overflow-hidden shadow-xs">
                    <img
                      src={images360[spin360Index]}
                      alt={`360 spin frame ${spin360Index + 1}`}
                      className="w-full h-full object-cover select-none"
                    />
                    <div className="absolute top-2 left-2 px-2 py-1 rounded-md bg-slate-900/80 text-white text-[10px] font-mono font-bold">
                      Frame {spin360Index + 1} / {images360.length}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono text-slate-600">
                      <span>Rotation Angle: {Math.round((spin360Index / images360.length) * 360)}°</span>
                      <button
                        type="button"
                        onClick={() => setIsAutoSpinning(!isAutoSpinning)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                          isAutoSpinning ? 'bg-rose-500 text-white' : 'bg-indigo-600 text-white'
                        }`}
                      >
                        {isAutoSpinning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        <span>{isAutoSpinning ? 'Pause Rotation' : 'Auto Rotate 360°'}</span>
                      </button>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={images360.length - 1}
                      value={spin360Index}
                      onChange={(e) => setSpin360Index(Number(e.target.value))}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
<section id="section-pricing" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24">
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-indigo-600" /> Pricing, Discounts & Taxes
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Configure base selling price, scheduled promotional sales, cost price & tax classes.
                </p>
              </div>
              
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Cost Price (Required - Comes First to calculate profit, markup & margin) */}
              <div>
                <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                  Cost Price ({currency}) <span className="text-rose-500">*</span> {role === 'catalog_editor' && '(Restricted Role)'}
                </label>
                {role === 'catalog_editor' ? (
                  <div className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-100 text-xs font-mono text-slate-400 flex items-center justify-between">
                    <span>•••••• Locked</span>
                    <ShieldAlert className="h-4 w-4 text-slate-400" />
                  </div>
                ) : (
                  <input
                    type="number"
                    required
                    min={1}
                    value={costPrice ?? ''}
                    onBlur={() => setTouched((prev) => ({ ...prev, costPrice: true }))}
                    onChange={(e) => setCostPrice(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="e.g. 2500"
                    className={`w-full h-11 px-3.5 rounded-xl border text-sm font-mono font-medium focus:outline-hidden focus:ring-2 transition ${
                      (touched.costPrice && (costPrice === '' || costPrice === undefined || costPrice === null || Number(costPrice) <= 0)) ||
                      (costPrice !== '' && Number(costPrice) > 0 && basePrice > 0 && Number(costPrice) > basePrice)
                        ? 'border-rose-400 bg-rose-50/40 text-rose-900 focus:ring-rose-500'
                        : 'border-slate-300 text-slate-900 focus:ring-indigo-500'
                    }`}
                  />
                )}
                {touched.costPrice && (costPrice === '' || costPrice === undefined || costPrice === null || Number(costPrice) <= 0) ? (
                  <span className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> Cost price is required and must be greater than 0 {currency}.
                  </span>
                ) : costPrice !== '' && Number(costPrice) > 0 && basePrice > 0 && Number(costPrice) > basePrice ? (
                  <span className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> Cost Price cannot exceed Base Selling Price ({currency} {basePrice.toLocaleString()}).
                  </span>
                ) : (
                  <span className="block text-[10px] text-slate-400 mt-1">Acquisition or production unit cost.</span>
                )}
              </div>

              {/* Base Price (Selling Price) */}
              <div>
                <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                  Base Selling Price ({currency}) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={costPrice !== '' && Number(costPrice) > 0 ? Number(costPrice) : 1}
                  value={basePrice ?? ''}
                  onBlur={() => setTouched((prev) => ({ ...prev, basePrice: true }))}
                  onChange={(e) => setBasePrice(Number(e.target.value))}
                  placeholder="e.g. 45000"
                  className={`w-full h-11 px-3.5 rounded-xl border text-sm font-mono font-medium focus:outline-hidden focus:ring-2 transition ${
                    (costPrice !== '' && Number(costPrice) > 0 && basePrice > 0 && basePrice < Number(costPrice)) ||
                    (touched.basePrice && (!basePrice || basePrice <= 0))
                      ? 'border-rose-400 bg-rose-50/40 text-rose-900 focus:ring-rose-500'
                      : 'border-slate-300 text-slate-900 focus:ring-indigo-500'
                  }`}
                />
                {costPrice !== '' && Number(costPrice) > 0 && basePrice > 0 && basePrice < Number(costPrice) ? (
                  <span className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> Base Selling Price ({currency} {basePrice.toLocaleString()}) cannot be lower than Cost Price ({currency} {Number(costPrice).toLocaleString()}).
                  </span>
                ) : touched.basePrice && (!basePrice || basePrice <= 0) ? (
                  <span className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> Base selling price must be greater than 0 {currency}.
                  </span>
                ) : (
                  <span className="block text-[10px] text-slate-400 mt-1">Standard retail listing price tag. Must be at least equal to or higher than Cost Price.</span>
                )}
              </div>

              {/* Sale Price */}
              <div>
                <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                  Sale / Promo Price ({currency})
                </label>
                <input
                  type="number"
                  value={salePrice ?? ''}
                  onChange={(e) => setSalePrice(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="Leave empty if no sale"
                  className={`w-full h-11 px-3.5 rounded-xl border text-sm font-mono font-medium focus:outline-hidden focus:ring-2 transition ${
                    salePrice !== '' && Number(salePrice) > 0 && costPrice !== '' && Number(costPrice) > 0 && Number(salePrice) < Number(costPrice)
                      ? 'border-rose-400 bg-rose-50/40 text-rose-900 focus:ring-rose-500'
                      : 'border-slate-300 text-emerald-700 focus:ring-indigo-500'
                  }`}
                />
                {salePrice !== '' && Number(salePrice) > 0 && costPrice !== '' && Number(costPrice) > 0 && Number(salePrice) < Number(costPrice) ? (
                  <span className="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> Sale price ({currency} {Number(salePrice).toLocaleString()}) cannot be lower than Cost Price ({currency} {Number(costPrice).toLocaleString()}).
                  </span>
                ) : (
                  <span className="block text-[10px] text-slate-400 mt-1">Discounted promo price tag.</span>
                )}
              </div>

              {/* Real-Time Profit Preview */}
              <div>
                <label className="block text-xs font-medium text-indigo-900 uppercase font-mono mb-1.5 flex items-center justify-between">
                  <span>Profit Preview</span>
                  <span className="text-[10px] text-indigo-600 font-medium font-sans">Live Margin</span>
                </label>
                {(() => {
                  const cost = costPrice !== '' ? Number(costPrice) : 0;
                  const sell = salePrice !== '' ? Number(salePrice) : (basePrice || 0);
                  const taxRates: Record<string, number> = { standard: 0.16, zero_rated: 0, exempt: 0 };
                  const rate = taxRates[taxClass] ?? 0;
                  const vatAmount = sell * (rate / (1 + rate));
                  const netProfit = (sell - vatAmount) - cost;
                  const netMarginPercent = sell > 0 ? (netProfit / sell) * 100 : 0;
                  const isPositive = netProfit >= 0;

                  return (
                    <div className={`w-full h-11 px-3.5 rounded-xl border flex items-center justify-between font-mono shadow-3xs ${
                      cost <= 0
                        ? 'bg-slate-100 border-slate-200 text-slate-400'
                        : isPositive
                          ? 'bg-emerald-50 border-emerald-300/80 text-emerald-950'
                          : 'bg-rose-50 border-rose-300/80 text-rose-950'
                    }`}>
                      {cost <= 0 ? (
                        <span className="text-xs text-slate-400 italic font-sans">Enter cost & price</span>
                      ) : (
                        <>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-medium font-sans">Net Profit</span>
                            <span className={`text-xs font-medium truncate ${isPositive ? 'text-emerald-700' : 'text-rose-600'}`}>
                              KSh {netProfit.toLocaleString('en-KE', { maximumFractionDigits: 0 })}
                            </span>
                          </div>
                          <div className="text-right flex flex-col shrink-0">
                            <span className="text-[9px] uppercase tracking-wider text-slate-500 font-medium font-sans">Margin</span>
                            <span className={`text-xs font-medium ${isPositive ? 'text-emerald-700' : 'text-rose-600'}`}>
                              {netMarginPercent.toFixed(1)}%
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
                <span className="block text-[10px] text-slate-400 mt-1">Calculated automatically as you type.</span>
              </div>
            </div>

            {/* Sale Schedule Dates */}
            {salePrice !== '' && (
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-emerald-950 uppercase font-mono mb-1.5">
                    Sale Start Date & Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={saleStartAt}
                    onChange={(e) => setSaleStartAt(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-emerald-300 bg-white text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-950 uppercase font-mono mb-1.5">
                    Sale End Date & Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={saleEndAt}
                    onChange={(e) => setSaleEndAt(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-emerald-300 bg-white text-xs font-mono"
                  />
                </div>
              </div>
            )}

            {/* Supplier Sourcing & Consignment Link (Requirement) */}
            <div className="bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-400">
                    <Truck className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase font-mono tracking-wider flex items-center gap-2">
                      Supplier & Consignment Sourcing
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                      Link this product to a registered supplier to automate goods received notes (GRN), consignment payables, and profitability reports.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowQuickAddSupplierModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-bold border border-indigo-200 dark:border-indigo-800 transition cursor-pointer self-start sm:self-auto shrink-0 shadow-2xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Quick Add Supplier
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Supplier Selection */}
                <div className="lg:col-span-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 uppercase font-mono mb-1.5">
                    Source Supplier
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => handleSupplierChange(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="">Direct In-House / Manufactured In-House</option>
                    {suppliersList.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.name}
                        {sup.company_name ? ` (${sup.company_name})` : (sup.code ? ` [${sup.code}]` : '')}
                        {sup.payment_terms ? ` — ${sup.payment_terms}` : ' — Consignment Sale'}
                      </option>
                    ))}
                  </select>
                  <span className="block text-[10px] text-slate-400 mt-1">
                    {supplierId ? 'Linked to supplier for consignment and debt calculation.' : 'No external supplier linked.'}
                  </span>
                </div>

                {/* Supplier SKU */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 uppercase font-mono mb-1.5 flex items-center justify-between">
                    <span>Supplier SKU / Part #</span>
                    {selectedSupplier && (
                      <button
                        type="button"
                        onClick={() => {
                          const categoryName = activeCategories.find((c) => c.id === categoryId)?.name || initialProduct?.category || 'GEN';
                          const prodSkuPart = sku.trim() || generateSku(categoryName, title || 'PROD');
                          const supCode = selectedSupplier?.code || 'SUP';
                          setSupplierSku(`${supCode}-${prodSkuPart}`);
                        }}
                        className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-sans font-medium cursor-pointer"
                      >
                        Auto-Gen
                      </button>
                    )}
                  </label>
                  <input
                    type="text"
                    disabled={!supplierId}
                    value={supplierSku}
                    onChange={(e) => setSupplierSku(e.target.value)}
                    placeholder={supplierId ? 'e.g. SUP-NRB-01-BLZ' : 'Select supplier first'}
                    className={`w-full h-11 px-3.5 rounded-xl border text-xs font-mono font-medium transition ${
                      !supplierId
                        ? 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500'
                    }`}
                  />
                  <span className="block text-[10px] text-slate-400 mt-1">Supplier's internal product reference code.</span>
                </div>

                {/* Agreed Cost & Lead Time */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 uppercase font-mono mb-1.5">
                      Agreed Cost ({currency})
                    </label>
                    <input
                      type="number"
                      disabled={!supplierId}
                      min={0}
                      value={agreedCostPrice ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? '' : Number(e.target.value);
                        setAgreedCostPrice(val);
                        if (val !== '') {
                          setCostPrice(val);
                        }
                      }}
                      placeholder="e.g. 2500"
                      className={`w-full h-11 px-3.5 rounded-xl border text-xs font-mono font-medium transition ${
                        !supplierId
                          ? 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500'
                      }`}
                    />
                    <span className="block text-[10px] text-slate-400 mt-1">Contract unit cost.</span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 uppercase font-mono mb-1.5">
                      Lead Time
                    </label>
                    <input
                      type="number"
                      disabled={!supplierId}
                      min={1}
                      max={90}
                      value={leadTimeDays}
                      onChange={(e) => setLeadTimeDays(Math.max(1, Number(e.target.value)))}
                      className={`w-full h-11 px-3.5 rounded-xl border text-xs font-mono font-medium transition ${
                        !supplierId
                          ? 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500'
                      }`}
                    />
                    <span className="block text-[10px] text-slate-400 mt-1">Days to restock.</span>
                  </div>
                </div>
              </div>

              {/* Selected Supplier Info Card */}
              {selectedSupplier && (
                <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs">
                      {selectedSupplier.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{selectedSupplier.name}</span>
                        {selectedSupplier.company_name && (
                          <span className="text-slate-500 dark:text-slate-400 font-medium">({selectedSupplier.company_name})</span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 font-mono text-[10px] font-bold">
                          {selectedSupplier.code}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        <span>Terms: <strong className="text-indigo-700 dark:text-indigo-300 font-semibold">{selectedSupplier.payment_terms}</strong></span>
                        {selectedSupplier.phone && <span>Tel: {selectedSupplier.phone}</span>}
                        {selectedSupplier.mpesa_number && <span>M-PESA: {selectedSupplier.mpesa_number}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Consignment Linked
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Product-Level Tax Classification (Requirement 6.1) */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 uppercase font-mono flex items-center gap-2">
                  🛡️ Product-Level Tax Classification (KRA Compliant)
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  Tax rate applied per line-item in mixed carts
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                    Tax Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={taxStatus}
                    onChange={(e) => {
                      const newStatus = e.target.value as TaxStatus;
                      setTaxStatus(newStatus);
                      if (newStatus === 'zero_rated') {
                        setTaxClass('zero_rated');
                        setTaxRate(0);
                      } else if (newStatus === 'exempt') {
                        setTaxClass('exempt');
                        setTaxRate(0);
                      } else {
                        setTaxClass('standard');
                        setTaxRate(16);
                      }
                    }}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-bold bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    <option value="taxable">Taxable (Standard/Reduced Tax Owed)</option>
                    <option value="zero_rated">Zero-Rated (0% VAT - Exports/Essential)</option>
                    <option value="exempt">Tax Exempt (No Tax Owed)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                    Tax Class Rule Set
                  </label>
                  <select
                    value={taxClass}
                    onChange={(e) => {
                      const selectedId = e.target.value;
                      setTaxClass(selectedId);
                      const config = getTaxClassConfig(selectedId);
                      setTaxStatus(config.status);
                      setTaxRate(config.ratePercent);
                    }}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-bold bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                  >
                    {DEFAULT_TAX_CLASSES.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {tc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                    Tax Rate (%)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={`${taxRate}% VAT ${taxStatus === 'zero_rated' ? '(Zero-Rated)' : taxStatus === 'exempt' ? '(Exempt)' : ''}`}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-100 text-xs font-mono font-bold text-slate-700 cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            {/* Financial Analysis & Margin Projections Card */}
            {(() => {
              const cost = costPrice !== '' ? Number(costPrice) : 0;
              const sell = salePrice !== '' ? Number(salePrice) : (basePrice || 0);
              const grossProfit = sell - cost;
              const markupPercent = cost > 0 ? ((sell - cost) / cost) * 100 : 0;
              const grossMarginPercent = sell > 0 ? ((sell - cost) / sell) * 100 : 0;

              const rate = taxStatus === 'taxable' ? taxRate / 100 : 0;
              const vatAmount = sell * (rate / (1 + rate));
              const sellExclTax = sell - vatAmount;
              const netProfit = sellExclTax - cost;
              const netMarginPercent = sell > 0 ? (netProfit / sell) * 100 : 0;

              return (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 font-sans text-left space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-black font-mono text-indigo-900 uppercase tracking-wider flex items-center gap-2">
                      💸 Financial Analysis & Margin Projections (After Tax)
                    </span>
                    <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                      {taxStatus === 'taxable' ? `${taxRate}% VAT Tax Included` : taxStatus === 'zero_rated' ? '0% Zero-Rated Tax' : 'Tax Exempt'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-2xs">
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Cost Price</span>
                      <span className={`text-xs font-bold block mt-0.5 font-mono ${cost > 0 ? 'text-slate-900' : 'text-slate-400'}`}>
                        {cost > 0 ? `KSh ${cost.toLocaleString('en-KE')}` : 'Not set'}
                      </span>
                    </div>

                    <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-2xs">
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Selling Price</span>
                      <span className="text-xs font-bold block mt-0.5 text-slate-900 font-mono">
                        KSh {sell.toLocaleString('en-KE')}
                      </span>
                    </div>

                    <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-2xs">
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Gross Profit</span>
                      <span className={`text-xs font-bold block mt-0.5 font-mono ${grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        KSh {grossProfit.toLocaleString('en-KE')}
                      </span>
                    </div>

                    <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-2xs">
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">VAT Tax ({rate * 100}%)</span>
                      <span className="text-xs font-bold block mt-0.5 text-amber-700 font-mono">
                        KSh {vatAmount.toLocaleString('en-KE', { maximumFractionDigits: 1 })}
                      </span>
                    </div>

                    <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-2xs">
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Net Profit (After Tax)</span>
                      <span className={`text-xs font-bold block mt-0.5 font-mono ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        KSh {netProfit.toLocaleString('en-KE', { maximumFractionDigits: 1 })}
                      </span>
                    </div>

                    <div className="bg-white border border-slate-200 p-2.5 rounded-xl shadow-2xs">
                      <span className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Markup & Margin</span>
                      <div className="text-[10px] font-bold mt-0.5 flex flex-col font-mono leading-tight">
                        <span className={markupPercent >= 0 ? 'text-indigo-600' : 'text-rose-600'}>
                          Markup: {markupPercent.toFixed(1)}%
                        </span>
                        <span className={netMarginPercent >= 0 ? 'text-emerald-700' : 'text-rose-600'}>
                          Net Margin: {netMarginPercent.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          </div>
        </section>
<section id="section-variants" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24">
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="h-5 w-5 text-indigo-600" /> Variants, Stock & SKU Registry
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Manage primary SKU code, stock tracking, and generate multi-attribute variant matrix tables.
                </p>
              </div>
              
            </div>

            {/* Primary SKU & Stock */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono">
                    Master Product SKU <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold ${
                        isSkuCustom
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {isSkuCustom ? '✏️ Custom SKU' : '⚡ Auto-Generated'}
                    </span>
                    <button
                      type="button"
                      onClick={handleForceRegenerateSku}
                      className="px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10.5px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      title="Regenerate unique SKU code based on category and title"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Regenerate</span>
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={sku}
                  onBlur={() => setTouched((prev) => ({ ...prev, sku: true }))}
                  onChange={(e) => {
                    setSku(e.target.value);
                    setIsSkuCustom(true);
                  }}
                  placeholder="e.g. FOD-ARCO-101"
                  className={`w-full h-11 px-3.5 rounded-xl border text-sm font-mono font-bold uppercase transition ${
                    isSkuDuplicate || (touched.sku && !sku.trim())
                      ? 'border-rose-400 bg-rose-50/50 text-rose-900 focus:ring-rose-500'
                      : 'border-slate-300 focus:ring-2 focus:ring-indigo-500'
                  }`}
                />
                {isSkuDuplicate ? (
                  <span className="text-[11px] text-rose-600 font-bold mt-1 block flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> SKU code is already registered in catalog!
                  </span>
                ) : touched.sku && !sku.trim() ? (
                  <span className="text-[11px] text-rose-600 font-bold mt-1 block flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" /> SKU (Stock Keeping Unit) is required.
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Auto-generated unique code based on category and product title. You can edit to override.
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                  Stock Quantity (Units)
                </label>
                <input
                  type="number"
                  min={0}
                  value={stockQty ?? ''}
                  onChange={(e) => setStockQty(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono font-bold focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                  Low Stock Alert Threshold
                </label>
                <input
                  type="number"
                  min={1}
                  value={lowStockThreshold ?? ''}
                  onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Modern Product Variant & Color Image Gallery Manager */}
            <div className="pt-2">
              <ProductVariantManager
                basePrice={salePrice && salePrice > 0 ? Number(salePrice) : (basePrice || 0)}
                baseSku={sku || 'SKU'}
                productName={title || 'Product'}
                currency={currency}
                hasVariants={hasVariants}
                onHasVariantsChange={setHasVariants}
                options={options}
                onOptionsChange={setOptions}
                colorImages={colorImages}
                onColorImagesChange={setColorImages}
                variants={variants}
                onVariantsChange={setVariants}
              />
            </div>
          </div>
        </section>
<section id="section-seo" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24">
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Globe className="h-5 w-5 text-indigo-600" /> Search Engine Optimization (SEO) & Google SERP
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Preview live Google Search result card and customize Meta tags.
                </p>
              </div>
              
            </div>

            {/* LIVE GOOGLE SERP PREVIEW BOX */}
            <div className="p-5 rounded-2xl bg-white border border-slate-300 shadow-sm space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase font-mono block mb-1">
                Google Search Result SERP Snippet Preview
              </span>
              <div className="text-xs text-slate-800 font-mono flex items-center gap-1.5 truncate">
                <span className="text-emerald-700 font-bold">https://ropenix.co.ke</span>
                <span className="text-slate-400">› products › {slug || 'product-slug'}</span>
              </div>
              <h4 className="text-base font-medium text-blue-800 hover:underline cursor-pointer truncate">
                {metaTitle || title || 'Product Title Placeholder'}
              </h4>
              <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                {metaDescription || shortDescription || 'Search snippet description meta overview will appear here...'}
              </p>
            </div>

            <div className="space-y-4">
              {/* Meta Title */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono">Meta Title</label>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      metaTitle.length > 60 ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  >
                    {metaTitle.length}/60 chars
                  </span>
                </div>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder={title || 'Auto-fallback to Product Title'}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Meta Description */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono">Meta Description</label>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      metaDescription.length > 160 ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  >
                    {metaDescription.length}/160 chars
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  placeholder={shortDescription || 'Auto-fallback to Short Description'}
                  className="w-full p-3.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
        </section>
        </div>

        {/* RIGHT COLUMN: SIDEBAR SETTINGS & LOGISTICS (1/3 width) */}
        <div className="lg:col-span-1 space-y-6">
        <section id="section-publish" className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs scroll-mt-24">
          <div className="space-y-5">
            {/* Header with Title and Validation Pill */}
            <div className="border-b border-slate-100 pb-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 shrink-0 mt-0.5">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                    Commit, Publish & Release Control
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Final pre-flight check before releasing specification to live catalog.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsChecklistOpen(true)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
                  allPublishBlockingErrors.length === 0
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                }`}
                title="View validation checklist"
              >
                {allPublishBlockingErrors.length === 0 ? (
                  <>
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Ready
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3 w-3 text-rose-600" /> {allPublishBlockingErrors.length} Issue{allPublishBlockingErrors.length > 1 ? 's' : ''}
                  </>
                )}
              </button>
            </div>

            {/* Product Summary Pre-flight Card */}
            <div className="rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50/70 to-white p-4 space-y-3.5 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {prodType !== 'physical' && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 font-mono font-bold text-[9px] uppercase tracking-wider">
                        {prodType} Product
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[9px] uppercase border ${
                      (status as string) === 'published' || (status as string) === 'Active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : (status as string) === 'draft' || (status as string) === 'Draft'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}>
                      {status}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1.5 truncate" title={title || 'Untitled Product'}>
                    {title || 'Untitled Product'}
                  </h4>
                  <p className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                    SKU: <strong className="text-slate-800 font-bold">{sku || 'AUTO-GEN'}</strong>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-base sm:text-lg font-mono font-black text-slate-900 block leading-tight">
                    KSh {basePrice.toLocaleString('en-KE')}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 block mt-0.5">
                    {prodType === 'physical' ? `Stock: ${stockQty} units` : `${prodType} item`}
                  </span>
                </div>
              </div>

              {/* 2x2 Specs Grid */}
              <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-200/70 text-xs font-mono">
                <div className="bg-white p-2 rounded-lg border border-slate-150">
                  <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Images</span>
                  <span className="font-bold text-slate-800 text-[11px] flex items-center gap-1 mt-0.5">
                    <ImageIcon className="h-3 w-3 text-indigo-500" /> {images.length} uploaded
                  </span>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-150">
                  <span className="text-slate-400 block text-[9.5px] uppercase font-medium">Category</span>
                  <span className="font-medium text-slate-800 text-[11px] truncate block mt-0.5" title={activeCategories.find(c => c.id === categoryId)?.name || 'General'}>
                    {activeCategories.find(c => c.id === categoryId)?.name || 'General'}
                  </span>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-150">
                  <span className="text-slate-400 block text-[9.5px] uppercase font-medium">URL Slug</span>
                  <span className="font-medium text-slate-800 text-[11px] truncate block mt-0.5" title={slug || title.toLowerCase().replace(/\s+/g, '-')}>
                    /{slug || 'auto'}
                  </span>
                </div>
                <div className="bg-white p-2 rounded-lg border border-slate-150">
                  <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Role Access</span>
                  <span className="font-bold text-indigo-700 text-[11px] uppercase truncate block mt-0.5">
                    {role}
                  </span>
                </div>
              </div>
            </div>

            {/* Homepage Featured Placement Toggle */}
            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900 block truncate">
                    Featured on Homepage
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Place this product in the Featured Products showcase right after Weekly Curation (Trending &amp; New In).
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="sr-only peer"
                  aria-label="Enable Featured on Homepage"
                />
                <div className="w-10 h-5.5 bg-slate-300 peer-focus:outline-hidden peer-focus:ring-2 peer-focus:ring-indigo-500/30 rounded-full peer peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-[18px]" />
              </label>
            </div>

            {/* Commit Actions */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleSaveSubmit(true)}
                disabled={!canPublishDirectly}
                className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
                  canPublishDirectly
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{canPublishDirectly ? (isEditing ? 'Save & Update Live Product' : 'Publish to Live Catalog') : 'Submit for Review (Catalog Editor)'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveSubmit(false)}
                  className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Save className="h-3.5 w-3.5" /> Save Draft
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
                >
                  Discard
                </button>
              </div>
            </div>
          </div>
        </section>
<section id="section-organization" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24">
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FolderTree className="h-5 w-5 text-indigo-600" /> Taxonomy & Tags Organization
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Assign category, subcategory, search tags, and cross-sell related products.
                </p>
              </div>
              
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Category */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-700 uppercase font-mono">
                    Primary Category <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateCategory((prev) => !prev);
                      setCategoryCreationError(null);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Create Category</span>
                  </button>
                </div>
                <select
                  value={categoryId}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__create_new__') {
                      setShowCreateCategory(true);
                      setCategoryCreationError(null);
                      return;
                    }
                    setCategoryId(val);
                    setSubcategoryId('');
                  }}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  {activeCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__create_new__" className="text-indigo-600 font-medium bg-indigo-50/50">
                    + Create New Category...
                  </option>
                </select>
              </div>

              {/* Subcategory */}
              <div>
                <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5 flex items-center justify-between">
                  <span>Subcategory (Optional)</span>
                  {availableSubcategories.length > 0 && (
                    <span className="text-[10px] text-indigo-600 font-medium uppercase">
                      {availableSubcategories.length} presets
                    </span>
                  )}
                </label>
                {availableSubcategories.length > 0 ? (
                  <div className="space-y-2">
                    <select
                      value={availableSubcategories.includes(subcategoryId) ? subcategoryId : (subcategoryId ? '__custom__' : '')}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__custom__') {
                          // keep subcategoryId or reset if it was in availableSubcategories
                          if (availableSubcategories.includes(subcategoryId)) {
                            setSubcategoryId('');
                          }
                        } else {
                          setSubcategoryId(val);
                        }
                      }}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                    >
                      <option value="">-- Select Subcategory --</option>
                      {availableSubcategories.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                      <option value="__custom__">✏️ Custom Subcategory...</option>
                    </select>

                    {(!availableSubcategories.includes(subcategoryId) || subcategoryId === '') && (
                      <input
                        type="text"
                        value={subcategoryId}
                        onChange={(e) => setSubcategoryId(e.target.value)}
                        placeholder="Or enter custom subcategory..."
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                      />
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    placeholder="e.g. Ergonomic Office Standing Desks"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-medium focus:ring-2 focus:ring-indigo-500"
                  />
                )}
              </div>
            </div>

            {/* Tag Pills Manager */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono">
                  Product Tags (Max 15)
                </label>
                <span className="text-[11px] font-mono text-slate-400">{tags.length}/15 tags</span>
              </div>

              <div className="flex items-center gap-2 mb-3">
                <input
                  type="text"
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                  placeholder="Type tag name and press Enter or Add..."
                  className="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="px-4 h-10 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Add Tag
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {(Array.isArray(tags) ? tags : []).map((t) => (
                  <span
                    key={t}
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 font-mono text-xs font-bold flex items-center gap-1.5"
                  >
                    #{t}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t)}
                      className="p-0.5 hover:bg-indigo-200 rounded text-indigo-700 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
<section id="section-shipping" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24">
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Truck className="h-5 w-5 text-indigo-600" /> Shipping & Freight Logistics
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Specify parcel weight, dimensions, shipping class, and regional delivery zone coverage.
                </p>
              </div>
              
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">Weight (kg)</label>
                <input
                  type="number"
                  step="0.01"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="0.8"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono font-bold focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">Length (cm)</label>
                <input
                  type="number"
                  value={dimensionsCm.length}
                  onChange={(e) => setDimensionsCm({ ...dimensionsCm, length: Number(e.target.value) })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">Width (cm)</label>
                <input
                  type="number"
                  value={dimensionsCm.width}
                  onChange={(e) => setDimensionsCm({ ...dimensionsCm, width: Number(e.target.value) })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">Height (cm)</label>
                <input
                  type="number"
                  value={dimensionsCm.height}
                  onChange={(e) => setDimensionsCm({ ...dimensionsCm, height: Number(e.target.value) })}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-mono focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Shipping Class */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">Shipping Class</label>
              <select
                value={shippingClass}
                onChange={(e) => setShippingClass(e.target.value as any)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-bold bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="standard">Standard Parcel Shipping</option>
                <option value="fragile">Fragile Handling Required</option>
                <option value="oversized">Oversized / Heavy Freight</option>
              </select>
            </div>
          </div>
        </section>
<section id="section-category_specs" className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 shadow-xs scroll-mt-24">
          <div className="space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-indigo-600" /> Category Compliance & Package Inventory
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Manage required package contents ("What's in the Box"), category-specific disclosures, and automated 8-day expiry storefront tracking.
                </p>
              </div>
              
            </div>

            {/* CATEGORY TYPE INDICATOR BANNER */}
            <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-100 flex items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-sm">
                  {activeCategoryType === 'clothing' && '👕'}
                  {activeCategoryType === 'food' && '🍲'}
                  {activeCategoryType === 'beauty' && '💄'}
                  {activeCategoryType === 'general' && '📦'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-900 font-mono">
                      Active Category Format:
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-200 text-indigo-900">
                      {activeCategoryType === 'clothing' && 'Clothes & Wearables'}
                      {activeCategoryType === 'food' && 'Food & Beverages'}
                      {activeCategoryType === 'beauty' && 'Perfumes & Beauty Products'}
                      {activeCategoryType === 'general' && 'General Merchandise'}
                    </span>
                  </div>
                  <p className="text-xs text-indigo-700/80 mt-0.5">
                    Category selection dynamically adjusts mandatory product parameters & compliance fields.
                  </p>
                </div>
              </div>
            </div>

            {/* BASE MANDATORY FIELD: WHAT'S IN THE BOX */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-900 uppercase font-mono">
                  What's in the Box <span className="text-rose-500">*</span>
                </label>
                <span className="text-[11px] font-mono font-medium text-indigo-600">Mandatory for all products</span>
              </div>
              <p className="text-xs text-slate-500">
                Provide an itemized list of everything included with the purchase (e.g., main product, accessories, charging cables, manuals, warranty cards).
              </p>
              <textarea
                rows={3}
                value={whatsInTheBox}
                onChange={(e) => setWhatsInTheBox(e.target.value)}
                placeholder="e.g. 1x Main Product Unit, 1x USB-C Charging Cable, 1x Quick Start Guide, 1x 1-Year Warranty Card"
                className="w-full p-3.5 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            {/* SIZING, SIZE GUIDES & FASHION SPECIFICATION */}
            {(activeCategoryType !== 'food' && activeCategoryType !== 'beauty') && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-6">
              {/* Section Header */}
              <div className="border-b border-slate-150 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100/80 flex items-center justify-center text-indigo-600 shrink-0 shadow-2xs">
                    {activeCategoryType === 'clothing' ? (
                      <Shirt className="w-5 h-5 stroke-[1.5]" />
                    ) : (
                      <Ruler className="w-5 h-5 stroke-[1.5]" />
                    )}
                  </div>
                  <div>
                    <h4 className="font-medium text-sm sm:text-base text-slate-900 flex items-center gap-2">
                      {activeCategoryType === 'clothing'
                        ? 'Clothes, Wearables & Custom Fashion Specification'
                        : 'Sizing & Bespoke Size Guide Specification'}
                    </h4>
                    <p className="text-xs text-slate-500 font-normal mt-0.5">
                      {activeCategoryType === 'clothing'
                        ? 'Tailor size guides, bespoke measurements, available sizing chips, and garment material specifications.'
                        : 'Configure size charts, bespoke measurement instructions, and available size options.'}
                    </p>
                  </div>
                </div>

                {/* Toggle: Include Size Guide */}
                <div className="flex items-center gap-3 shrink-0 self-start sm:self-auto bg-slate-50 sm:bg-transparent px-3 py-2 sm:p-0 rounded-xl border border-slate-200/60 sm:border-0">
                  <span className={`text-[11px] px-2 py-0.5 rounded-full font-mono font-medium ${
                    includeSizeGuide ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500 border border-slate-200'
                  }`}>
                    {includeSizeGuide ? 'Active' : 'Disabled'}
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer gap-2.5 select-none">
                    <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                      Include Size Guide
                    </span>
                    <input
                      type="checkbox"
                      checked={includeSizeGuide}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIncludeSizeGuide(checked);
                        if (checked && !safeSizeGuide.trim()) {
                          const preset = SIZE_GUIDE_PRESETS.find((p) => p.id === sizeGuidePreset) || SIZE_GUIDE_PRESETS[0];
                          setSizeGuide(preset.markdown);
                          if (safeAvailableSizes.length === 0 || (safeAvailableSizes.length === 4 && safeAvailableSizes.includes('S') && safeAvailableSizes.includes('M'))) {
                            setAvailableSizes(preset.suggestedSizes);
                          }
                        }
                      }}
                      className="sr-only peer top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <div className="relative w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                  </label>
                </div>
              </div>

              {/* Sizing & Size Guide Controls */}
              {includeSizeGuide ? (
                <div className="space-y-5 p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80">
                  {/* Presets Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-medium text-slate-900 uppercase font-mono tracking-wider">
                          Size Guide Templates
                        </label>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200/60 text-indigo-700 font-mono">
                          5 Presets
                        </span>
                      </div>
                      <p className="text-[11.5px] text-slate-500 font-normal mt-0.5">
                        Choose a pre-configured template or customize bespoke measurement instructions below.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsSizeGuidePreviewOpen(true)}
                      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 hover:text-indigo-600 text-slate-700 text-xs font-medium shadow-2xs transition-all cursor-pointer shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Preview Storefront Guide</span>
                    </button>
                  </div>

                  {/* Presets Selector List View (Vertical list instead of cards) */}
                  <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs divide-y divide-slate-100">
                    {SIZE_GUIDE_PRESETS.map((preset) => {
                      const isSelected = sizeGuidePreset === preset.id;
                      const PRESET_ICONS: Record<string, React.ElementType> = {
                        custom_women: Scissors,
                        women_rtw: Shirt,
                        bottoms: Layers,
                        mens_tailoring: Sparkles,
                        shoes: Ruler,
                      };
                      const PresetIcon = PRESET_ICONS[preset.id] || Ruler;

                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setSizeGuidePreset(preset.id);
                            setSizeGuide(preset.markdown);
                            setAvailableSizes(preset.suggestedSizes);
                          }}
                          className={`w-full p-3 sm:px-4 sm:py-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                            isSelected
                              ? 'bg-indigo-50/70 hover:bg-indigo-50/90'
                              : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
                            {/* Selection Radio Circle */}
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-2xs'
                                  : 'border-slate-300 bg-white group-hover:border-slate-400'
                              }`}
                            >
                              {isSelected ? (
                                <div className="w-1.5 h-1.5 rounded-full bg-white" />
                              ) : null}
                            </div>

                            {/* Preset Icon */}
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-indigo-600 text-white shadow-2xs'
                                  : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200/80 group-hover:text-slate-800'
                              }`}
                            >
                              <PresetIcon className="w-4 h-4" />
                            </div>

                            {/* Text Details: Badge, Name, Description */}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono whitespace-nowrap transition-colors ${
                                    isSelected
                                      ? 'bg-indigo-100 text-indigo-700 border border-indigo-200/60 font-medium'
                                      : 'bg-slate-100 text-slate-600 border border-slate-200/60 font-normal'
                                  }`}
                                >
                                  {preset.badge}
                                </span>
                                <h5
                                  className={`text-xs font-medium leading-snug transition-colors ${
                                    isSelected ? 'text-indigo-950 font-medium' : 'text-slate-900'
                                  }`}
                                >
                                  {preset.name}
                                </h5>
                              </div>
                              <p className="text-[11.5px] text-slate-500 font-normal leading-relaxed mt-0.5 sm:mt-1 truncate sm:whitespace-normal">
                                {preset.description}
                              </p>
                            </div>
                          </div>

                          {/* Right Side: Status / Action Indicator */}
                          <div className="flex items-center gap-2.5 shrink-0 pl-1">
                            <span className="hidden lg:inline-flex text-[11px] text-slate-400 font-mono">
                              {preset.suggestedSizes.length} sizes
                            </span>
                            {isSelected ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-medium shadow-2xs">
                                <Check className="w-3 h-3 stroke-[2.5]" />
                                <span>Selected</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center text-[11px] text-slate-400 group-hover:text-indigo-600 font-medium transition-colors">
                                Apply Template
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Measurement Notes Editor with Tabs & Preview */}
                  <div className="space-y-2.5 p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-medium text-slate-800">
                          Product-Specific Measurement Notes
                        </label>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">
                          Markdown Supported
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Edit / Preview Tabs */}
                        <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
                          <button
                            type="button"
                            onClick={() => setSizeGuideTab('edit')}
                            className={`px-3 py-1 rounded-md font-medium transition cursor-pointer ${
                              sizeGuideTab === 'edit'
                                ? 'bg-white text-indigo-700 shadow-2xs border border-slate-200/60'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setSizeGuideTab('preview')}
                            className={`px-3 py-1 rounded-md font-medium transition cursor-pointer ${
                              sizeGuideTab === 'preview'
                                ? 'bg-white text-indigo-700 shadow-2xs border border-slate-200/60'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Live Preview
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const preset = SIZE_GUIDE_PRESETS.find((p) => p.id === sizeGuidePreset) || SIZE_GUIDE_PRESETS[0];
                            setSizeGuide(preset.markdown);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-600 font-normal cursor-pointer transition ml-1"
                          title="Reset notes to the selected template"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>

                    {sizeGuideTab === 'edit' ? (
                      <textarea
                        rows={6}
                        value={safeSizeGuide}
                        onChange={(e) => setSizeGuide(e.target.value)}
                        placeholder="e.g. Size S: Chest 36-38in | Size M: Chest 38-40in | Size L: Chest 40-42in..."
                        className="w-full p-3.5 rounded-xl border border-slate-300 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                      />
                    ) : (
                      <div className="w-full p-4 rounded-xl border border-slate-200 bg-white min-h-[140px] max-h-[260px] overflow-y-auto">
                        <div
                          className="size-guide-notes-preview text-xs leading-relaxed text-slate-700"
                          dangerouslySetInnerHTML={{
                            __html: DOMPurify.sanitize(formatRichDescription(safeSizeGuide || '*No measurement notes written yet.*')),
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-slate-200/80 text-slate-500 flex items-center justify-center shrink-0">
                      <Ruler className="w-4 h-4 stroke-[1.5]" />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-800">
                        Size Guide is currently turned off
                      </p>
                      <p className="text-[11px] text-slate-500 font-normal mt-0.5">
                        Enable &ldquo;Include Size Guide&rdquo; above to attach pre-set size guides (such as Custom Made Women&apos;s Fashion bespoke guidelines).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIncludeSizeGuide(true);
                      const preset = SIZE_GUIDE_PRESETS.find((p) => p.id === sizeGuidePreset) || SIZE_GUIDE_PRESETS[0];
                      if (!safeSizeGuide.trim()) {
                        setSizeGuide(preset.markdown);
                      }
                      if (safeAvailableSizes.length === 0 || (safeAvailableSizes.length === 4 && safeAvailableSizes.includes('S') && safeAvailableSizes.includes('M'))) {
                        setAvailableSizes(preset.suggestedSizes);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-medium transition cursor-pointer shrink-0 border border-indigo-200/60"
                  >
                    Enable Size Guide
                  </button>
                </div>
              )}

              {/* Available Sizes Manager */}
              <div className="space-y-3.5 p-5 rounded-2xl bg-slate-50/70 border border-slate-200/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-slate-900 uppercase font-mono tracking-wider">
                      Available Sizes
                    </label>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100/80 text-indigo-800 font-mono font-medium">
                      {safeAvailableSizes.length} active
                    </span>
                  </div>
                  {safeAvailableSizes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setAvailableSizes([])}
                      className="text-[11px] text-slate-400 hover:text-rose-600 font-normal cursor-pointer transition"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {/* 1. Active Selected Sizes Shelf */}
                {safeAvailableSizes.length > 0 ? (
                  <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
                    {safeAvailableSizes.map((sz) => (
                      <span
                        key={sz}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium shadow-2xs group transition-all"
                      >
                        <span>{sz}</span>
                        <button
                          type="button"
                          onClick={() => setAvailableSizes(safeAvailableSizes.filter((s) => s !== sz))}
                          className="w-4 h-4 rounded-full flex items-center justify-center text-indigo-200 hover:text-white hover:bg-indigo-700 transition cursor-pointer"
                          title={`Remove ${sz}`}
                        >
                          <X className="w-3 h-3 stroke-[2.5]" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white border border-dashed border-slate-200 text-center text-xs text-slate-500 font-normal">
                    No sizes selected yet. Choose from the quick suggestions below or add custom sizes.
                  </div>
                )}

                {/* 2. Template Suggested Sizes (from current preset) */}
                {(() => {
                  const currentPresetObj = SIZE_GUIDE_PRESETS.find((p) => p.id === sizeGuidePreset) || SIZE_GUIDE_PRESETS[0];
                  const presetSizes = currentPresetObj.suggestedSizes || [];
                  if (presetSizes.length === 0) return null;

                  return (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-600 uppercase tracking-wider font-mono">
                          {currentPresetObj.name} Suggested:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const combined = Array.from(new Set([...safeAvailableSizes, ...presetSizes]));
                            setAvailableSizes(combined);
                          }}
                          className="text-[11px] text-indigo-600 hover:text-indigo-800 font-normal cursor-pointer"
                        >
                          + Add All Template Sizes
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {presetSizes.map((sz) => {
                          const isSelected = safeAvailableSizes.includes(sz);
                          return (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setAvailableSizes(safeAvailableSizes.filter((s) => s !== sz));
                                } else {
                                  setAvailableSizes([...safeAvailableSizes, sz]);
                                }
                              }}
                              className={`px-3 py-1 rounded-lg text-xs font-medium font-mono transition-all cursor-pointer border ${
                                isSelected
                                  ? 'bg-indigo-50 border-indigo-400 text-indigo-700 ring-1 ring-indigo-400/50'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {isSelected ? '✓ ' : '+ '}{sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Common Apparel Sizes */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider font-mono block">
                    Common Sizes Catalog:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_SIZES.slice(0, 24).map((sz) => {
                      const isSelected = safeAvailableSizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setAvailableSizes(safeAvailableSizes.filter((s) => s !== sz));
                            } else {
                              setAvailableSizes([...safeAvailableSizes, sz]);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium font-mono transition-all cursor-pointer border ${
                            isSelected
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-700 ring-1 ring-indigo-400/50'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {isSelected ? '✓ ' : '+ '}{sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Custom Size Input */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={customSizeInput}
                    onChange={(e) => setCustomSizeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (customSizeInput.trim() && !safeAvailableSizes.includes(customSizeInput.trim())) {
                          setAvailableSizes([...safeAvailableSizes, customSizeInput.trim()]);
                          setCustomSizeInput('');
                        }
                      }
                    }}
                    placeholder="Add custom or bespoke size (e.g. Bespoke Tailored, 42 EU, 34W x 32L, One Size)..."
                    className="h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-mono flex-1 max-w-md focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customSizeInput.trim() && !safeAvailableSizes.includes(customSizeInput.trim())) {
                        setAvailableSizes([...safeAvailableSizes, customSizeInput.trim()]);
                        setCustomSizeInput('');
                      }
                    }}
                    className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-xl transition cursor-pointer shadow-2xs flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Size</span>
                  </button>
                </div>
              </div>

              {/* Material, Care & Colors (Only for clothing or when customized) */}
              {(activeCategoryType === 'clothing' || material || safeColorOptions.length > 0) && (
                <div className="space-y-4 pt-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Material */}
                    <div className="space-y-2 p-4 rounded-xl bg-slate-50/60 border border-slate-200/80">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-800 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Material &amp; Fabric Composition</span>
                          <span className="text-rose-500">*</span>
                        </label>
                      </div>
                      <input
                        type="text"
                        value={material}
                        onChange={(e) => setMaterial(e.target.value)}
                        placeholder="e.g. 100% Organic Egyptian Cotton"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                      />
                      <div className="space-y-1">
                        <span className="text-[10px] text-slate-500 font-normal">Quick suggestions:</span>
                        <div className="flex flex-wrap gap-1">
                          {FABRIC_SUGGESTIONS.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => {
                                if (!material) {
                                  setMaterial(sug);
                                } else if (!material.toLowerCase().includes(sug.toLowerCase())) {
                                  setMaterial(`${material}, ${sug}`);
                                }
                              }}
                              className="text-[10.5px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 hover:border-indigo-400 hover:text-indigo-600 transition cursor-pointer"
                            >
                              + {sug}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Care Instructions */}
                    <div className="space-y-2 p-4 rounded-xl bg-slate-50/60 border border-slate-200/80">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-800 flex items-center gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Care &amp; Laundry Instructions</span>
                        </label>
                        <span className="text-[10px] text-slate-400 font-normal">Optional</span>
                      </div>
                      <input
                        type="text"
                        value={careInstructions}
                        onChange={(e) => setCareInstructions(e.target.value)}
                        placeholder="e.g. Machine wash cold at 30°C, do not tumble dry"
                        className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                      />
                      <div className="space-y-1">
                        <span className="text-[10px] text-slate-500 font-normal">Quick suggestions:</span>
                        <div className="flex flex-wrap gap-1">
                          {CARE_SUGGESTIONS.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => {
                                if (!careInstructions) {
                                  setCareInstructions(sug);
                                } else if (!careInstructions.toLowerCase().includes(sug.toLowerCase())) {
                                  setCareInstructions(`${careInstructions}, ${sug}`);
                                }
                              }}
                              className="text-[10.5px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 hover:border-indigo-400 hover:text-indigo-600 transition cursor-pointer"
                            >
                              + {sug}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Colors */}
                  <div className="space-y-3 p-4 rounded-xl bg-slate-50/60 border border-slate-200/80">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Palette className="w-4 h-4 text-indigo-600" />
                        <label className="text-xs font-medium text-slate-800">
                          Color Variations &amp; Visual Swatches <span className="text-rose-500">*</span>
                        </label>
                      </div>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {safeColorOptions.length} color(s) selected
                      </span>
                    </div>

                    {/* Active Colors Shelf */}
                    {safeColorOptions.length > 0 ? (
                      <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
                        {safeColorOptions.map((clr) => {
                          const hex = resolveColorHex(clr);
                          return (
                            <span
                              key={clr}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100/90 border border-slate-200 text-slate-900 text-xs font-medium shadow-2xs group transition-all"
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs shrink-0"
                                style={{ backgroundColor: hex }}
                              />
                              <span>{clr}</span>
                              <button
                                type="button"
                                onClick={() => setColorOptions(safeColorOptions.filter((c) => c !== clr))}
                                className="w-4 h-4 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 transition cursor-pointer"
                                title={`Remove ${clr}`}
                              >
                                <X className="w-3 h-3 stroke-[2.5]" />
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-white border border-dashed border-slate-200 text-center text-xs text-slate-500 font-normal">
                        No colors selected yet. Click swatches below or add custom colors.
                      </div>
                    )}

                    {/* Popular Swatches Palette */}
                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-medium text-slate-500 uppercase tracking-wider font-mono block">
                        Quick Add Curated Swatches:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {POPULAR_FASHION_COLORS.map((clr) => {
                          const isSelected = safeColorOptions.some((c) => c.toLowerCase() === clr.name.toLowerCase());
                          return (
                            <button
                              key={clr.name}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setColorOptions(safeColorOptions.filter((c) => c.toLowerCase() !== clr.name.toLowerCase()));
                                } else {
                                  setColorOptions([...safeColorOptions, clr.name]);
                                }
                              }}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                                isSelected
                                  ? 'bg-indigo-50 border-indigo-400 text-indigo-900 ring-1 ring-indigo-400/50'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-black/20 shadow-2xs shrink-0"
                                style={{ backgroundColor: clr.hex }}
                              />
                              <span>{clr.name}</span>
                              {isSelected && <Check className="w-3 h-3 text-indigo-600" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Custom Color Input */}
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={customColorInput}
                        onChange={(e) => setCustomColorInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (customColorInput.trim() && !safeColorOptions.includes(customColorInput.trim())) {
                              setColorOptions([...safeColorOptions, customColorInput.trim()]);
                              setCustomColorInput('');
                            }
                          }
                        }}
                        placeholder="Add custom color (e.g. Sage Green, Terracotta, Cobalt Blue)..."
                        className="h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-mono flex-1 max-w-md focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (customColorInput.trim() && !safeColorOptions.includes(customColorInput.trim())) {
                            setColorOptions([...safeColorOptions, customColorInput.trim()]);
                            setCustomColorInput('');
                          }
                        }}
                        className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-xl transition cursor-pointer shadow-2xs flex items-center gap-1.5 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Color</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            )}

            {/* CONDITIONAL CATEGORY FIELDS: FOOD & BEVERAGES */}
            {activeCategoryType === 'food' && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <h4 className="font-medium text-sm text-slate-900 flex items-center gap-2">
                    <span>🍲</span> Food & Beverages Disclosures & Compliance
                  </h4>
                  <span className="text-xs text-rose-500 font-mono font-medium">* Regulatory Standard</span>
                </div>

                {/* Ingredients */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1">
                    Ingredients (Descending Order) <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={ingredients}
                    onChange={(e) => setIngredients(e.target.value)}
                    placeholder="e.g. Whole Grain Wheat, Water, Cane Sugar, Sea Salt, Natural Flavors..."
                    className="w-full p-3 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Manufacturer & Country of Origin */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                      Manufacturer <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={manufacturer}
                      onChange={(e) => setManufacturer(e.target.value)}
                      placeholder="e.g. Veloce Fresh Kenya Ltd"
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                      Country of Origin <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={countryOfOrigin}
                      onChange={(e) => setCountryOfOrigin(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-medium bg-white focus:ring-2 focus:ring-indigo-500"
                    >
                      {COMMON_COUNTRIES.map((cnt) => (
                        <option key={cnt} value={cnt}>
                          {cnt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Allergy Information */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                    Allergy Information (Select Allergens Present) <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {COMMON_ALLERGENS.map((alg) => {
                      const isSel = allergyInfo.includes(alg);
                      return (
                        <button
                          key={alg}
                          type="button"
                          onClick={() => {
                            if (isSel) {
                              setAllergyInfo(allergyInfo.filter((a) => a !== alg));
                            } else {
                              setAllergyInfo([...allergyInfo, alg]);
                            }
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-medium font-mono transition cursor-pointer border ${
                            isSel
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {isSel ? '⚠️ ' : '+ '}{alg}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={allergyTracesNotes}
                    onChange={(e) => setAllergyTracesNotes(e.target.value)}
                    placeholder="Additional Allergen Notes (e.g. 'May contain traces of peanuts and sesame')..."
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Nutritional Info & Storage */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                      Nutritional Information (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={nutritionalInfo}
                      onChange={(e) => setNutritionalInfo(e.target.value)}
                      placeholder="e.g. Energy 250 kcal, Protein 8g, Fat 3.5g, Carbs 45g per 100g serving"
                      className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 uppercase font-mono mb-1.5">
                      Storage Instructions (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={storageInstructions}
                      onChange={(e) => setStorageInstructions(e.target.value)}
                      placeholder="e.g. Store in a cool dry place below 20°C. Refrigerate after opening."
                      className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* CONDITIONAL CATEGORY FIELDS: PERFUMES & BEAUTY */}
            {activeCategoryType === 'beauty' && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <span>💄</span> Perfumes & Beauty Formulation Details
                  </h4>
                  <span className="text-xs text-indigo-600 font-mono font-semibold">Optional Specifications</span>
                </div>

                {/* INCI Ingredients */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1">
                    Ingredients (Full INCI Nomenclature)
                  </label>
                  <textarea
                    rows={3}
                    value={beautyIngredients}
                    onChange={(e) => setBeautyIngredients(e.target.value)}
                    placeholder="e.g. Aqua (Water), Alcohol Denat., Parfum (Fragrance), Glycerin, Limonene, Linalool, Citronellol..."
                    className="w-full p-3 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* How to Use */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1">
                    How to Use (Step-by-Step Instructions) <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={howToUse}
                    onChange={(e) => setHowToUse(e.target.value)}
                    placeholder="e.g. Spray gently onto pulse points (wrists, neck, behind ears) from 15cm distance. Allow to dry naturally."
                    className="w-full p-3 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Manufacturer, Country & Volume */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                      Manufacturer <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={beautyManufacturer}
                      onChange={(e) => setBeautyManufacturer(e.target.value)}
                      placeholder="e.g. Maison de Fragrance Paris"
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-bold focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                      Country of Origin <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={beautyCountryOfOrigin}
                      onChange={(e) => setBeautyCountryOfOrigin(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-bold bg-white focus:ring-2 focus:ring-indigo-500"
                    >
                      {COMMON_COUNTRIES.map((cnt) => (
                        <option key={cnt} value={cnt}>
                          {cnt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                      Volume / Net Weight <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={volumeNetWeight}
                      onChange={(e) => setVolumeNetWeight(e.target.value)}
                      placeholder="e.g. 100ml / 3.4 fl. oz."
                      className="w-full h-10 px-3.5 rounded-xl border border-slate-300 text-xs font-bold focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* EXPIRY DATE TRACKING & AUTOMATED REMOVAL */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-600" /> Expiry Date Tracking & Storefront Automation
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enable shelf-life tracking for perishable or dated products. Products within ≤8 days of expiry are automatically hidden from the storefront.
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasExpiryDate}
                    onChange={(e) => setHasExpiryDate(e.target.checked)}
                    className="sr-only peer top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <div className="relative w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
                  <span className="ml-2 text-xs font-medium text-slate-800">
                    {hasExpiryDate ? 'Expiry Enabled' : 'No Expiry'}
                  </span>
                </label>
              </div>

              {hasExpiryDate && (
                <div className="space-y-4 animate-fade-in pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                        Expiry Date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-xs font-bold font-mono focus:ring-2 focus:ring-amber-500 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase font-mono mb-1.5">
                        Batch / Lot Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={batchLotNumber}
                        onChange={(e) => setBatchLotNumber(e.target.value)}
                        placeholder="e.g. LOT-2026-0812-B"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-amber-500 bg-white"
                      />
                    </div>
                  </div>

                  {/* LIVE EXPIRY STATUS BANNER */}
                  {expiryDate && (() => {
                    const status = getExpiryStatus({
                      hasExpiryDate: true,
                      expiryDate,
                      id: 'test'
                    } as any);

                    return (
                      <div className={`p-4 rounded-xl border text-xs flex items-start gap-3 ${status.badgeColorClass}`}>
                        <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-sm mb-0.5">
                            {status.badgeLabel}
                          </div>
                          {status.isNearExpiry ? (
                            <p className="mt-1 leading-relaxed opacity-90">
                              ⚡ <strong>AUTOMATED STOREFRONT REMOVAL TRIGGERED:</strong> Because this product has {status.daysRemaining !== null ? `${status.daysRemaining} days` : 'fewer than 8 days'} until expiry, it is automatically hidden from public storefront customers. It remains accessible in backend inventory for clearance, disposal, or return-to-supplier workflows.
                            </p>
                          ) : (
                            <p className="mt-1 leading-relaxed opacity-90">
                              ✓ Product expiry is set for {expiryDate} ({status.daysRemaining} days remaining). Product will remain live on storefront until 8 days before expiry.
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        </section>
          {/* LIVE PUBLISH READINESS CHECKLIST CARD */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
            <div className="border-b border-slate-100 pb-3 mb-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-indigo-600" /> Product Readiness
              </h3>
              <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full ${
                allPublishBlockingErrors.length === 0
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {allPublishBlockingErrors.length === 0 ? 'Ready to Publish' : `${allPublishBlockingErrors.length} pending`}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-600 flex items-center gap-1.5">
                  {basicInfoValidation.isValid ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <AlertCircle className="h-3.5 w-3.5 text-amber-500" />}
                  Title & Basic Info
                </span>
                <span className={basicInfoValidation.isValid ? 'text-emerald-700 font-bold text-[11px]' : 'text-amber-600 font-medium text-[11px]'}>
                  {basicInfoValidation.isValid ? 'Valid' : 'Required'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-600 flex items-center gap-1.5">
                  {mediaValidation.isValid ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <AlertCircle className="h-3.5 w-3.5 text-amber-500" />}
                  Media Gallery
                </span>
                <span className={mediaValidation.isValid ? 'text-emerald-700 font-bold text-[11px]' : 'text-amber-600 font-medium text-[11px]'}>
                  {images.length > 0 ? `${images.length} Image(s)` : 'Add image'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-600 flex items-center gap-1.5">
                  {pricingValidation.isValid ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <AlertCircle className="h-3.5 w-3.5 text-amber-500" />}
                  Base Price & Cost
                </span>
                <span className={pricingValidation.isValid ? 'text-emerald-700 font-bold text-[11px]' : 'text-amber-600 font-medium text-[11px]'}>
                  {basePrice > 0 ? `KES ${basePrice.toLocaleString()}` : 'Set price'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-600 flex items-center gap-1.5">
                  {variantsValidation.isValid ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <AlertCircle className="h-3.5 w-3.5 text-amber-500" />}
                  SKU & Stock
                </span>
                <span className={variantsValidation.isValid ? 'text-emerald-700 font-bold text-[11px]' : 'text-amber-600 font-medium text-[11px]'}>
                  {sku ? `${sku} (${stockQty} in stock)` : 'Enter SKU'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1">
                <span className="text-slate-600 flex items-center gap-1.5">
                  {organizationValidation.isValid ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <AlertCircle className="h-3.5 w-3.5 text-amber-500" />}
                  Category & Taxonomy
                </span>
                <span className={organizationValidation.isValid ? 'text-emerald-700 font-bold text-[11px]' : 'text-amber-600 font-medium text-[11px]'}>
                  {categoryId ? 'Assigned' : 'Required'}
                </span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col gap-2">
              <button
                type="button"
                id="btn-save-publish-product-sidebar"
                onClick={() => handleSaveSubmit(true)}
                disabled={!canPublishDirectly}
                className={`w-full py-2.5 rounded-xl font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs ${
                  canPublishDirectly
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isEditing ? 'Save Product Changes' : 'Publish Product'}</span>
              </button>
              <button
                type="button"
                id="btn-save-draft-product-sidebar"
                onClick={() => handleSaveSubmit(false)}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                <Save className="h-3.5 w-3.5 text-slate-500" />
                <span>Save as Draft</span>
              </button>
              <button
                type="button"
                id="btn-discard-back-product-sidebar"
                onClick={(e) => {
                  e.preventDefault();
                  if (onCancel) onCancel();
                }}
                className="w-full py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-600 font-bold text-xs cursor-pointer transition flex items-center justify-center gap-1.5 border border-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                <span>Discard &amp; Back to Catalog</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      {/* CUSTOMER PDP PREVIEW MODAL */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4 animate-fade-in font-sans">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <span className="font-bold text-xs font-mono flex items-center gap-2">
                <Eye className="h-4 w-4 text-indigo-400" /> Customer Product Page Simulation
              </span>
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="aspect-square rounded-2xl bg-[repeating-conic-gradient(#f8fafc_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] overflow-hidden border border-slate-200 flex items-center justify-center p-2">
                  <img
                    src={images[primaryImageIndex] || images[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600'}
                    alt={title}
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold text-indigo-600 uppercase font-mono bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100 flex items-center gap-1">
                      <Tag className="h-3 w-3" />
                      {brand || 'Veloce Kenya'}
                    </span>
                    {countryOfOrigin && (
                      <span className="text-[10px] font-medium text-emerald-700 font-mono bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1">
                        <span>{getCountryFlag(countryOfOrigin)}</span>
                        <span>{countryOfOrigin}</span>
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">{title || 'Product Title'}</h2>
                  <p className="text-xs text-slate-500 leading-relaxed">{shortDescription || 'Short description...'}</p>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-xl font-mono font-black text-slate-900">
                      KES {(salePrice !== '' ? Number(salePrice) : basePrice).toLocaleString()}
                    </span>
                    {salePrice !== '' && (
                      <span className="ml-2 text-xs font-mono text-slate-400 line-through">
                        KES {basePrice.toLocaleString()}
                      </span>
                    )}
                  </div>

                  <button className="w-full py-3 bg-indigo-600 text-white font-bold text-xs rounded-xl shadow-xs">
                    Add to Shopping Cart
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PUBLISH READINESS CHECKLIST MODAL */}
      {isChecklistOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in font-sans">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-scale-up">
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-xl ${allPublishBlockingErrors.length === 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                  {allPublishBlockingErrors.length === 0 ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
                </div>
                <div>
                  <h3 className="font-bold text-sm font-mono flex items-center gap-2">
                    Product Publish Validation Checklist
                  </h3>
                  <p className="text-xs text-slate-400">
                    {allPublishBlockingErrors.length === 0
                      ? 'All required fields are complete and ready for publishing!'
                      : `${allPublishBlockingErrors.length} required field${allPublishBlockingErrors.length > 1 ? 's are' : ' is'} missing or invalid.`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsChecklistOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {allPublishBlockingErrors.length > 0 && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
                  <div className="font-bold text-xs uppercase tracking-wider font-mono text-rose-950 flex items-center gap-1.5">
                    <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                    Missing Required Attributes:
                  </div>
                  <div className="space-y-1.5">
                    {allPublishBlockingErrors.map((err, idx) => (
                      <div
                        key={idx}
                        onClick={() => {
                          setIsChecklistOpen(false);
                          scrollToSection(err.section);
                        }}
                        className="flex items-center justify-between p-3 rounded-xl bg-white border border-rose-200 hover:border-rose-400 hover:bg-rose-100 transition cursor-pointer group shadow-2xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          <span className="font-bold text-rose-950 font-mono text-xs">
                            [{err.field}]
                          </span>
                          <span className="text-xs text-rose-800 truncate">{err.message}</span>
                        </div>
                        <span className="shrink-0 text-xs font-bold text-indigo-600 group-hover:text-indigo-800 flex items-center gap-1 font-mono">
                          Go to Field <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Section-by-Section Status */}
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">
                  Catalog Section Audit
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Object.entries(sectionStatusMap).map(([secKey, secVal]) => {
                    const secId = secKey as SectionTabId;
                    const isValid = secVal.isValid;
                    return (
                      <div
                        key={secKey}
                        onClick={() => {
                          setIsChecklistOpen(false);
                          scrollToSection(secId);
                        }}
                        className={`p-3 rounded-xl border flex items-center justify-between transition cursor-pointer ${
                          isValid
                            ? 'bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50'
                            : 'bg-rose-50/50 border-rose-200 hover:bg-rose-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isValid ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                          )}
                          <span className={`text-xs font-bold capitalize truncate ${isValid ? 'text-emerald-900' : 'text-rose-950'}`}>
                            {secKey.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded-md ${
                          isValid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {isValid ? 'Ready' : `${secVal.errors.length} Issue${secVal.errors.length > 1 ? 's' : ''}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-mono">
                {allPublishBlockingErrors.length === 0 ? 'Ready to publish' : `${allPublishBlockingErrors.length} item(s) to fix`}
              </span>
              <button
                type="button"
                onClick={() => setIsChecklistOpen(false)}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition cursor-pointer"
              >
                Close Checklist
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Supplier Modal */}
      {showQuickAddSupplierModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150 font-sans">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full p-6 text-slate-900 dark:text-white space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Quick Register Supplier</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Add a new supplier to immediately link to this product</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickAddSupplierModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuickSupplier} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Supplier / Contact Person Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={quickSupplierForm.name}
                  onChange={(e) => setQuickSupplierForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. David Kiprono"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Company / Trading Name
                  </label>
                  <input
                    type="text"
                    value={quickSupplierForm.company_name}
                    onChange={(e) => setQuickSupplierForm((prev) => ({ ...prev, company_name: e.target.value }))}
                    placeholder="e.g. Savannah Leatherworks"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Payment Terms
                  </label>
                  <select
                    value={quickSupplierForm.payment_terms}
                    onChange={(e) => setQuickSupplierForm((prev) => ({ ...prev, payment_terms: e.target.value as SupplierPaymentTerms }))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white cursor-pointer"
                  >
                    <option value="Consignment Sale">Consignment Sale (Pay on Sale)</option>
                    <option value="Immediate">Immediate (On Delivery)</option>
                    <option value="Net 15">Net 15 (15 Days)</option>
                    <option value="Net 30">Net 30 (30 Days)</option>
                    <option value="Bi-weekly">Bi-weekly (Every 2 Weeks)</option>
                    <option value="Monthly">Monthly (End of Month)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={quickSupplierForm.phone}
                    onChange={(e) => setQuickSupplierForm((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="+254 7..."
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    M-PESA Number / Till / Paybill
                  </label>
                  <input
                    type="text"
                    value={quickSupplierForm.mpesa_number}
                    onChange={(e) => setQuickSupplierForm((prev) => ({ ...prev, mpesa_number: e.target.value }))}
                    placeholder="e.g. 522522 / Acc: 123"
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowQuickAddSupplierModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingQuickSupplier}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isSavingQuickSupplier ? 'Saving...' : 'Register & Select Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Live Storefront Size Guide Preview Modal */}
      {isSizeGuidePreviewOpen && (
        <SizeGuide
          open={isSizeGuidePreviewOpen}
          onClose={() => setIsSizeGuidePreviewOpen(false)}
          categoryName={resolvedCategoryName || "Custom made Fashion"}
          productName={title || 'Product Preview'}
          initialGender={(resolvedCategoryName || '').toLowerCase().includes('men') && !(resolvedCategoryName || '').toLowerCase().includes('women') ? 'men' : 'women'}
          customGuideText={safeSizeGuide}
          availableSizes={safeAvailableSizes}
        />
      )}

      {/* Shopify-Style Media Library Modal */}
      <MediaLibraryModal
        isOpen={isMediaLibraryOpen}
        onClose={() => setIsMediaLibraryOpen(false)}
        onSelect={handleSelectFromMediaLibrary}
        multiple={true}
        initialSelectedUrls={images}
        title="Select file"
      />
    </div>
  );
}
