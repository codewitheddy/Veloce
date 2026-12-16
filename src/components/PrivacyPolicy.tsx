import React, { useEffect, useState } from 'react';
import { Shield, Truck, FileText, ArrowLeft, Mail, Phone, MapPin, CheckCircle2, Lock } from 'lucide-react';

export type PolicySection = 'privacy' | 'shipping-returns' | 'terms';

interface PrivacyPolicyProps {
  setCurrentTab: (tab: string) => void;
  initialSection?: PolicySection;
}

export default function PrivacyPolicy({ setCurrentTab, initialSection = 'privacy' }: PrivacyPolicyProps) {
  const [activeSection, setActiveSection] = useState<PolicySection>(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const handleSwitchSection = (section: PolicySection) => {
    setActiveSection(section);
    setCurrentTab(section);
  };

  const tabs: { id: PolicySection; label: string; icon: React.ReactNode }[] = [
    { id: 'privacy', label: 'Privacy Policy', icon: <Shield className="w-4 h-4" /> },
    { id: 'shipping-returns', label: 'Delivery, Returns & Warranty', icon: <Truck className="w-4 h-4" /> },
    { id: 'terms', label: 'Terms & Conditions', icon: <FileText className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#fbfcfd] dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-10 sm:py-14 px-4 sm:px-6 transition-colors">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setCurrentTab('store')}
            className="inline-flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Ropenix Store
          </button>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Ropenix Kenya · Currency: KES (KSh)
          </span>
        </div>

        {/* Page Hero */}
        <header className="mb-8">
          <p className="text-[11px] uppercase tracking-widest font-semibold text-indigo-600 dark:text-indigo-400 mb-2">
            Store Policies &amp; Customer Trust
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-slate-950 dark:text-white tracking-tight">
            {activeSection === 'privacy' && 'Privacy Policy & Data Protection'}
            {activeSection === 'shipping-returns' && 'Delivery, Returns & Warranty Policy'}
            {activeSection === 'terms' && 'Terms & Conditions of Sale'}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed font-normal">
            Clear, transparent policies governing how Ropenix handles customer information, nationwide Kenyan deliveries, returns, manufacturer warranties, and orders billed in Kenyan Shillings (KES).
          </p>
        </header>

        {/* Section Switcher */}
        <nav aria-label="Policy sections" className="flex flex-wrap gap-2 mb-8 border-b border-slate-200 dark:border-slate-800 pb-4">
          {tabs.map((tab) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchSection(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Privacy Policy */}
        {activeSection === 'privacy' && (
          <article className="space-y-6">
            <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="flex items-center gap-2.5 mb-3">
                <Lock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white">
                  1. Information We Collect
                </h2>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                When you browse Ropenix, register an account, or place an order, we collect only the information required to process and deliver your purchase:
              </p>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                <li>Contact and delivery details: your name, email address, phone number (including M-Pesa confirmation phone number where applicable), delivery county/town, and drop-off instructions or PickUp Mtaani point.</li>
                <li>Account &amp; order history: items ordered, order reference IDs, wishlist items, and support correspondence.</li>
                <li>Technical &amp; session storage: local browser storage is used to keep your shopping cart, wishlist, theme preference, and signed-in session active.</li>
              </ul>
            </section>

            <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white mb-3">
                2. Analytics, Cookies &amp; Advertising Measurement
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                Ropenix uses first-party session storage and approved analytics/measurement tools to understand storefront performance and product catalogue engagement:
              </p>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                <li>
                  <span className="font-medium text-slate-900 dark:text-slate-100">Google Analytics 4 (GA4):</span> Used with Google Consent Mode to measure page views, product views, cart interactions, and checkout funnel health.
                </li>
                <li>
                  <span className="font-medium text-slate-900 dark:text-slate-100">Meta Pixel &amp; Conversions API (CAPI):</span> Used to match catalogue item views, cart events, and completed purchases accurately for store performance and product advertising.
                </li>
                <li>
                  <span className="font-medium text-slate-900 dark:text-slate-100">Payment Security:</span> We do not store raw payment card numbers or M-Pesa PIN credentials on Ropenix storefront servers. Payments are handled securely through approved checkout rails and transaction verification callbacks.
                </li>
              </ul>
            </section>

            <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white mb-3">
                3. How We Use &amp; Protect Your Data
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                Customer details are used strictly to verify orders, dispatch couriers, communicate delivery updates, provide warranty support, and prevent fraudulent transactions. We do not sell customer lists or personal contact details to third parties.
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                To request a copy of your stored account data, correct inaccurate delivery records, or request deletion of your customer account, contact our support desk at{' '}
                <a href="mailto:concierge@ropenix.co.ke" className="text-indigo-600 dark:text-indigo-400 underline">
                  concierge@ropenix.co.ke
                </a>.
              </p>
            </section>
          </article>
        )}

        {/* Delivery, Returns & Warranty */}
        {activeSection === 'shipping-returns' && (
          <article className="space-y-6">
            <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="flex items-center gap-2.5 mb-3">
                <Truck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white">
                  1. Delivery Across Kenya
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                <li>
                  <span className="font-medium text-slate-900 dark:text-slate-100">Nairobi &amp; Environs:</span> Same-day or next-business-day rider dispatch once your order is confirmed, plus scheduled pickup at selected PickUp Mtaani locations.
                </li>
                <li>
                  <span className="font-medium text-slate-900 dark:text-slate-100">Upcountry &amp; Other Counties:</span> Next-day to 2–3 business day courier and parcel dispatch across Kenya (Mombasa, Kisumu, Nakuru, Eldoret, Thika, Kiambu, Nanyuki, and major towns). Exact shipping rates in KES are shown at checkout before you confirm your order.
                </li>
                <li>
                  <span className="font-medium text-slate-900 dark:text-slate-100">Order Tracking:</span> After checkout, you receive an order confirmation ID which can be checked anytime via the Order Tracker or your customer account.
                </li>
              </ul>
            </section>

            <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white mb-3">
                2. Returns, Exchanges &amp; Refunds
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                Inspect your order upon delivery or collection. If an item arrives damaged, defective, incomplete, or materially different from what you ordered:
              </p>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc pl-5">
                <li>Report the issue promptly via <a href="mailto:concierge@ropenix.co.ke" className="text-indigo-600 dark:text-indigo-400 underline">concierge@ropenix.co.ke</a> or <a href="tel:+254182180965" className="text-indigo-600 dark:text-indigo-400 underline">+254 182 180 965</a> with your order ID and photos where applicable.</li>
                <li>Returned items must include original manufacturer packaging, manuals, cables, seals, and accessories in unused or dead-on-arrival condition unless covered under a warranty defect claim.</li>
                <li>Approved refunds are issued back in Kenyan Shillings (KES) via the original payment method or M-Pesa transfer once the returned item has been inspected.</li>
                <li>Digital downloads and services that have already been delivered or fulfilled are non-refundable unless technically defective.</li>
              </ul>
            </section>

            <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white mb-3">
                3. Manufacturer &amp; Product Warranty Policy
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Eligible hardware, monitors, laptops, and accessories carry their applicable manufacturer warranty or store-specified coverage as noted on the product listing and invoice. Physical damage, liquid spills, power surge damage, or unauthorized third-party repairs are not covered under standard manufacturer warranty terms. Retain your Ropenix invoice or order ID for all warranty support claims.
              </p>
            </section>
          </article>
        )}

        {/* Terms & Conditions */}
        {activeSection === 'terms' && (
          <article className="space-y-6">
            <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="flex items-center gap-2.5 mb-3">
                <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white">
                  1. Pricing, Currency &amp; Availability
                </h2>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                All prices listed on Ropenix (<span className="font-mono text-xs">ropenix.co.ke</span>) are quoted in Kenyan Shillings (KES / KSh). Product availability is updated regularly based on warehouse stock and supplier allocations. In the rare event of a stock discrepancy or pricing error, our team will contact you before dispatch to confirm an alternative, backorder timeline, or full refund.
              </p>
            </section>

            <section className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white mb-3">
                2. Orders, Payments &amp; Product Specifications
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                By placing an order on Ropenix, you confirm that your delivery contact details and payment authorization are accurate. Ropenix publishes technical specifications based on manufacturer documentation and verified product records. Images are representative of the product model and variant selected.
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                These terms are governed by the laws of the Republic of Kenya. Any disputes or order inquiries may be addressed directly through our customer support team before formal escalation.
              </p>
            </section>
          </article>
        )}

        {/* Verified Business Contact Block */}
        <aside className="mt-10 bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-widest text-indigo-300 font-semibold">
              Verified Customer Support — Kenya
            </p>
            <h2 className="text-lg font-semibold text-white">Need help with an order, return, or privacy request?</h2>
            <div className="flex flex-wrap gap-4 pt-1 text-xs sm:text-sm text-slate-300">
              <a href="mailto:concierge@ropenix.co.ke" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                <Mail className="w-4 h-4 text-indigo-400" />
                concierge@ropenix.co.ke
              </a>
              <a href="tel:+254182180965" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                <Phone className="w-4 h-4 text-indigo-400" />
                +254 182 180 965
              </a>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-indigo-400" />
                Nairobi, Kenya
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentTab('contact')}
            className="shrink-0 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            Contact Support &amp; FAQs
          </button>
        </aside>
      </div>
    </div>
  );
}
