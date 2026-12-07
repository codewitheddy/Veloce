/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ShoppingBag,
  LayoutDashboard,
  User,
  Compass,
  Layers,
  BookOpen,
  Sparkles,
  Sun,
  Moon,
  Heart,
  Search,
  X,
  Menu,
  Globe,
  MapPin,
  Truck,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  Home,
  Phone,
  Type,
  Tag,
  Check,
  Percent,
  Flame,
  ArrowRight,
  Edit3,
  LogOut,
  LogIn
} from 'lucide-react';
import { Product, Category } from '../types';
import { loadCategoriesFromStorage, fetchCategoriesFromBackend } from '../utils/categoryUtils';
import { CurrencyType, formatPrice } from '../lib/currency';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { getProductDiscountInfo } from '../utils/productUtils';
import RealTimeCurrencyConverter from './RealTimeCurrencyConverter';
import VeloceLogo from './VeloceLogo';

interface HeaderProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  cartCount: number;
  userRole: 'customer' | 'admin';
  setUserRole: (role: 'customer' | 'admin') => void;
  wishlistCount: number;
  products?: Product[];
  onSelectProduct?: (product: Product) => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  fontSize?: string;
  onChangeFontSize?: (size: string) => void;
  currency?: CurrencyType;
  onChangeCurrency?: (currency: CurrencyType) => void;
  searchQuery?: string;
  onSearchQueryChange?: (val: string) => void;
  onSelectCategory?: (category: string, subcategory?: string) => void;
  onSelectSale?: () => void;
  activeCategory?: string;
  activeType?: string;
}

const DELIVERY_LOCATIONS = [
  { city: 'Nairobi', country: 'Kenya', flag: '🇰🇪' },
  { city: 'Mombasa', country: 'Kenya', flag: '🇰🇪' },
  { city: 'Kisumu', country: 'Kenya', flag: '🇰🇪' },
  { city: 'Nakuru', country: 'Kenya', flag: '🇰🇪' },
  { city: 'Eldoret', country: 'Kenya', flag: '🇰🇪' },
  { city: 'Dubai', country: 'UAE', flag: '🇦🇪' },
  { city: 'London', country: 'UK', flag: '🇬🇧' },
  { city: 'New York', country: 'USA', flag: '🇺🇸' },
];

export default function Header({
  currentTab,
  setCurrentTab,
  cartCount,
  userRole,
  setUserRole,
  wishlistCount,
  products = [],
  onSelectProduct = () => {},
  darkMode = false,
  onToggleDarkMode = () => {},
  fontSize = 'normal',
  onChangeFontSize = () => {},
  currency = 'KSh',
  onChangeCurrency = () => {},
  searchQuery: searchQueryProp,
  onSearchQueryChange,
  onSelectCategory,
  onSelectSale,
  activeCategory,
  activeType,
}: HeaderProps) {
  const { language, setLanguage, supportedLanguages, t } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const searchQuery = searchQueryProp !== undefined ? searchQueryProp : localSearchQuery;

  const setSearchQuery = (val: string) => {
    setLocalSearchQuery(val);
    if (onSearchQueryChange) {
      onSearchQueryChange(val);
    }
  };

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileSearchSelected, setIsMobileSearchSelected] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCategoryDrawerOpen, setIsCategoryDrawerOpen] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [isCurrencyConverterOpen, setIsCurrencyConverterOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isLocationMenuOpen, setIsLocationMenuOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(DELIVERY_LOCATIONS[0]);
  const [storedCategories, setStoredCategories] = useState<Category[]>(() => loadCategoriesFromStorage());

  const toggleCategoryExpanded = (catId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  // Lock background scroll when any mobile side drawer is active
  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (isMobileMenuOpen || isCategoryDrawerOpen) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
      }
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
      }
    };
  }, [isMobileMenuOpen, isCategoryDrawerOpen]);

  useEffect(() => {
    fetchCategoriesFromBackend().then((cats) => {
      if (cats && Array.isArray(cats)) {
        setStoredCategories(cats);
      }
    });

    const handleCategoriesChanged = (e?: Event) => {
      const customEvent = e as CustomEvent<Category[]>;
      if (customEvent && customEvent.detail && Array.isArray(customEvent.detail)) {
        setStoredCategories(customEvent.detail);
      } else {
        const loaded = loadCategoriesFromStorage();
        if (loaded && loaded.length > 0) {
          setStoredCategories(loaded);
        } else {
          fetchCategoriesFromBackend().then((cats) => {
            if (cats && Array.isArray(cats)) {
              setStoredCategories(cats);
            }
          });
        }
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (!e.key || e.key === 'veloce_categories_v2' || e.key === 'veloce_custom_categories' || e.key === 'veloce_categories_cleared') {
        const loaded = loadCategoriesFromStorage();
        setStoredCategories(loaded);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('veloce_categories_updated', handleCategoriesChanged);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('veloce_categories_updated', handleCategoriesChanged);
    };
  }, []);

  const rootCategories = useMemo(() => {
    // Strictly return active root categories created by admin in storedCategories
    return storedCategories.filter((c) => !c.parentId && c.status === 'Active');
  }, [storedCategories]);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const mobileUserModalRef = useRef<HTMLDivElement>(null);
  const locationMenuRef = useRef<HTMLDivElement>(null);
  const categoryDrawerRef = useRef<HTMLDivElement>(null);
  const categoryButtonRef = useRef<HTMLButtonElement>(null);

  // Close menus on outside click or Escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      const target = event.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setIsSearchOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(target) &&
        (!mobileUserModalRef.current || !mobileUserModalRef.current.contains(target))
      ) {
        setIsUserMenuOpen(false);
      }
      if (locationMenuRef.current && !locationMenuRef.current.contains(target)) {
        setIsLocationMenuOpen(false);
      }
      if (
        categoryDrawerRef.current &&
        !categoryDrawerRef.current.contains(target) &&
        categoryButtonRef.current &&
        !categoryButtonRef.current.contains(target)
      ) {
        setIsCategoryDrawerOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsCategoryDrawerOpen(false);
        setIsSearchOpen(false);
        setIsUserMenuOpen(false);
        setIsLocationMenuOpen(false);
        setIsMobileMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Filter products for live search dropdown
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return products
      .filter((p) => {
        const nameMatch = p.name.toLowerCase().includes(q);
        const skuMatch = p.sku?.toLowerCase().includes(q);
        const catMatch = p.category?.toLowerCase().includes(q);
        return nameMatch || skuMatch || catMatch;
      })
      .slice(0, 6);
  }, [products, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setCurrentTab('store');
      setIsSearchOpen(false);
    }
  };

  const handleCategoryClick = (categoryName?: string, subcategoryName?: string) => {
    if (onSearchQueryChange) {
      onSearchQueryChange('');
    }
    if (onSelectCategory) {
      onSelectCategory(categoryName || 'All', subcategoryName || 'All');
    }
    setCurrentTab('store');
    setIsCategoryDrawerOpen(false);
    setIsMobileMenuOpen(false);
  };

  const handleSaleClick = () => {
    if (onSearchQueryChange) {
      onSearchQueryChange('');
    }
    if (onSelectSale) {
      onSelectSale();
    }
    setCurrentTab('store');
    setIsCategoryDrawerOpen(false);
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full max-w-full flex flex-col shadow-xs font-sans">
      {/* 1. TOP UTILITY BAR (Subtle Slate-900 / Slate-950) */}
      <div className="w-full bg-slate-900 text-slate-300 text-xs px-4 sm:px-6 lg:px-8 py-1.5 border-b border-slate-800 transition-colors">
        <div className="w-full max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Location & Quick Services */}
          <div className="flex items-center gap-2 sm:gap-5 min-w-0 shrink">
            {/* Location Selector */}
            <div className="relative shrink-0" ref={locationMenuRef}>
              <button
                type="button"
                onClick={() => setIsLocationMenuOpen(!isLocationMenuOpen)}
                className="flex items-center gap-1 sm:gap-1.5 text-slate-300 hover:text-white font-medium cursor-pointer transition-colors text-[10px] sm:text-xs whitespace-nowrap"
              >
                <MapPin className="w-3 h-3 text-indigo-400 shrink-0 hidden sm:inline" />
                <span className="text-slate-400 hidden sm:inline">{t('deliverTo')}</span>
                <span className="font-semibold text-white flex items-center gap-1">
                  <span>{selectedLocation.flag}</span>
                  <span className="truncate max-w-[65px] sm:max-w-none">{selectedLocation.city}</span>
                </span>
                <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 shrink-0" />
              </button>

              {isLocationMenuOpen && (
                <div className="absolute left-0 top-full mt-1.5 w-48 bg-slate-900 border border-slate-750 rounded-lg shadow-2xl z-50 py-1.5 animate-in fade-in">
                  <div className="px-3 py-1 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800 mb-1">
                    {t('deliverTo')}
                  </div>
                  {DELIVERY_LOCATIONS.map((loc) => (
                    <button
                      key={loc.city}
                      onClick={() => {
                        setSelectedLocation(loc);
                        setIsLocationMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-slate-800 transition-colors ${
                        selectedLocation.city === loc.city ? 'text-indigo-400 font-bold bg-slate-800/80' : 'text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>{loc.flag}</span>
                        <span>{loc.city}, {loc.country}</span>
                      </span>
                      {selectedLocation.city === loc.city && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Express Delivery */}
            <div className="hidden md:flex items-center gap-1.5 text-slate-400 font-medium text-[11px] sm:text-xs whitespace-nowrap">
              <Truck className="w-3.5 h-3.5 text-indigo-400" />
              <span>{t('expressDelivery')}</span>
            </div>

            {/* Free Returns */}
            <div className="hidden lg:flex items-center gap-1.5 text-slate-400 font-medium text-[11px] sm:text-xs whitespace-nowrap">
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>{t('freeReturns')}</span>
            </div>

            {/* Our Location */}
            <button
              onClick={() => setCurrentTab('support')}
              className="hidden lg:flex items-center gap-1.5 text-slate-400 hover:text-white font-medium text-[11px] sm:text-xs whitespace-nowrap cursor-pointer transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-indigo-400" />
              <span>{t('ourLocation')}</span>
            </button>
          </div>

          {/* Right: Currency, Language */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 notranslate" translate="no">

            {/* Currency Selector */}
            <div className="relative shrink-0 notranslate" translate="no">
              <select
                value={currency}
                onChange={(e) => onChangeCurrency(e.target.value as CurrencyType)}
                aria-label="Currency Selector"
                className="bg-slate-800 border border-slate-700 hover:border-slate-500 rounded px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-white cursor-pointer focus:outline-none appearance-none pr-5 notranslate"
                translate="no"
              >
                <option value="KSh" className="bg-slate-900 text-white">KES</option>
                <option value="USD" className="bg-slate-900 text-white">USD</option>
                <option value="EUR" className="bg-slate-900 text-white">EUR</option>
                <option value="GBP" className="bg-slate-900 text-white">GBP</option>
                <option value="AED" className="bg-slate-900 text-white">AED</option>
                <option value="CAD" className="bg-slate-900 text-white">CAD</option>
                <option value="AUD" className="bg-slate-900 text-white">AUD</option>
                <option value="CNY" className="bg-slate-900 text-white">CNY</option>
                <option value="JPY" className="bg-slate-900 text-white">JPY</option>
                <option value="KRW" className="bg-slate-900 text-white">KRW</option>
                <option value="INR" className="bg-slate-900 text-white">INR</option>
                <option value="ZAR" className="bg-slate-900 text-white">ZAR</option>
                <option value="UGX" className="bg-slate-900 text-white">UGX</option>
                <option value="TZS" className="bg-slate-900 text-white">TZS</option>
              </select>
              <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Multi-Language Selector */}
            <div className="relative shrink-0 notranslate" translate="no">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
                aria-label="Select Language"
                className="bg-slate-800 border border-slate-700 hover:border-slate-500 rounded px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-white cursor-pointer focus:outline-none appearance-none pr-5 shrink-0 notranslate"
                translate="no"
              >
                {supportedLanguages.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-slate-900 text-white">
                    {lang.flag} {lang.code.toUpperCase()}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {/* 2. MAIN NAVBAR (Crisp Surface Background with Indigo Brand Elements) */}
      <div className="w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white px-4 sm:px-6 lg:px-8 py-2 sm:py-2.5 xl:py-3 transition-colors">
        <div className="w-full max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-4 lg:gap-5 xl:gap-8">
          {/* Brand Logo: VELOCE / ROPENIX */}
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/"
              onClick={(e) => { e.preventDefault(); setCurrentTab('home'); }}
              className="flex items-center gap-1.5 cursor-pointer text-left focus:outline-none select-none group"
            >
              <VeloceLogo size="sm" className="sm:hidden" light={false} />
              <VeloceLogo size="md" className="hidden sm:flex" light={false} />
            </a>
          </div>

          {/* Center Search Bar with Integrated Primary CTA Button */}
          <div className="flex-1 max-w-xl xl:max-w-2xl relative hidden md:block min-w-0" ref={searchContainerRef}>
            <form onSubmit={handleSearchSubmit} className="flex items-stretch w-full">
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  onFocus={() => setIsSearchOpen(true)}
                  placeholder={t('searchPlaceholder')}
                  className="w-full h-10 xl:h-11 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 text-xs lg:text-sm px-3.5 xl:px-4 rounded-l-md focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                aria-label={t('searchAction')}
                className="h-10 xl:h-11 px-4 xl:px-5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold rounded-r-md flex items-center justify-center cursor-pointer transition-colors shadow-xs border-y border-r border-indigo-600 hover:border-indigo-700 shrink-0"
              >
                <Search className="w-4 h-4 xl:w-5 xl:h-5 text-white stroke-[2.5]" />
              </button>
            </form>

            {/* Live Search Autocomplete Dropdown */}
            {isSearchOpen && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-2xl overflow-hidden z-50 max-h-96 overflow-y-auto">
                <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-850">
                  <span>{t('productsMatching', { query: searchQuery })}</span>
                  <span className="font-semibold">{filteredProducts.length} {t('results')}</span>
                </div>

                {filteredProducts.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    {t('noProductsFound')}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredProducts.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (onSelectProduct) {
                            onSelectProduct(product);
                          }
                          setIsSearchOpen(false);
                          setSearchQuery('');
                        }}
                        className="w-full p-2.5 flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                      >
                        <img
                          src={product.imageUrl || product.images?.[0] || (product as any).image || '/placeholder-product.png'}
                          alt={product.name}
                          width={40}
                          height={40}
                          loading="eager"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 object-contain rounded bg-slate-50 dark:bg-slate-800 p-0.5 shrink-0 border border-slate-200 dark:border-slate-700"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-slate-900 dark:text-white truncate">{product.name}</p>
                          <span className="text-[10px] text-indigo-600 dark:text-indigo-400 uppercase font-mono">{product.category}</span>
                        </div>
                        <div className="text-right shrink-0 flex flex-col items-end">
                          {(() => {
                            const { hasDiscount, originalPrice: originalPriceVal } = getProductDiscountInfo(product);
                            return (
                              <>
                                {hasDiscount && originalPriceVal && (
                                  <div className="flex items-center gap-1">
                                    <span className="bg-rose-500 text-white text-[8px] font-mono font-bold px-1 rounded uppercase">SALE</span>
                                    <span className="font-mono text-[10px] text-slate-400 line-through">
                                      {formatPrice(originalPriceVal, currency)}
                                    </span>
                                  </div>
                                )}
                                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                                  {formatPrice(product.price, currency)}
                                </span>
                              </>
                            );
                          })()}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Action Icons: User Account, Wishlist, Your Cart */}
          <div className="flex items-center gap-1 sm:gap-3 lg:gap-4 xl:gap-6 shrink-0">
            {/* Mobile Search Toggle Button */}
            <button
              onClick={() => setIsMobileSearchSelected(true)}
              aria-label="Open mobile search"
              className="flex md:hidden p-1.5 sm:p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* User Account & Roles Portal */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-1 sm:gap-2 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer focus:outline-none select-none py-1 transition-colors"
                aria-label="User account menu"
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0">
                  <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <div className="hidden lg:flex flex-col items-start leading-tight max-w-[125px] xl:max-w-[170px]">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate w-full">
                    {isAuthenticated && user?.name ? t('welcome') : t('account')}
                  </span>
                  <span className="text-[11px] xl:text-xs font-bold tracking-wider uppercase text-slate-900 dark:text-white flex items-center gap-1 max-w-full">
                    <span className="truncate">{isAuthenticated && user?.name ? `${user.name.split(' ')[0].toUpperCase()}` : t('myAccount')}</span> <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                  </span>
                </div>
              </button>

              {/* 1. Desktop Anchored Dropdown (lg: and above) */}
              {isUserMenuOpen && (
                <div className="hidden lg:block absolute right-0 top-full mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-2 text-sm text-slate-700 dark:text-slate-200 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="p-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-slate-900 dark:text-white text-sm truncate">
                        {isAuthenticated && user ? (user.name || 'Valued Member') : 'Store Guest'}
                      </p>
                      {isAuthenticated && user?.role === 'admin' && (
                        <span className="bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-[9px] font-bold px-1.5 py-0.5 rounded border border-indigo-200 dark:border-indigo-800 uppercase tracking-wider shrink-0">
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {isAuthenticated && user ? user.email : 'Sign in to access your orders & wishlist'}
                    </p>
                  </div>

                  <a
                    href="/track"
                    onClick={(e) => { e.preventDefault(); setCurrentTab('track'); setIsUserMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    <Truck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{t('trackOrders')}</span>
                  </a>

                  <a
                    href="/account"
                    onClick={(e) => { e.preventDefault(); setCurrentTab('user'); setIsUserMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    <User className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>{isAuthenticated ? t('customerProfile') : 'Sign In / Register'}</span>
                  </a>

                  {isAuthenticated && user?.role === 'admin' && (
                    <a
                      href="/admin"
                      onClick={(e) => { e.preventDefault(); setCurrentTab('admin'); setIsUserMenuOpen(false); }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Admin Dashboard</span>
                    </a>
                  )}

                  {isAuthenticated && (
                    <button
                      onClick={() => {
                        logout();
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 text-xs font-medium text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>Sign Out</span>
                    </button>
                  )}

                  {/* Font Scaling Options */}
                  <div className="pt-2 mt-1 border-t border-slate-100 dark:border-slate-800">
                    <div className="px-3 py-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1.5"><Type className="w-3.5 h-3.5" /> {t('textSize')}</span>
                      <select
                        value={fontSize}
                        onChange={(e) => onChangeFontSize(e.target.value)}
                        className="bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-[10px] rounded-lg px-1.5 py-0.5 border border-slate-200 dark:border-slate-700 focus:outline-none cursor-pointer"
                      >
                        <option value="small">{t('small')}</option>
                        <option value="normal">{t('normal')}</option>
                        <option value="medium">{t('medium')}</option>
                        <option value="large">{t('large')}</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. Mobile / Tablet Centered Modal (Guaranteed 100% Viewport Center via React Portal) */}
              {isUserMenuOpen && typeof document !== 'undefined' && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 lg:hidden animate-in fade-in duration-150">
                  {/* Fullscreen Backdrop */}
                  <div
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
                    onClick={() => setIsUserMenuOpen(false)}
                    aria-hidden="true"
                  />

                  {/* Centered Modal Box */}
                  <div
                    ref={mobileUserModalRef}
                    className="relative z-10 w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 text-sm text-slate-700 dark:text-slate-200 animate-in zoom-in-95 duration-150"
                  >
                    <div className="p-2 border-b border-slate-100 dark:border-slate-800 mb-3 flex items-center justify-between">
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-slate-900 dark:text-white text-base truncate">
                            {isAuthenticated && user ? (user.name || 'Valued Member') : 'Store Guest'}
                          </p>
                          {isAuthenticated && user?.role === 'admin' && (
                            <span className="bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-[9px] font-bold px-1.5 py-0.5 rounded border border-indigo-200 dark:border-indigo-800 uppercase tracking-wider shrink-0">
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {isAuthenticated && user ? user.email : 'Sign in to access your orders & wishlist'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsUserMenuOpen(false)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        aria-label="Close user menu"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      onClick={() => {
                        setCurrentTab('track');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                    >
                      <Truck className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{t('trackOrders')}</span>
                    </button>

                    <button
                      onClick={() => {
                        setCurrentTab('user');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                    >
                      <User className="w-4 h-4 text-indigo-500 shrink-0" />
                      <span>{isAuthenticated ? t('customerProfile') : 'Sign In / Register'}</span>
                    </button>

                    {isAuthenticated && user?.role === 'admin' && (
                      <button
                        onClick={() => {
                          setCurrentTab('admin');
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center gap-2.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                      >
                        <LayoutDashboard className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span>Admin Dashboard</span>
                      </button>
                    )}

                    {isAuthenticated && (
                      <button
                        onClick={() => {
                          logout();
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-rose-500 shrink-0" />
                        <span>Sign Out</span>
                      </button>
                    )}

                    {/* Font Scaling Options */}
                    <div className="pt-2.5 mt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="px-3 py-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1.5"><Type className="w-3.5 h-3.5" /> {t('textSize')}</span>
                        <select
                          value={fontSize}
                          onChange={(e) => onChangeFontSize(e.target.value)}
                          className="bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px] rounded-lg px-2 py-1 border border-slate-200 dark:border-slate-700 focus:outline-none cursor-pointer"
                        >
                          <option value="small">{t('small')}</option>
                          <option value="normal">{t('normal')}</option>
                          <option value="medium">{t('medium')}</option>
                          <option value="large">{t('large')}</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>,
                document.body
              )}
            </div>

            {/* WISHLIST with Badge (Desktop & Tablet) */}
            <button
              onClick={() => setCurrentTab('user')}
              className="hidden sm:flex flex-col items-center justify-center cursor-pointer group focus:outline-none select-none relative"
            >
              <div className="relative">
                <Heart className="w-6 h-6 text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-indigo-600 text-white font-bold text-[10px] w-4 h-4 rounded-full flex items-center justify-center shadow-xs">
                    {wishlistCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 mt-1 transition-colors">
                {t('wishlist')}
              </span>
            </button>

            {/* YOUR CART with Badge */}
            <button
              onClick={() => setCurrentTab('checkout')}
              className="flex flex-col items-center justify-center cursor-pointer group focus:outline-none select-none relative p-1 sm:p-0"
              aria-label="View shopping cart"
            >
              <div className="relative">
                <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6 text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1.5 sm:-top-1.5 sm:-right-2 bg-indigo-600 text-white font-bold text-[9px] sm:text-[10px] w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full flex items-center justify-center shadow-xs">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:block text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 mt-1 transition-colors">
                {t('yourCart')}
              </span>
            </button>

            {/* Mobile Hamburger Toggle */}
            <button
              onClick={() => {
                setIsCategoryDrawerOpen(false);
                setIsMobileMenuOpen(!isMobileMenuOpen);
              }}
              className="flex lg:hidden p-1.5 sm:p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* 3. CATEGORY & SPECIALS SUB-NAVBAR */}
      <div className="hidden sm:block w-full max-w-full bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 px-2.5 sm:px-6 lg:px-8 py-1.5 select-none shadow-2xs overflow-hidden">
        <div className="w-full max-w-[1440px] mx-auto flex items-center justify-between gap-1.5 sm:gap-3 lg:gap-4 py-0.5">
          {/* Left Category Button & Navigation Links */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
            {/* ALL CATEGORIES Button */}
            <button
              ref={categoryButtonRef}
              onClick={() => {
                setIsMobileMenuOpen(false);
                setIsCategoryDrawerOpen(!isCategoryDrawerOpen);
              }}
              className="flex items-center gap-1.5 sm:gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs sm:text-sm px-2.5 sm:px-3.5 xl:px-4 py-1.5 rounded-md cursor-pointer transition-all shrink-0 shadow-xs border border-indigo-700"
            >
              <Menu className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-100 shrink-0" />
              <span className="uppercase tracking-wider whitespace-nowrap text-[10px] sm:text-xs">{t('allCategories')}</span>
            </button>

            {/* Navigation Links: Shop Link and a maximum of 3 categories */}
            <div className="flex items-center gap-1 xl:gap-1.5 overflow-x-auto no-scrollbar scrollbar-none min-w-0 flex-1">
              {/* Shop Link */}
              <button
                type="button"
                onClick={() => handleCategoryClick('All')}
                className={`px-2 lg:px-2.5 xl:px-3 py-1 text-[11px] lg:text-xs xl:text-[13px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  currentTab === 'store' && activeType !== 'sale' && (!activeCategory || activeCategory === 'All')
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/40'
                }`}
              >
                <span>{language === 'en' ? 'Shop' : t('store')}</span>
              </button>

              {/* Maximum of 3 Categories */}
              {rootCategories.slice(0, 3).map((cat) => {
                const isCatActive = currentTab === 'store' && activeType !== 'sale' && activeCategory === cat.name;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryClick(cat.name)}
                    className={`px-2 lg:px-2.5 xl:px-3 py-1 text-[11px] lg:text-xs xl:text-[13px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isCatActive
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/40'
                    }`}
                  >
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Highlights: NEW RELEASES (Tablet/Desktop only) & CLEARANCE SALE Tabs */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              onClick={() => handleCategoryClick('All')}
              className="hidden sm:inline-flex bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-medium text-[11px] xl:text-xs px-2.5 xl:px-3.5 py-1.5 rounded uppercase tracking-wider cursor-pointer shadow-3xs transition-colors whitespace-nowrap shrink-0"
            >
              {t('newReleases')}
            </button>
            <button
              onClick={handleSaleClick}
              className={`font-medium text-[10px] sm:text-[11px] xl:text-xs px-2.5 xl:px-3.5 py-1.5 rounded uppercase tracking-wider cursor-pointer shadow-xs transition-colors whitespace-nowrap shrink-0 ${
                currentTab === 'store' && activeType === 'sale'
                  ? 'bg-amber-600 text-white ring-2 ring-amber-400'
                  : 'bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white'
              }`}
            >
              {t('clearanceSale')}
            </button>
          </div>
        </div>
      </div>

      {/* ALL CATEGORIES DESKTOP MEGA MENU DROPDOWN */}
      {isCategoryDrawerOpen && (
        <div className="hidden lg:block">
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in"
            onClick={() => setIsCategoryDrawerOpen(false)}
            aria-hidden="true"
          />
          <div
            ref={categoryDrawerRef}
            className="relative z-50 w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 p-6 shadow-2xl animate-in slide-in-from-top-2 duration-200 max-h-[calc(100vh-140px)] overflow-y-auto"
          >
            <div className="w-full max-w-[1440px] mx-auto">
              {rootCategories.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
                  {rootCategories.map((rootCat) => {
                    const childSubs = storedCategories.filter(
                      (c) => c.parentId === rootCat.id && c.status === 'Active'
                    );
                    return (
                      <div key={rootCat.id} className="space-y-2">
                        <h4 className="text-xs uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2 font-medium flex items-center gap-2">
                          <button
                            onClick={() => handleCategoryClick(rootCat.name)}
                            className="hover:text-indigo-800 dark:hover:text-indigo-300 text-left font-medium transition-colors flex items-center gap-1.5 group cursor-pointer"
                          >
                            <span className="group-hover:underline">{rootCat.name}</span>
                          </button>
                        </h4>
                        {childSubs.length > 0 ? (
                          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 font-normal">
                            {childSubs.map((sub) => (
                              <li key={sub.id}>
                                <button
                                  onClick={() => handleCategoryClick(rootCat.name, sub.name)}
                                  className="hover:text-indigo-600 dark:hover:text-indigo-300 text-left cursor-pointer transition-colors hover:translate-x-0.5 transform block"
                                >
                                  {sub.name}
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-slate-400 italic font-light">Catalog collection</p>
                        )}
                      </div>
                    );
                  })}

                  <div className="space-y-2">
                    <h4 className="text-xs uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2 font-medium flex items-center gap-2">
                      {t('quickPortals')}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 font-normal">
                      <li>
                        <button
                          onClick={() => handleCategoryClick()}
                          className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline cursor-pointer"
                        >
                          {t('allProductsCatalog')}
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => {
                            setCurrentTab('services');
                            setIsCategoryDrawerOpen(false);
                          }}
                          className="hover:text-indigo-600 dark:hover:text-indigo-300 font-normal cursor-pointer"
                        >
                          {t('storeServices')}
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => {
                            setCurrentTab('user');
                            setIsCategoryDrawerOpen(false);
                          }}
                          className="hover:text-indigo-600 dark:hover:text-indigo-300 font-normal cursor-pointer"
                        >
                          {t('orderTracking')}
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => {
                            setCurrentTab('support');
                            setIsCategoryDrawerOpen(false);
                          }}
                          className="hover:text-indigo-600 dark:hover:text-indigo-300 font-normal cursor-pointer"
                        >
                          {t('supportFaq')}
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => {
                            setCurrentTab('blog');
                            setIsCategoryDrawerOpen(false);
                          }}
                          className="hover:text-indigo-600 dark:hover:text-indigo-300 font-normal cursor-pointer"
                        >
                          {t('insights')}
                        </button>
                      </li>
                      <li>
                        <button
                          onClick={() => {
                            setCurrentTab('contact');
                            setIsCategoryDrawerOpen(false);
                          }}
                          className="hover:text-indigo-600 dark:hover:text-indigo-300 font-normal cursor-pointer"
                        >
                          {t('contactUs')}
                        </button>
                      </li>
                    </ul>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center flex flex-col items-center justify-center gap-2">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    No custom categories created yet.
                  </p>
                  <p className="text-xs text-slate-500 max-w-md font-light">
                    Categories created in the Admin Dashboard will automatically appear here.
                  </p>
                  <button
                    onClick={() => {
                      setCurrentTab('store');
                      setIsCategoryDrawerOpen(false);
                    }}
                    className="mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer shadow-xs"
                  >
                    {t('backToStore')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ALL CATEGORIES MOBILE SIDE DRAWER (Left Drawer with White Background) */}
      {isCategoryDrawerOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] lg:hidden animate-in fade-in duration-200">
          {/* Fullscreen Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsCategoryDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Left Side Drawer Panel */}
          <div
            className="fixed inset-y-0 left-0 z-50 w-[85vw] max-w-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col h-full overflow-hidden animate-in slide-in-from-left duration-300 border-r border-slate-200 dark:border-slate-800"
          >
            {/* Header */}
            <div className="p-4 border-b border-slate-150 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-medium uppercase tracking-wider text-slate-900 dark:text-white leading-tight font-mono">
                    {t('allCategories')}
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-light">
                    Browse departments &amp; collections
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close categories drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Categories List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white dark:bg-slate-900">
              {/* Quick Actions (Full width on mobile, stacked 1 per row) */}
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => handleCategoryClick()}
                  className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-medium flex items-center gap-2 hover:bg-indigo-100/70 active:scale-[0.99] transition-all cursor-pointer text-left outline-none focus:outline-none"
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  <span className="truncate">{t('allProductsCatalog')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaleClick}
                  className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 text-xs font-medium flex items-center gap-2 hover:bg-amber-100/70 active:scale-[0.99] transition-all cursor-pointer text-left outline-none focus:outline-none"
                >
                  <Flame className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  <span className="truncate">{t('clearanceSale')}</span>
                </button>
              </div>

              {/* Departments List with Seamless, Borderless Rows - 1 per row on mobile */}
              <div className="space-y-1">
                <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400 dark:text-slate-500 px-2 mb-1.5">
                  Departments ({rootCategories.length})
                </p>
                {rootCategories.length > 0 ? (
                  <div className="grid grid-cols-1 gap-1">
                    {rootCategories.map((rootCat) => {
                      const childSubs = storedCategories.filter(
                        (c) => c.parentId === rootCat.id && c.status === 'Active'
                      );
                      const isExpanded = !!expandedCategories[rootCat.id];
                      return (
                        <div
                          key={rootCat.id}
                          className="rounded-xl overflow-hidden transition-colors"
                        >
                          <div className="flex items-center justify-between py-2 px-3 rounded-xl hover:bg-slate-100/70 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800 transition-colors">
                            <button
                              type="button"
                              onClick={() => handleCategoryClick(rootCat.name)}
                              className="flex-1 text-left text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer truncate outline-none focus:outline-none"
                            >
                              {rootCat.name}
                            </button>
                            {childSubs.length > 0 && (
                              <button
                                type="button"
                                onClick={(e) => toggleCategoryExpanded(rootCat.id, e)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 dark:hover:text-slate-200 dark:hover:bg-slate-700/50 transition-colors cursor-pointer ml-1.5 shrink-0 outline-none focus:outline-none"
                                aria-label={`Toggle ${rootCat.name} subcategories`}
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-indigo-600 dark:text-indigo-400 stroke-[1.5]" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 stroke-[1.5]" />
                                )}
                              </button>
                            )}
                          </div>
                          {childSubs.length > 0 && isExpanded && (
                            <div className="bg-slate-50/70 dark:bg-slate-850/60 rounded-xl my-1 py-1.5 px-2 space-y-0.5 animate-in slide-in-from-top-1 duration-150">
                              {childSubs.map((sub) => (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => handleCategoryClick(rootCat.name, sub.name)}
                                  className="w-full text-left py-2 px-2.5 rounded-lg text-xs font-normal text-slate-600 dark:text-slate-400 hover:text-indigo-600 hover:bg-white dark:hover:bg-slate-800 transition-colors flex items-center justify-between cursor-pointer outline-none focus:outline-none"
                                >
                                  <span className="truncate">{sub.name}</span>
                                  <ChevronRight className="w-3 h-3 text-slate-300 dark:text-slate-600 shrink-0 ml-1" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400 font-light italic">
                    No categories configured yet.
                  </div>
                )}
              </div>

              {/* Quick Portals Links (Clean, Borderless, Outline-Free) */}
              <div className="pt-3 border-t border-slate-150 dark:border-slate-800 space-y-1">
                <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400 dark:text-slate-500 px-2 mb-1.5">
                  Quick Portals
                </p>
                <div className="grid grid-cols-2 gap-1.5 text-xs font-normal">
                  <button
                    type="button"
                    onClick={() => { setCurrentTab('services'); setIsCategoryDrawerOpen(false); }}
                    className="p-2 rounded-lg text-left text-slate-600 dark:text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-slate-800 transition-colors cursor-pointer truncate outline-none focus:outline-none"
                  >
                    {t('storeServices')}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentTab('user'); setIsCategoryDrawerOpen(false); }}
                    className="p-2 rounded-lg text-left text-slate-600 dark:text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-slate-800 transition-colors cursor-pointer truncate outline-none focus:outline-none"
                  >
                    {t('orderTracking')}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentTab('support'); setIsCategoryDrawerOpen(false); }}
                    className="p-2 rounded-lg text-left text-slate-600 dark:text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-slate-800 transition-colors cursor-pointer truncate outline-none focus:outline-none"
                  >
                    {t('supportFaq')}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentTab('blog'); setIsCategoryDrawerOpen(false); }}
                    className="p-2 rounded-lg text-left text-slate-600 dark:text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-slate-800 transition-colors cursor-pointer truncate outline-none focus:outline-none"
                  >
                    {t('insights')}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setCurrentTab('contact'); setIsCategoryDrawerOpen(false); }}
                    className="p-2 rounded-lg text-left text-slate-600 dark:text-slate-400 hover:text-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-slate-800 transition-colors cursor-pointer truncate outline-none focus:outline-none"
                  >
                    {t('contactUs')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MOBILE NAVIGATION SIDE DRAWER (Right Drawer with Pure White Background) */}
      {isMobileMenuOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] lg:hidden animate-in fade-in duration-200">
          {/* Fullscreen Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Right Side Drawer Panel */}
          <div
            className="fixed inset-y-0 right-0 z-50 w-[85vw] max-w-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col h-full overflow-hidden animate-in slide-in-from-right duration-300 border-l border-slate-200 dark:border-slate-800"
          >
            {/* Drawer Header */}
            <div className="p-4 border-b border-slate-150 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 shrink-0">
              <div className="flex items-center gap-2">
                <VeloceLogo size="sm" light={darkMode} />
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white dark:bg-slate-900">
              {/* Navigation Cards Grid */}
              <div>
                <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400 dark:text-slate-500 px-1 mb-2">
                  Navigation
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <a
                    href="/"
                    onClick={(e) => { e.preventDefault(); setCurrentTab('home'); setIsMobileMenuOpen(false); }}
                    className={`w-full p-3 rounded-xl text-left text-xs font-medium transition-all cursor-pointer flex flex-row items-center gap-3 ${
                      currentTab === 'home'
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                        : 'bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <Home className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>{t('overview')}</span>
                  </a>
                  <a
                    href="/store"
                    onClick={(e) => { e.preventDefault(); setCurrentTab('store'); setIsMobileMenuOpen(false); }}
                    className={`w-full p-3 rounded-xl text-left text-xs font-medium transition-all cursor-pointer flex flex-row items-center gap-3 ${
                      currentTab === 'store'
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                        : 'bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>{t('store')}</span>
                  </a>
                  <a
                    href="/services"
                    onClick={(e) => { e.preventDefault(); setCurrentTab('services'); setIsMobileMenuOpen(false); }}
                    className={`w-full p-3 rounded-xl text-left text-xs font-medium transition-all cursor-pointer flex flex-row items-center gap-3 ${
                      currentTab === 'services'
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                        : 'bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>{t('services')}</span>
                  </a>
                  <a
                    href="/blog"
                    onClick={(e) => { e.preventDefault(); setCurrentTab('blog'); setIsMobileMenuOpen(false); }}
                    className={`w-full p-3 rounded-xl text-left text-xs font-medium transition-all cursor-pointer flex flex-row items-center gap-3 ${
                      currentTab === 'blog'
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                        : 'bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>{t('insights')}</span>
                  </a>
                </div>
              </div>

              {/* Direct Categories Trigger from Menu */}
              {rootCategories.length > 0 && (
                <div className="pt-3 border-t border-slate-150 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400 dark:text-slate-500">
                      Browse Categories
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setIsCategoryDrawerOpen(true);
                      }}
                      className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:underline cursor-pointer flex items-center gap-0.5"
                    >
                      <span>All categories</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {rootCategories.slice(0, 8).map((cat) => {
                      const childSubs = storedCategories.filter(
                        (c) => c.parentId === cat.id && c.status === 'Active'
                      );
                      const isExpanded = !!expandedCategories[cat.id];
                      
                      return (
                        <div key={cat.id}>
                          <div className="flex items-center justify-between py-1.5 px-1 rounded-lg hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                            <button
                              type="button"
                              onClick={() => handleCategoryClick(cat.name)}
                              className="flex-1 text-left text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer outline-none focus:outline-none"
                            >
                              {cat.name}
                            </button>
                            {childSubs.length > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCategoryExpanded(cat.id, e);
                                }}
                                className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer ml-1 shrink-0 outline-none focus:outline-none"
                                aria-label={`Toggle ${cat.name} subcategories`}
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                          
                          {/* Nested Subcategories */}
                          {childSubs.length > 0 && isExpanded && (
                            <div className="ml-3 border-l border-slate-200 dark:border-slate-700 pl-2 space-y-0.5 mt-0.5">
                              {childSubs.map((sub) => (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => handleCategoryClick(cat.name, sub.name)}
                                  className="w-full text-left py-1.5 px-1 rounded-lg text-xs font-normal text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer outline-none focus:outline-none"
                                >
                                  {sub.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quick Settings: Language & Currency in White Inputs */}
              <div className="pt-3 border-t border-slate-150 dark:border-slate-800 space-y-3 notranslate" translate="no">
                <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400 dark:text-slate-500">
                  Preferences
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                      {t('currency') || 'Currency'}
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => onChangeCurrency(e.target.value as CurrencyType)}
                      aria-label="Mobile Select Currency"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 text-xs font-normal text-slate-900 dark:text-white cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 notranslate"
                      translate="no"
                    >
                      <option value="KSh">KES (KSh)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="AED">AED</option>
                      <option value="CAD">CAD</option>
                      <option value="AUD">AUD</option>
                      <option value="CNY">CNY</option>
                      <option value="JPY">JPY</option>
                      <option value="KRW">KRW</option>
                      <option value="INR">INR</option>
                      <option value="ZAR">ZAR</option>
                      <option value="UGX">UGX</option>
                      <option value="TZS">TZS</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                      {t('language') || 'Language'}
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as any)}
                      aria-label="Mobile Select Language"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 text-xs font-normal text-slate-900 dark:text-white cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 notranslate"
                      translate="no"
                    >
                      {supportedLanguages.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.flag} {lang.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Track Orders & Support Shortcuts */}
              <div className="pt-3 border-t border-slate-150 dark:border-slate-800 space-y-2">
                <button
                  type="button"
                  onClick={() => { setCurrentTab('user'); setIsMobileMenuOpen(false); }}
                  className="w-full p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center justify-between transition-colors shadow-3xs cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Truck className="w-4 h-4 text-emerald-600" />
                    <span>Track Orders &amp; Delivery</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => { setCurrentTab('contact'); setIsMobileMenuOpen(false); }}
                  className="w-full p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium flex items-center justify-between transition-colors shadow-3xs cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-indigo-600" />
                    <span>Client Concierge &amp; FAQ</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Mobile Search Overlay Modal */}
      {isMobileSearchSelected && (
        <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-sm flex flex-col p-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1">
              <input
                type="text"
                autoFocus
                placeholder="What are you looking for?"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-11 bg-slate-900 border border-slate-700 text-white text-sm rounded-lg px-4 focus:outline-none focus:border-indigo-500"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              onClick={() => setIsMobileSearchSelected(false)}
              className="text-sm font-bold text-slate-300 hover:text-white px-2 py-1 cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2">
            {filteredProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (onSelectProduct) {
                    onSelectProduct(p);
                  }
                  setIsMobileSearchSelected(false);
                  setSearchQuery('');
                }}
                className="w-full p-3 bg-slate-900 border border-slate-800 rounded-lg flex items-center gap-3 text-left hover:bg-slate-850 cursor-pointer"
              >
                <img
                  src={p.imageUrl || p.images?.[0] || (p as any).image || '/placeholder-product.png'}
                  alt={p.name}
                  width={48}
                  height={48}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 object-contain bg-white rounded p-1 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">{p.name}</p>
                  <p className="text-xs text-indigo-400 font-mono">{p.category}</p>
                </div>
                <div className="text-right shrink-0 flex flex-col items-end">
                  {(() => {
                    const { hasDiscount, originalPrice: originalPriceVal } = getProductDiscountInfo(p);
                    return (
                      <>
                        {hasDiscount && originalPriceVal && (
                          <div className="flex items-center gap-1">
                            <span className="bg-rose-500 text-white text-[8px] font-mono font-bold px-1 rounded uppercase">SALE</span>
                            <span className="font-mono text-xs text-slate-400 line-through">
                              {formatPrice(originalPriceVal, currency)}
                            </span>
                          </div>
                        )}
                        <span className="font-mono text-sm font-bold text-white">
                          {formatPrice(p.price, currency)}
                        </span>
                      </>
                    );
                  })()}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <RealTimeCurrencyConverter
        isOpen={isCurrencyConverterOpen}
        onClose={() => setIsCurrencyConverterOpen(false)}
        activeCurrency={currency}
        onChangeCurrency={onChangeCurrency}
      />
    </header>
  );
}
