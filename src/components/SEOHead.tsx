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
  searchQuery?: string;
  products?: Product[];
  blogs?: BlogPost[];
}

export const SEOHead: React.FC<SEOHeadProps> = ({
  currentTab,
  selectedProduct,
  selectedCategory,
  selectedSubcategory,
  searchQuery,
  products = [],
  blogs = [],
}) => {
  const { settings } = useSiteSettings();
  const BASE_URL = (settings?.seo?.canonical_base_url || 'https://ropenix.co.ke').replace(/\/+$/, '');
  const siteName = settings?.general?.site_name || 'Ropenix Collections';

  const seoConfig = useMemo<SEOConfig>(() => {
    const shippingDetailsSchema = {
      '@type': 'OfferShippingDetails',
      shippingRate: {
        '@type': 'MonetaryAmount',
        value: '0',
        currency: 'KES',
      },
      shippingDestination: {
        '@type': 'DefinedRegion',
        addressCountry: 'KE',
      },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 2, unitCode: 'DAY' },
        transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 5, unitCode: 'DAY' },
      },
    };

    const returnPolicySchema = {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'KE',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 7,
      returnMethod: 'https://schema.org/ReturnByMail',
      returnFees: 'https://schema.org/FreeReturn',
    };

    // 1. If viewing an individual product detail
    if (selectedProduct) {
      const productName = selectedProduct.name || (selectedProduct as any).title || 'Product Detail';
      const productImage = selectedProduct.imageUrl || (selectedProduct as any).image || settings?.seo?.og_image_url || `${BASE_URL}/og-image.png`;
      const gallery = selectedProduct.images || selectedProduct.gallery_images || [];
      const productCanonical = `${BASE_URL}/store?product=${encodeURIComponent(String(selectedProduct.id))}`;

      const cleanDesc = (selectedProduct.description || selectedProduct.shortDescription || '')
        .replace(/<[^>]*>?/gm, '')
        .replace(/\s+/g, ' ')
        .slice(0, 160)
        .trim();

      const productSchema: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        productID: String(selectedProduct.id),
        name: productName,
        image: [productImage, ...gallery].filter(Boolean),
        description: cleanDesc || `Buy ${productName} at ${siteName}. Curated quality with M-Pesa & card checkout and fast delivery across Kenya.`,
        sku: selectedProduct.sku || `ROP-${selectedProduct.id}`,
        mpn: selectedProduct.sku || `ROP-${selectedProduct.id}`,
        brand: {
          '@type': 'Brand',
          name: selectedProduct.brand || siteName,
        },
        offers: {
          '@type': 'Offer',
          url: productCanonical,
          priceCurrency: selectedProduct.currency || 'KES',
          price: selectedProduct.price,
          priceValidUntil: '2028-12-31',
          itemCondition: 'https://schema.org/NewCondition',
          availability:
            (selectedProduct.stock === null || selectedProduct.stock > 0)
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          seller: {
            '@type': 'Organization',
            name: siteName,
            url: BASE_URL,
          },
          shippingDetails: shippingDetailsSchema,
          hasMerchantReturnPolicy: returnPolicySchema,
        },
      };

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
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${BASE_URL}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Store',
            item: `${BASE_URL}/store`,
          },
          ...(selectedProduct.category
            ? [
              {
                '@type': 'ListItem',
                position: 3,
                name: selectedProduct.category,
                item: `${BASE_URL}/store?category=${encodeURIComponent(selectedProduct.category)}`,
              },
              {
                '@type': 'ListItem',
                position: 4,
                name: productName,
                item: productCanonical,
              },
            ]
            : [
              {
                '@type': 'ListItem',
                position: 3,
                name: productName,
                item: productCanonical,
              },
            ]),
        ],
      };

      return {
        title: `${productName} | ${siteName}`,
        description: cleanDesc || `Shop ${productName} on ${siteName}. Pay via M-Pesa or card with reliable delivery across Kenya.`,
        keywords: `${productName}, buy ${productName} Kenya, ${selectedProduct.category || 'shop'}, online store Kenya, ${siteName}`,
        canonicalUrl: productCanonical,
        ogType: 'product',
        ogImage: productImage,
        ogImageAlt: productName,
        jsonLd: [productSchema, breadcrumbsSchema],
        productMeta: {
          retailerItemId: String(selectedProduct.id),
          priceAmount: Number(selectedProduct.price || 0).toFixed(2),
          priceCurrency: String(selectedProduct.currency || 'KES'),
          availability: (selectedProduct.stock === null || selectedProduct.stock > 0) ? 'in stock' : 'out of stock',
          condition: 'new',
          brand: String(selectedProduct.brand || siteName),
        },
      };
    }

    // 2. Tab-specific SEO metadata
    switch (currentTab) {
      case 'store': {
        const hasSpecificCategory = Boolean(selectedCategory && selectedCategory !== 'All');
        const categoryCanonical = hasSpecificCategory
          ? `${BASE_URL}/store?category=${encodeURIComponent(String(selectedCategory))}`
          : `${BASE_URL}/store`;

        const pageTitle = hasSpecificCategory
          ? `${selectedCategory} Collection | ${siteName}`
          : `Catalog & Curated Collections | ${siteName}`;

        const pageDesc = hasSpecificCategory
          ? `Shop our curated ${selectedCategory} collection on ${siteName}. Authentic apparel, lifestyle essentials, and fast delivery across Kenya.`
          : `Browse the complete ${siteName} catalog featuring luxury fashion, bespoke tailoring, footwear, beauty, accessories, and digital assets in Kenya.`;

        const itemListSchema = {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: pageTitle,
          description: pageDesc,
          url: categoryCanonical,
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
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Home',
              item: `${BASE_URL}/`,
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Store',
              item: `${BASE_URL}/store`,
            },
            ...(hasSpecificCategory
              ? [
                {
                  '@type': 'ListItem',
                  position: 3,
                  name: selectedCategory,
                  item: categoryCanonical,
                },
              ]
              : []),
          ],
        };

        return {
          title: pageTitle,
          description: pageDesc,
          keywords: `online shopping Kenya, luxury fashion Nairobi, curated collections, ${hasSpecificCategory ? `${selectedCategory} Kenya, ` : ''}${siteName}`,
          canonicalUrl: categoryCanonical,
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
          areaServed: ['Kenya', 'East Africa', 'Worldwide'],
          description:
            'Bespoke tailoring, custom garment creation, precision measurement fitting, and direct consultations with master fashion artisans in Nairobi.',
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
          title: `Bespoke Tailoring & Custom Garment Consultations | ${siteName}`,
          description:
            'Order custom tailored clothing, upload design inspiration, submit body measurements, and consult with master artisans in Nairobi.',
          keywords: `custom tailoring Kenya, bespoke suits Nairobi, evening gowns Kenya, made to measure clothing, ${siteName} services`,
          canonicalUrl: `${BASE_URL}/services`,
          ogType: 'website',
          jsonLd: [servicesSchema, breadcrumbsSchema],
        };
      }

      case 'blog': {
        const blogSchema = {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: `${siteName} Style Journal & Guides`,
          url: `${BASE_URL}/blog`,
          publisher: {
            '@type': 'Organization',
            name: siteName,
            logo: { '@type': 'ImageObject', url: `${BASE_URL}/logo.png` },
          },
        };
        return {
          title: `Style Journal, Tailoring Care & Lifestyle Guides | ${siteName}`,
          description:
            'Read sartorial insights, bespoke garment care guides, seasonal lookbooks, and modern African luxury styling advice.',
          keywords: `fashion journal Kenya, bespoke tailoring guides, luxury styling tips Nairobi, ${siteName} blog`,
          canonicalUrl: `${BASE_URL}/blog`,
          ogType: 'website',
          jsonLd: blogSchema,
        };
      }

      case 'track':
      case 'tracking':
      case 'order-tracking': {
        const breadcrumbsSchema = {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Track Order', item: `${BASE_URL}/track` },
          ],
        };
        return {
          title: `Track Your Order & Live Delivery Updates | ${siteName}`,
          description: `Track your order in real-time with ${siteName}. Enter your order number to get live milestone updates, courier tracking, and delivery status.`,
          keywords: `track order, live delivery tracking, courier status, order lookup, ${siteName} Kenya`,
          canonicalUrl: `${BASE_URL}/track`,
          ogType: 'website',
          jsonLd: [breadcrumbsSchema],
        };
      }

      case 'contact': {
        const contactPageSchema = {
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: `Contact Support | ${siteName}`,
          url: `${BASE_URL}/contact`,
        };

        const faqSchema = {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: 'How do I track my order?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'You can track your order using the Live Courier Tracker in the footer navigation or by entering your order ID.',
              },
            },
            {
              '@type': 'Question',
              name: 'What payment methods are supported?',
              acceptedAnswer: {
                '@type': 'Answer',
                text: 'We support M-PESA Express STK push, M-PESA Paybill, Visa/Mastercard credit/debit cards, and Cash on Delivery.',
              },
            },
          ],
        };

        const breadcrumbsSchema = {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Contact & FAQ', item: `${BASE_URL}/contact` },
          ],
        };

        return {
          title: `Contact Support, Inquiries & FAQs | ${siteName}`,
          description:
            `Have questions about your order, shipping, or returns? Contact ${siteName} customer support or browse our comprehensive FAQs.`,
          keywords: `contact ${siteName.toLowerCase()}, customer support Kenya, order tracking help, shipping FAQ Nairobi`,
          canonicalUrl: `${BASE_URL}/contact`,
          ogType: 'website',
          jsonLd: [contactPageSchema, faqSchema, breadcrumbsSchema],
        };
      }

      case 'privacy': {
        return {
          title: `Privacy Policy & Terms of Service | ${siteName}`,
          description:
            'Read our comprehensive privacy policy detailing our SSL encryption standards, cookie policies, and data protection guarantees.',
          keywords: 'privacy policy, terms of service, data protection, secure shopping Kenya',
          canonicalUrl: `${BASE_URL}/privacy`,
          ogType: 'website',
        };
      }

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
          title: settings?.seo?.meta_title || `${siteName} | Curated Luxury eCommerce & Bespoke Tailoring in Kenya`,
          description:
            settings?.seo?.meta_description ||
            `Discover everyday favourites chosen just for you at ${siteName}. Curated fashion, bespoke tailoring, beauty, and lifestyle essentials with fast Kenya delivery.`,
          keywords:
            settings?.seo?.meta_keywords ||
            `Ropenix Collections, online shopping Kenya, luxury fashion Nairobi, bespoke tailoring, everyday essentials, ${siteName}`,
          canonicalUrl: `${BASE_URL}/`,
          ogType: 'website',
          ogImage: settings?.seo?.og_image_url || undefined,
          jsonLd: homeSchema,
        };
      }
    }
  }, [currentTab, selectedProduct, selectedCategory, selectedSubcategory, searchQuery, products, blogs, settings, BASE_URL, siteName]);

  useSEO(seoConfig);

  return null;
};

export default SEOHead;
