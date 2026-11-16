/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Instagram,
  Twitter,
  Facebook,
  ChevronRight,
  ChevronUp,
} from 'lucide-react';
import VeloceLogo from './VeloceLogo';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { WhatsAppIcon } from './ui/Icon';
import { newsletterService } from '../services/api';

interface FooterProps {
  setCurrentTab: (tab: string) => void;
}

export default function Footer({ setCurrentTab }: FooterProps) {
  const { settings } = useSiteSettings();

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [subscribeMessage, setSubscribeMessage] = useState<string | null>(null);
  const [subscribeError, setSubscribeError] = useState<string | null>(null);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentYear = new Date().getFullYear();
  const siteName = settings.general.site_name || 'Ropenix';
  const tagline =
    settings.general.tagline ||
    'Ropenix, a curated fashion house especially designed for online clothing & accessory collections.';
  const businessEmail = settings.general.business_email || 'concierge@ropenix.co.ke';
  const supportPhone = settings.general.support_phone || '+254 182 180 965';

  const rawPhone = supportPhone.replace(/[^0-9+]/g, '');
  const rawWhatsApp = rawPhone.replace('+', '');
  const whatsappUrl = `https://wa.me/${rawWhatsApp}?text=${encodeURIComponent(
    'Hello Ropenix Collections, I would like to inquire about your products and services.'
  )}`;

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail || !newsletterEmail.includes('@')) {
      setSubscribeError('Please enter a valid email address.');
      return;
    }
    setIsSubscribing(true);
    setSubscribeError(null);
    setSubscribeMessage(null);
    try {
      await newsletterService.subscribe({
        email: newsletterEmail.trim(),
        source: 'Footer Minimal Newsletter',
      });
      setSubscribeMessage('Thank you for subscribing.');
      setNewsletterEmail('');
      setTimeout(() => setSubscribeMessage(null), 5000);
    } catch (err: any) {
      setSubscribeError(err?.response?.data?.error || err?.message || 'Unable to subscribe. Please try again.');
    } finally {
      setIsSubscribing(false);
    }
  };

  return (
    <footer className="w-full max-w-full overflow-hidden bg-[#111111] text-[#FFFFFF] border-t border-[#1e1e1e] mt-auto pb-28 sm:pb-24 lg:pb-12 shrink-0 font-sans">
      {/* 4-Column Minimalist Grid inspired by editorial fashion aesthetic */}
      <div className="w-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 pt-16 sm:pt-20 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-14">
          
          {/* Column 1: Brand & Contact Info */}
          <div className="flex flex-col items-start">
            <div className="flex items-center gap-2">
              <VeloceLogo size="sm" light />
            </div>

            <p className="mt-4 text-xs text-[#8c8c8c] leading-relaxed font-light max-w-xs">
              {tagline}
            </p>

            <a
              href={`tel:${rawPhone}`}
              className="mt-3.5 text-xs text-[#8c8c8c] hover:text-white transition-colors font-light block"
            >
              {supportPhone}
            </a>

            {/* Subtle Minimalist Social Channels */}
            <div className="mt-5 flex items-center gap-4">
              <a
                href="https://instagram.com/ropenix_ke"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="text-[#737373] hover:text-white transition-colors"
              >
                <Instagram className="h-4 w-4 stroke-[1.5]" />
              </a>
              <a
                href="https://twitter.com/ropenix_ke"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Twitter / X"
                className="text-[#737373] hover:text-white transition-colors"
              >
                <Twitter className="h-4 w-4 stroke-[1.5]" />
              </a>
              <a
                href="https://facebook.com/ropenix_ke"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="text-[#737373] hover:text-white transition-colors"
              >
                <Facebook className="h-4 w-4 stroke-[1.5]" />
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp Concierge"
                className="text-[#737373] hover:text-[#25D366] transition-colors"
                title="WhatsApp Concierge"
              >
                <WhatsAppIcon className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Column 2: Discover */}
          <div>
            <h4 className="text-xs font-normal text-white uppercase tracking-[0.2em] mb-5 font-sans">
              Discover
            </h4>
            <ul className="flex flex-col gap-2.5 text-xs text-[#8c8c8c] font-light">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('blog');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  Fashion News
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('store');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  Latest products
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('cart');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  Your cart
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('user');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  Track And Trace
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('store');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  Wishlist
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Help & Information */}
          <div>
            <h4 className="text-xs font-normal text-white uppercase tracking-[0.2em] mb-5 font-sans">
              Help &amp; Information
            </h4>
            <ul className="flex flex-col gap-2.5 text-xs text-[#8c8c8c] font-light">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('veloce_open_size_guide'));
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  Size &amp; Fit Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('services');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  How do I order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('home');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  About Store
                </button>
              </li>
              <li>
                <a
                  href={`mailto:${businessEmail}`}
                  className="hover:text-white transition-colors text-left cursor-pointer block"
                >
                  Find us / Contact
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('privacy');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('unsubscribe');
                    scrollToTop();
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer bg-transparent p-0 border-0"
                >
                  Email Preferences
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact us & Minimal Newsletter */}
          <div>
            <h4 className="text-xs font-normal text-white uppercase tracking-[0.2em] mb-5 font-sans">
              Contact us
            </h4>
            <p className="text-xs text-[#8c8c8c] leading-relaxed font-light mb-4">
              For any additional questions feel free to contact us here
            </p>

            <form onSubmit={handleNewsletterSubmit} className="relative w-full max-w-xs">
              <div className="relative flex items-center border border-[#333333] hover:border-[#555555] focus-within:border-white/80 transition-colors bg-transparent">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Your e-mail"
                  disabled={isSubscribing}
                  className="w-full bg-transparent px-3 py-2.5 text-xs text-white placeholder-[#666666] focus:outline-none font-light pr-9"
                />
                <button
                  type="submit"
                  disabled={isSubscribing}
                  aria-label="Submit email"
                  className="absolute right-2.5 text-[#737373] hover:text-white transition-colors cursor-pointer p-0.5 disabled:opacity-50"
                >
                  <ChevronRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>

              {subscribeMessage && (
                <p className="mt-2 text-[11px] text-emerald-400 font-light">{subscribeMessage}</p>
              )}
              {subscribeError && (
                <p className="mt-2 text-[11px] text-rose-400 font-light">{subscribeError}</p>
              )}
            </form>
          </div>

        </div>
      </div>

      {/* Clean Bottom Copyright & Back-to-Top Bar */}
      <div className="w-full border-t border-[#1a1a1a]">
        <div className="w-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-6 flex items-center justify-between text-xs text-[#666666] font-light">
          <div className="w-6 hidden sm:block" />

          <p className="text-[11px] text-center flex-1">
            © {currentYear} {siteName}, All Rights Reserved
          </p>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Scroll to top of page"
            className="text-[#666666] hover:text-white transition-colors p-1 cursor-pointer flex items-center justify-center shrink-0"
            title="Back to top"
          >
            <ChevronUp className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>
      </div>
    </footer>
  );
}
