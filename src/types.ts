/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ReviewStatus = 'Published' | 'Pending Moderation' | 'Hidden' | 'Removed';

export interface Review {
  id: string;
  productId?: string;
  orderId?: string;
  userId?: string | number;
  userEmail?: string;
  userName: string;
  reviewerDisplayName?: string;
  rating: number;
  title?: string;
  comment: string;
  mediaUrls?: string[];
  verifiedPurchase?: boolean;
  status?: ReviewStatus;
  date: string;
  createdAt?: string;
  updatedAt?: string;
  isEdited?: boolean;
  helpfulVotes?: number;
  helpfulUserIds?: string[];
  purchasedVariant?: string;
}

export interface ReviewEligibilityCheck {
  eligible: boolean;
  orderId?: string;
  reason?: 'NOT_LOGGED_IN' | 'NOT_PURCHASED' | 'ORDER_NOT_DELIVERED' | 'ALREADY_REVIEWED' | 'ELIGIBLE';
  message: string;
  existingReview?: Review;
  purchasedVariant?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  description?: string;
  imageUrl?: string;
  status: 'Active' | 'Inactive';
  displayOrder?: number;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
  editedBy?: string;
  previousSlugs?: string[];
  fieldOverrides?: {
    typeOverride?: 'clothes' | 'food' | 'beauty' | 'electronics' | 'general';
    customAttributes?: string[];
  };
}

export interface CategoryAuditLog {
  id: string;
  categoryId: string;
  categoryName: string;
  action: 'create' | 'update' | 'reparent' | 'status_change' | 'delete' | 'bulk_action';
  changedBy: string;
  changes: string;
  timestamp: string;
}

export interface OptionValueImage {
  id: string;
  url: string;
  alt?: string;
  position?: number;
  isPrimary?: boolean;
}

export interface OptionValue {
  id: string;
  name: string;
  hexColor?: string;
  hexCode?: string;
  hex_code?: string;
  position?: number;
  images?: OptionValueImage[];
}

export interface ProductOption {
  id: string;
  name: string; // e.g. "Color", "Size", "Material"
  position: number;
  values: OptionValue[];
}

export interface ProductVariant {
  id: string;
  sku: string;
  attributes: Record<string, string>; // e.g. { size: "42", color: "Black" }
  priceOverride?: number | null;
  price?: number | null;
  compareAtPrice?: number | null;
  compare_at_price?: number | null;
  stockQty: number;
  stock?: number;
  active?: boolean;
  imageUrl?: string;
  imageIndex?: number;
}

export interface Product {
  id: string;
  sku: string;
  slug?: string;
  name: string;
  brand?: string;
  countryOfOrigin?: string;
  country_of_origin?: string;
  description: string;
  shortDescription?: string;
  detailedDescription?: string;
  price: number;
  compareAtPrice?: number | null;
  compare_at_price?: number | null;
  basePrice?: number;
  salePrice?: number | null;
  saleStartAt?: string;
  saleEndAt?: string;
  saleEndDate?: string;
  costPrice?: number;
  cost_price?: number;
  taxStatus?: 'taxable' | 'zero_rated' | 'exempt';
  taxRate?: number; // e.g. 16% VAT
  taxClass?: string; // 'standard' | 'reduced' | 'zero_rated' | 'exempt'
  currency?: string;
  category: string;
  subcategoryId?: string;
  tags: string[];
  type: 'physical' | 'digital' | 'service';
  imageUrl: string;
  images?: string[];
  gallery_images?: string[];
  imageAltTexts?: Record<number, string>;
  videoUrl?: string;
  images360?: string[];
  stock: number | null; // null for digital or service
  lowStockThreshold?: number;
  trackInventory?: boolean;
  hasVariants?: boolean;
  options?: ProductOption[];
  colorImages?: Record<string, OptionValueImage[]>;
  color_images?: Record<string, OptionValueImage[]>;
  variantAttributes?: string[]; // e.g. ['size', 'color']
  variantMatrix?: ProductVariant[];
  variants?: ProductVariant[];
  variations?: { name: string; options: string[] }[];
  rating: number;
  reviewsCount: number;
  reviews: Review[];
  digitalFileUrl?: string;
  previousPrice?: number;
  originalPrice?: number;
  original_price?: number;
  backInStockAlert?: boolean;
  taxId?: string;
  status?: 'Active' | 'Inactive' | 'Draft' | 'Archived' | 'scheduled' | 'published' | 'draft' | 'archived';
  publishAt?: string;
  isFeatured?: boolean;
  is_featured?: boolean;
  paymentRestriction?: 'prepaid' | 'cod' | 'both';
  features?: string[];
  specifications?: { key: string; value: string }[];
  specs?: { label: string; value: string }[];
  whatsInTheBox?: string;

  // Category-Specific Fields: Clothes & Wearables
  sizeGuide?: string;
  size_guide?: string;
  hasSizeGuide?: boolean;
  has_size_guide?: boolean;
  sizeGuideType?: string;
  size_guide_type?: string;
  availableSizes?: string[];
  available_sizes?: string[];
  material?: string;
  colorOptions?: string[];
  color_options?: string[];
  careInstructions?: string;
  care_instructions?: string;

  // Category-Specific Fields: Food & Beverages
  ingredients?: string;
  manufacturer?: string;
  allergyInfo?: string[];
  allergyTracesNotes?: string;
  nutritionalInfo?: string;
  storageInstructions?: string;

  // Category-Specific Fields: Perfumes & Beauty Products
  beautyIngredients?: string;
  howToUse?: string;
  beautyManufacturer?: string;
  beautyCountryOfOrigin?: string;
  beautyAllergyInfo?: string[];
  volumeNetWeight?: string;

  // Expiry Date Tracking (Perishable / Dated Products)
  hasExpiryDate?: boolean;
  expiryDate?: string; // YYYY-MM-DD
  batchLotNumber?: string;

  // Sourcing & Supplier Sourcing Links
  supplierId?: string;
  supplierName?: string;
  supplierSku?: string;
  agreedCostPrice?: number;
  leadTimeDays?: number;
  isPrimarySupplier?: boolean;

  // SEO & Social
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
  // Shipping & Logistics
  weightKg?: number;
  dimensionsCm?: { length: number; width: number; height: number };
  shippingClass?: 'standard' | 'fragile' | 'oversized';
  deliveryZones?: string[];
  relatedProducts?: string[];
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariations: Record<string, string>;
}

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  readTime: string;
  date: string;
  author: string;
  imageUrl: string;
}

export interface OrderStatusHistoryEntry {
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'completed' | 'cancelled' | 'pending-cancellation' | string;
  timestamp: string;
  note?: string;
  changedBy?: string;
  emailSent?: boolean;
  deliveryPerson?: string;
  deliveryNote?: string;
  trackingNumber?: string;
}

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  items: {
    id?: string;
    productId: string;
    name: string;
    price: number;
    quantity: number;
    selectedVariations: Record<string, string>;
    type: 'physical' | 'digital' | 'service';
    taxStatus?: 'taxable' | 'zero_rated' | 'exempt';
    taxRate?: number;
    taxClass?: string;
    lineSubtotal?: number;
    lineTax?: number;
    canReview?: boolean;
    hasReviewed?: boolean;
    hasReview?: boolean;
    reviewId?: string | null;
    rating?: number | null;
    review?: {
      id: string;
      productId?: string;
      orderItemId?: string;
      rating: number;
      title?: string;
      body?: string;
      status?: string;
      createdAt?: string;
    } | null;
    image?: string;
    imageUrl?: string;
  }[];
  unreviewedCount?: number;
  hasReviewed?: boolean;
  allReviewed?: boolean;
  reviewedCount?: number;
  total: number;
  subtotal?: number;
  taxTotal?: number;
  shippingFee?: number;
  shippingTaxAmount?: number;
  discountAmount?: number;
  discount?: number;
  tax?: number;
  phone?: string;
  trackingNumber?: string;
  notes?: string;
  status: OrderLifecycleStatus | 'pending' | 'processing' | 'completed' | 'cancelled' | 'pending-cancellation' | 'shipped' | 'delivered' | 'refunded';
  date: string;
  couponCode?: string;
  customNote?: string;
  shippingAddress?: string;
  areaEstate?: string;
  landmark?: string;
  preferredCourier?: 'uber' | 'bolt' | 'pickup_mtaani' | 'any' | string;
  pickupMtaaniPoint?: string;
  deliveryFeeStatus?: 'tbc' | 'quoted' | 'confirmed' | 'waived';
  quotedCourier?: 'uber' | 'bolt' | 'pickup_mtaani' | 'fargo' | 'rider' | string;
  quotedDeliveryFee?: number;
  deliveryQuoteNotes?: string;
  deliveryQuoteConfirmedAt?: string;
  fulfillmentType?: 'delivery' | 'pickup';
  pickupLocation?: string;
  pickupContactPhone?: string;
  pickupEstimatedTime?: string;
  notesHistory?: { id: string; text: string; timestamp: string }[];
  statusHistory?: OrderStatusHistoryEntry[];
  isGuest?: boolean;
  checkoutChannel?: 'whatsapp' | 'web' | 'pos' | string;
  checkoutMode?: 'whatsapp' | 'standard' | string;
  orderSource?: 'whatsapp' | 'website' | 'pos' | string;
  paymentMethod?: 'mpesa' | 'cod' | 'card' | string;
  paymentStatus?: 'unpaid' | 'paid' | 'pending' | 'pending_verification' | 'claimed' | 'partial' | 'refunded' | 'failed' | string;
  paymentReference?: string;
  mpesaPhone?: string;
  isPaid?: boolean;
  paidAt?: string;
  deliveryConfirmed?: boolean;
  deliveredAt?: string;
  deliveryPerson?: string;
  deliveryNote?: string;
  cancellationReason?: string;
  cancellation_reason?: string;
  cancelledBy?: string;
  cancelled_by?: string;
  cancelledAt?: string;
  cancelled_at?: string;
  paymentCollectedBy?: string;
  payment_collected_by?: string;
  paymentCollectedAt?: string;
  payment_collected_at?: string;
  paymentConfirmedBy?: string;
  payment_confirmed_by?: string;
  paymentConfirmedAt?: string;
  payment_confirmed_at?: string;
  paymentAmount?: number;
  payment_amount?: number;
  mpesaReceiptNumber?: string;
  canCancel?: boolean;
  refundClaim?: RefundClaim | null;
  review_request_sent_at?: string | null;
  review_request_status?: 'pending_delay' | 'sent' | 'opted_out' | 'already_reviewed' | 'cancelled';
}

export type OrderLifecycleStatus =
  | 'pending'
  | 'order_received'
  | 'confirmed'
  | 'payment_confirmed'
  | 'processing'
  | 'shipped'
  | 'payment_received'
  | 'completed'
  | 'cancelled'
  | 'refunded';

export interface RefundClaim {
  id: string;
  order_id: string;
  amount: number;
  reason: string;
  payment_reference?: string;
  paymentReference?: string;
  status: 'refund_requested' | 'refund_approved' | 'refund_paid' | 'refund_rejected' | string;
  customer_name?: string;
  customerName?: string;
  customer_email?: string;
  customerEmail?: string;
  customer_phone?: string;
  customerPhone?: string;
  refund_payment_reference?: string;
  refundPaymentReference?: string;
  payout_reference?: string;
  payoutReference?: string;
  approved_by?: string;
  approved_at?: string;
  refunded_by?: string;
  refunded_at?: string;
  rejected_by?: string;
  rejected_at?: string;
  rejection_reason?: string;
  rejectionReason?: string;
  adminNotes?: string;
  admin_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface OrderStatusHistoryRecord {
  id: string;
  order_id: string;
  from_status: string;
  to_status: string;
  changed_by: string;
  note?: string;
  metadata?: any;
  created_at: string;
  timestamp: string;
}

export interface ReviewRequestLog {
  id: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  sentAt: string;
  delayDays: number;
  status: 'sent' | 'opened' | 'clicked' | 'reviewed';
  itemsCount: number;
  clickedProductId?: string;
  reviewedProductId?: string;
}

export interface ReviewRequestSettings {
  enabled: boolean;
  delayDays: number; // Configurable delay (0 for instant/test mode, 3-7 days default 3)
  autoTriggerOnDelivery: boolean;
  incentiveDiscountPercent?: number;
}

export interface CouponItem {
  percent: number;
  expiryDate?: string; // YYYY-MM-DD format or ISO string (e.g. "2027-12-31")
  desc?: string;
  minSpend?: number;
  maxDiscount?: number;
  active?: boolean;
  isActive?: boolean;
}

export type CouponRecord = Record<string, number | CouponItem>;

export interface InventoryAuditLog {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  timestamp: string;
  changeQuantity: number; // e.g., -5, +20
  newStock: number;
  reason: 'manual-update' | 'order-placement' | 'restock' | 'system-init';
  details?: string; // e.g., "Order #1002" or "Manual restock"
}

export type ReturnStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'request_info'
  | 'awaiting_shipment'
  | 'in_transit'
  | 'received'
  | 'inspecting'
  | 'refund_processing'
  | 'completed'
  | 'cancelled'
  | 'pending'
  | 'resolved';

export type ResolutionType = 'refund' | 'replacement' | 'store_credit' | 'none';
export type RefundMethod = 'original_payment' | 'mpesa' | 'store_credit' | 'bank_transfer';
export type ReturnReason =
  | 'damaged_defective'
  | 'wrong_item'
  | 'not_as_described'
  | 'size_fit_issue'
  | 'changed_mind'
  | 'better_price'
  | 'defective'
  | 'bad_fit'
  | 'other';

export type ConditionReported = 'unopened' | 'opened_unused' | 'used' | 'damaged';
export type InspectionOutcome = 'approved' | 'partially_approved' | 'rejected' | 'pending';

export interface ReturnItem {
  id?: string;
  orderItemId?: string;
  productId: string;
  name: string;
  quantity: number;
  price: number;
  selectedVariations?: Record<string, string>;
  reason?: ReturnReason;
  reasonDetail?: string;
  conditionReported?: ConditionReported;
  evidenceImages?: string[];
  inspectionOutcome?: InspectionOutcome;
  inspectionNotes?: string;
  refundLineAmount?: number;
  restockAction?: 'restock_sellable' | 'write_off_damaged' | 'pending';
}

export interface ReturnStatusHistoryEntry {
  id: string;
  returnRequestId: string;
  fromStatus: ReturnStatus;
  toStatus: ReturnStatus;
  changedBy: string;
  note?: string;
  timestamp: string;
}

export interface ReturnPolicy {
  returnWindowDays: number;
  excludedCategories: string[];
  freeReturnReasons: ReturnReason[];
  requiresPhotoEvidence: boolean;
  autoApproveThresholdKes?: number;
  customerPaysReturnShippingOnMindChange: boolean;
}

export interface StoreCreditTransaction {
  id: string;
  customerEmail: string;
  amount: number;
  type: 'credit' | 'debit';
  description: string;
  timestamp: string;
  returnRequestId?: string;
  orderId?: string;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  items: ReturnItem[];
  type: 'refund' | 'exchange' | 'replacement' | 'store_credit';
  resolutionType?: ResolutionType;
  refundMethod?: RefundMethod;
  reason: ReturnReason;
  reasonDetails?: string;
  exchangeVariant?: string;
  status: ReturnStatus;
  dateSubmitted: string;
  requestedAt?: string;
  reviewedAt?: string;
  resolvedAt?: string;
  refundAmount?: number;
  adminNote?: string;
  adminNotes?: string;
  customerNotes?: string;
  userNotes?: string;
  trackingNumber?: string;
  evidenceImages?: string[];
  statusHistory?: ReturnStatusHistoryEntry[];
  mpesaPhoneNumber?: string;
  isFraudFlagged?: boolean;
  fraudFlagReason?: string;
}

export type HeroSlideTemplate =
  | 'two_column'
  | 'bold_editorial'
  | 'minimal_gradient'
  | 'card_split'
  | 'glass_overlay'
  | 'flash_deal'
  | 'dark_luxury';

export interface HeroBanner {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  badge_text?: string;
  badgeText?: string;
  primary_button_text?: string;
  primaryButtonText?: string;
  primary_button_url?: string;
  primaryButtonUrl?: string;
  secondary_button_text?: string;
  secondaryButtonText?: string;
  secondary_button_url?: string;
  secondaryButtonUrl?: string;
  hero_image?: string | null;
  hero_image_url?: string;
  hero_image_full_url?: string;
  heroImage?: string;
  imageUrl?: string;
  background_type?: 'color' | 'image' | 'gradient';
  backgroundType?: 'color' | 'image' | 'gradient';
  background_color?: string;
  backgroundColor?: string;
  bgColor?: string;
  background_gradient?: string;
  backgroundGradient?: string;
  background_image?: string | null;
  background_image_url?: string;
  background_image_full_url?: string;
  backgroundImage?: string;
  bgImageUrl?: string;
  background_position?: 'center' | 'top' | 'bottom' | 'left' | 'right' | string;
  backgroundPosition?: 'center' | 'top' | 'bottom' | 'left' | 'right' | string;
  overlay_enabled?: boolean;
  overlayEnabled?: boolean;
  overlay_color?: string;
  overlayColor?: string;
  bgOverlayColor?: string;
  overlay_opacity?: number;
  overlayOpacity?: number;
  bgOverlayOpacity?: number;
  text_color?: string;
  textColor?: string;
  is_active?: boolean;
  active?: boolean;
  display_order?: number;
  displayOrder?: number;
  start_date?: string | null;
  startDate?: string | null;
  end_date?: string | null;
  endDate?: string | null;
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  updatedAt?: string;
  // Legacy / styling props for backwards compatibility
  templateId?: HeroSlideTemplate;
  tagline?: string;
  ctaText?: string;
  ctaUrl?: string;
  secondaryCtaText?: string;
  secondaryCtaUrl?: string;
  promoCode?: string;
  discountBadge?: string;
  buttonBgColor?: string;
  buttonTextColor?: string;
  primary_button_style?: 'fill' | 'outline';
  primaryButtonStyle?: 'fill' | 'outline';
  primary_button_color?: string;
  primaryButtonColor?: string;
  primary_button_text_color?: string;
  primaryButtonTextColor?: string;
  secondary_button_style?: 'fill' | 'outline';
  secondaryButtonStyle?: 'fill' | 'outline';
  secondary_button_color?: string;
  secondaryButtonColor?: string;
  secondary_button_text_color?: string;
  secondaryButtonTextColor?: string;
  columnLayout?: 'left-content' | 'right-content';
  priceTag?: string;
  priceTagLabel?: string;
}

export type HeroSlide = HeroBanner;

export interface FileAttachment {
  name: string;
  size: number;
  type: string;
  url: string;
}

export interface ClothingMeasurements {
  unit: 'cm' | 'inches';
  bust: number;
  waist: number;
  hips: number;
  shoulderWidth: number;
  sleeveLength: number;
  inseam: number;
  height: number;
  customNotes?: string;
}

export type CustomClothingStatus = 'New' | 'In Review' | 'Quoted' | 'In Progress' | 'Completed' | 'Cancelled';

export interface CustomClothingRequest {
  id: string;
  referenceNo: string;
  fullName: string;
  email: string;
  phone: string;
  garmentType: string;
  otherGarmentType?: string;
  materialSamples?: FileAttachment[];
  designImages?: FileAttachment[];
  designVideos?: FileAttachment[];
  designLinks?: string[];
  measurements: ClothingMeasurements;
  preferredDeadline: string;
  budgetRange?: string;
  additionalNotes?: string;
  deliveryLocation?: string;
  status: CustomClothingStatus;
  adminNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  firstName?: string;
  preferences?: string[];
  couponCode?: string;
  discountPercent?: number;
  source?: string;
  status: 'active' | 'unsubscribed';
  welcomeEmailSent: boolean;
  subscribedAt: string;
}

export interface NewsletterSubscribeResponse {
  success: boolean;
  message: string;
  subscriber?: NewsletterSubscriber;
  couponCode?: string;
  discountPercent?: number;
  welcomeEmailSent?: boolean;
  emailError?: string;
}



