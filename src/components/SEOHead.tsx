/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { useSEO, SEOConfig } from '../hooks/useSEO';
import { Product, BlogPost } from '../types';
import { useSiteSettings } from '../context/SiteSettingsContext';

interface SEOHeadProps {
  currentTab: string;
  selectedProduct?: Product | null;
  selectedCategory?: string;
  selectedSubcategory?: string;
  selectedBrand?: string;
  searchQuery?: string;
  products?: Product[];
  blogs?: BlogPost[];
}

export const SEOHead: React.FC<SEOHeadProps> = ({
  currentTab,
  selectedProduct,
  selectedCategory,
  selectedSubcategory,
  selectedBrand,
  searchQuery,
  products = [],
  blogs = [],
}) => {
  const { settings } = useSiteSettings();
  const BASE_URL = (settings?.seo?.canonical_base_url || 'https://ropenix.co.ke').replace(/\/+$/, '');
  const siteName = settings?.general?.site_name || 'Ropenix Collections';

  const seoConfig = useMemo<SEOConfig>(() => {
    // 1. Individual Product Page
    if (selectedProduct) {
      const productName = selectedProduct.name || (selectedProduct as any).title || 'Product Detail';
      const productImage = selectedProduct.imageUrl || (selectedProduct as any).image || settings?.seo?.og_image_url || `${BASE_URL}/og-image.png`;
      const gallery = selectedProduct.images || selectedProduct.gallery_images || [];
      const productCanonical = `${BASE_URL}/store?product=${encodeURIComponent(String(selectedProduct.id))}`;
      const priceNum = Number(selectedProduct.price || 0);
      const priceLabel = priceNum > 0 ? `KSh ${priceNum.toLocaleString('en-KE')}` : 'KES Pricing';
      const isAvailable =
        selectedProduct.type === 'digital' ||
        selectedProduct.type === 'service' ||
        ((selectedProduct.stock === null || selectedProduct.stock === undefined || Number(selectedProduct.stock) > 0) &&
          selectedProduct.status === 'Active');

      const cleanDesc = (selectedProduct.description || selectedProduct.shortDescription || '')
        .replace(/<[^>]*>?/gm, ' ')
        .replace(/\s+/g, ' ')
        .slice(0, 160)
        .trim();

      const productSchema: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        productID: String(selectedProduct.id),
        name: productName,
        image: [productImage, ...gallery].filter(Boolean),
        description: cleanDesc || `Buy ${productName} in Kenya for ${priceLabel} on ${siteName}. Pay via M-Pesa, card, or COD with delivery across Kenya.`,
        url: productCanonical,
        offers: {
          '@type': 'Offer',
          url: productCanonical,
          priceCurrency: selectedProduct.currency || 'KES',
          price: priceNum,
          itemCondition: 'https://schema.org/NewCondition',
          availability: isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          seller: {
            '@type': 'Organization',
            name: siteName,
            url: BASE_URL,
          },
        },
      };

      if (selectedProduct.sku && String(selectedProduct.sku).trim()) {
        productSchema.sku = String(selectedProduct.sku).trim();
        productSchema.mpn = String(selectedProduct.sku).trim();
      }
      if ((selectedProduct as any).gtin || (selectedProduct as any).barcode) {
        productSchema.gtin = String((selectedProduct as any).gtin || (selectedProduct as any).barcode).trim();
      }
      if ((selectedProduct as any).model || (selectedProduct as any).modelNumber) {
        productSchema.model = String((selectedProduct as any).model || (selectedProduct as any).modelNumber).trim();
      }
      if (selectedProduct.brand && String(selectedProduct.brand).trim()) {
        const bName = String(selectedProduct.brand).trim();
        productSchema.brand = { '@type': 'Brand', name: bName };
        productSchema.manufacturer = { '@type': 'Organization', name: bName };
      }
      if (selectedProduct.saleEndAt || selectedProduct.saleEndDate) {
        productSchema.offers.priceValidUntil = String(selectedProduct.saleEndAt || selectedProduct.saleEndDate).slice(0, 10);
      }

      if (selectedProduct.rating && selectedProduct.rating > 0 && selectedProduct.reviewsCount && selectedProduct.reviewsCount > 0) {
        productSchema.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: selectedProduct.rating,
          reviewCount: selectedProduct.reviewsCount,
          bestRating: 5,
          worstRating: 1,
        };
      }

      const breadcrumbsSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Store', item: `${BASE_URL}/store` },
          ...(selectedProduct.category
            ? [
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: selectedProduct.category,
                  item: `${BASE_URL}/store?category=${encodeURIComponent(selectedProduct.category)}`,
                },
                { '@type': 'ListItem', position: 4, name: productName, item: productCanonical },
              ]
            : [{ '@type': 'ListItem', position: 3, name: productName, item: productCanonical }]),
        ],
      };

      return {
        title: `Buy ${productName} in Kenya | ${priceLabel} | ${siteName}`,
        description:
          cleanDesc ||
          `Buy ${productName} in Kenya (${priceLabel}) on ${siteName}. M-Pesa & card checkout with courier delivery across Nairobi and Kenya.`,
        keywords: `Buy ${productName} in Kenya, ${productName} price in Kenya, ${selectedProduct.brand ? `${selectedProduct.brand} products Kenya, ` : ''}${selectedProduct.category || 'shop'}, ${siteName}`,
        canonicalUrl: productCanonical,
        ogType: 'product',
        ogImage: productImage,
        ogImageAlt: `${productName}${selectedProduct.brand ? ` by ${selectedProduct.brand}` : ''} in Kenya`,
        jsonLd: [productSchema, breadcrumbsSchema],
        productMeta: {
          retailerItemId: String(selectedProduct.id),
          priceAmount: priceNum.toFixed(2),
          priceCurrency: String(selectedProduct.currency || 'KES'),
          availability: isAvailable ? 'in stock' : 'out of stock',
          condition: 'new',
          brand: String(selectedProduct.brand || siteName),
        },
      };
    }

    // 2. Tab-specific SEO metadata
    switch (currentTab) {
      case 'store': {
        const hasSpecificBrand = Boolean(selectedBrand && selectedBrand !== 'All');
        const hasSpecificCategory = Boolean(selectedCategory && selectedCategory !== 'All');

        const canonicalUrl = hasSpecificBrand
          ? `${BASE_URL}/store?brand=${encodeURIComponent(String(selectedBrand))}`
          : hasSpecificCategory
          ? `${BASE_URL}/store?category=${encodeURIComponent(String(selectedCategory))}`
          : `${BASE_URL}/store`;

        const pageTitle = hasSpecificBrand
          ? `Buy ${selectedBrand} Products in Kenya | ${siteName}`
          : hasSpecificCategory
          ? `${selectedCategory} in Kenya | Shop ${selectedCategory} (KES) | ${siteName}`
          : `Store & Online Catalog in Kenya (KES) | ${siteName}`;

        const pageDesc = hasSpecificBrand
          ? `Shop authentic ${selectedBrand} products in Kenya priced in Kenyan Shillings (KES) on ${siteName} with fast Nairobi & regional courier delivery.`
          : hasSpecificCategory
          ? `Shop ${selectedCategory} online in Kenya on ${siteName}. View verified KES pricing and order with M-Pesa, card, or Cash on Delivery.`
          : `Browse the ${siteName} catalog of electronics, monitors, curated fashion, bespoke tailoring, beauty, and digital assets in Kenya (KES).`;

        const itemListSchema = {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: pageTitle,
          description: pageDesc,
          url: canonicalUrl,
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: products.length,
            itemListElement: products.slice(0, 12).map((p, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: p.name || (p as any).title,
              url: `${BASE_URL}/store?product=${encodeURIComponent(String(p.id))}`,
              image: p.imageUrl || (p as any).image,
            })),
          },
        };

        const breadcrumbsSchema = {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Store', item: `${BASE_URL}/store` },
            ...(hasSpecificBrand
              ? [{ '@type': 'ListItem', position: 3, name: String(selectedBrand), item: canonicalUrl }]
              : hasSpecificCategory
              ? [{ '@type': 'ListItem', position: 3, name: String(selectedCategory), item: canonicalUrl }]
              : []),
          ],
        };

        return {
          title: pageTitle,
          description: pageDesc,
          keywords: `online shopping Kenya, electronics shop Nairobi, buy monitors Kenya, ${hasSpecificBrand ? `${selectedBrand} Kenya, ` : ''}${hasSpecificCategory ? `${selectedCategory} Kenya, ` : ''}${siteName}`,
          canonicalUrl,
          ogType: 'website',
          jsonLd: [itemListSchema, breadcrumbsSchema],
        };
      }

      case 'services': {
        const servicesSchema = {
          '@context': 'https://schema.org',
          '@type': 'Service',
          serviceType: 'Bespoke Custom Tailoring & Fashion Design',
          provider: {
            '@type': 'Organization',
            name: siteName,
            url: BASE_URL,
          },
          areaServed: ['Kenya', 'East Africa'],
          description:
            'Bespoke tailoring, custom garment creation, precision measurement fitting, and consultations in Nairobi, Kenya.',
          offers: {
            '@type': 'Offer',
            priceCurrency: 'KES',
            availability: 'https://schema.org/InStock',
          },
        };

        const breadcrumbsSchema = {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Services', item: `${BASE_URL}/services` },
          ],
        };

        return {
          title: `Bespoke Tailoring & Custom Garment Services Kenya | ${siteName}`,
          description:
            'Commission custom tailored clothing, submit body measurements, and consult with Ropenix artisans in Nairobi, Kenya.',
          keywords: `custom tailoring Kenya, bespoke suits Nairobi, evening gowns Kenya, made to measure clothing, ${siteName}`,
          canonicalUrl: `${BASE_URL}/services`,
          ogType: 'website',
          jsonLd: [servicesSchema, breadcrumbsSchema],
        };
      }

      case 'blog': {
        const blogSchema = {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: `${siteName} Buying Guides & Journal`,
          url: `${BASE_URL}/blog`,
          publisher: {
            '@type': 'Organization',
            name: siteName,
            logo: { '@type': 'ImageObject', url: `${BASE_URL}/logo.png` },
          },
        };
        return {
          title: `Buying Guides & Journal for Kenya | ${siteName}`,
          description:
            'Read electronics, 4K monitor, laptop, tailoring care, and shopping guides crafted for customers in Kenya.',
          keywords: `buying guides Kenya, 4K monitors Kenya, electronics guides Nairobi, fashion journal Kenya, ${siteName}`,
          canonicalUrl: `${BASE_URL}/blog`,
          ogType: 'website',
          jsonLd: blogSchema,
        };
      }

      case 'track':
      case 'tracking':
      case 'order-tracking':
        return {
          title: `Track Your Order | ${siteName}`,
          description: `Track your order status in real-time with ${siteName}.`,
          robots: 'noindex, nofollow',
          canonicalUrl: `${BASE_URL}/track`,
        };

      case 'contact': {
        const contactPageSchema = {
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: `About & Contact ${siteName}`,
          url: `${BASE_URL}/contact`,
        };

        const faqSchema = {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'Where does Ropenix Collections deliver?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'Ropenix Collections delivers across Nairobi metro and regional towns across Kenya via trusted courier partners and PickUp Mtaani.',
              },
            },
            {
              '@type': 'Question',
              name: 'What payment methods are supported?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'We support M-Pesa (STK Push & Paybill), credit/debit cards, and Cash on Delivery on eligible orders.',
              },
            },
          ],
        };

        const breadcrumbsSchema = {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'About & Contact', item: `${BASE_URL}/contact` },
          ],
        };

        return {
          title: `About & Contact ${siteName} Kenya | FAQs`,
          description: `Learn about ${siteName} in Nairobi, Kenya, contact customer support (+254 182 180 965), or read our delivery and payment FAQs.`,
          keywords: `about ${siteName.toLowerCase()}, contact ropenix kenya, nairobi ecommerce support, delivery FAQ kenya`,
          canonicalUrl: `${BASE_URL}/contact`,
          ogType: 'website',
          jsonLd: [contactPageSchema, faqSchema, breadcrumbsSchema],
        };
      }

      case 'shipping-returns':
        return {
          title: `Delivery, Returns & Warranty Policy | ${siteName} Kenya`,
          description: `Review ${siteName}'s Kenya delivery zones, return eligibility rules, refund timelines, and manufacturer warranty coverage.`,
          keywords: 'delivery policy Kenya, returns policy Nairobi, warranty Ropenix Collections, ecommerce Kenya',
          canonicalUrl: `${BASE_URL}/shipping-returns`,
          ogType: 'website',
        };

      case 'privacy':
        return {
          title: `Privacy Policy & Cookie Controls | ${siteName}`,
          description: 'Read our privacy policy covering order data handling, Google Analytics 4, Meta Pixel consent controls, and customer data rights.',
          keywords: 'privacy policy, data protection Kenya, cookie consent, Ropenix Collections',
          canonicalUrl: `${BASE_URL}/privacy`,
          ogType: 'website',
        };

      case 'terms':
        return {
          title: `Terms & Conditions | ${siteName} Kenya`,
          description: `Terms and conditions governing KES orders, M-Pesa/card payments, shipping, custom tailoring, and returns at ${siteName}.`,
          keywords: 'terms and conditions, ecommerce Kenya terms, Ropenix Collections',
          canonicalUrl: `${BASE_URL}/terms`,
          ogType: 'website',
        };

      case 'checkout':
      case 'admin':
      case 'user':
      case 'unsubscribe':
      case 'reset-password':
      case 'review':
        return {
          title: currentTab === 'admin' ? `Admin Operations Console | ${siteName}` : `Account & Gateway | ${siteName}`,
          robots: 'noindex, nofollow',
          canonicalUrl: `${BASE_URL}/${currentTab}`,
        };

      case 'home':
      default: {
        const homeSchema = {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: siteName,
          url: BASE_URL,
          potentialAction: {
            '@type': 'SearchAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${BASE_URL}/?tab=store&search={search_term_string}`,
            },
            'query-input': 'required name=search_term_string',
          },
        };

        return {
          title: settings?.seo?.meta_title || `${siteName} | Online Shopping Store in Kenya (KES)`,
          description:
            settings?.seo?.meta_description ||
            `Shop electronics, monitors, fashion, bespoke tailoring, and everyday essentials in Kenya (KES) on ${siteName} with fast Nairobi & nationwide delivery.`,
          keywords:
            settings?.seo?.meta_keywords ||
            `Ropenix Collections, online shopping Kenya, electronics shop Nairobi, buy 4K monitors Kenya, bespoke tailoring Kenya, ${siteName}`,
          canonicalUrl: `${BASE_URL}/`,
          ogType: 'website',
          ogImage: settings?.seo?.og_image_url || undefined,
          jsonLd: homeSchema,
        };
      }
    }
  }, [currentTab, selectedProduct, selectedCategory, selectedSubcategory, selectedBrand, searchQuery, products, blogs, settings, BASE_URL, siteName]);

  useSEO(seoConfig);

  return null;
};

export default SEOHead;
