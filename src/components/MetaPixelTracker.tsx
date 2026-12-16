import React, { useEffect, useRef, useState } from 'react';
import { META_PIXEL_ID, trackMetaEvent } from '../lib/analytics';

export { META_PIXEL_ID };

export interface LocationState {
  pathname: string;
  search: string;
}

/**
 * Custom useLocation hook providing { pathname, search } state.
 *
 * Architecture Note:
 * This project uses Vite and React 19 without react-router-dom. SPA navigation
 * is managed via top-level tab state ('currentTab' in App.tsx) synchronized with the
 * browser History API (pushState/replaceState/popstate).
 * This hook matches the react-router-dom useLocation() contract, allowing standard
 * route tracking without crashing outside of a react-router <Router> component.
 */
export function useLocation(): LocationState {
  const [location, setLocation] = useState<LocationState>(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Intercept pushState & replaceState once to broadcast location changes
    const win = window as any;
    if (!win.__meta_pixel_history_intercepted) {
      win.__meta_pixel_history_intercepted = true;

      const originalPush = window.history.pushState;
      window.history.pushState = function (...args) {
        const result = originalPush.apply(this, args);
        try {
          window.dispatchEvent(new Event('metapixel:locationchange'));
        } catch {}
        return result;
      };

      const originalReplace = window.history.replaceState;
      window.history.replaceState = function (...args) {
        const result = originalReplace.apply(this, args);
        try {
          window.dispatchEvent(new Event('metapixel:locationchange'));
        } catch {}
        return result;
      };
    }

    const updateLocation = () => {
      setLocation({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };

    window.addEventListener('popstate', updateLocation);
    window.addEventListener('metapixel:locationchange', updateLocation);

    return () => {
      window.removeEventListener('popstate', updateLocation);
      window.removeEventListener('metapixel:locationchange', updateLocation);
    };
  }, []);

  return location;
}

export interface MetaPixelTrackerProps {
  currentTab?: string;
}

/**
 * Meta Pixel Route Change Tracker Component
 *
 * Responsibilities:
 * - Uses useLocation to track SPA route transitions
 * - Skips the very first render (index.html already fired the initial PageView)
 * - On every later change of location.pathname or location.search, calls window.fbq("track", "PageView") safely
 * - Excludes admin routes from being tracked
 * - Renders null
 */
export default function MetaPixelTracker({ currentTab }: MetaPixelTrackerProps = {}) {
  const location = useLocation();
  const isFirstRender = useRef(true);
  const lastTrackedPathRef = useRef<string>(
    typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/'
  );
  const lastTabRef = useRef(currentTab);

  useEffect(() => {
    const isAdminRoute =
      currentTab === 'admin' ||
      currentTab === 'edit-product' ||
      (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'));

    // 1. On initial mount: index.html already fired browser fbq('track', 'PageView', {}, { eventID }),
    //    so send ONLY the matching CAPI mirror with the same eventID for deduplication & ad-blocker coverage.
    if (isFirstRender.current) {
      isFirstRender.current = false;
      lastTabRef.current = currentTab;
      lastTrackedPathRef.current = `${location.pathname}${location.search}`;

      if (!isAdminRoute && typeof window !== 'undefined') {
        const win = window as any;
        const initialId = win.__metaInitialPageViewId;
        if (initialId && !win.__metaInitialPageViewCapiSent) {
          win.__metaInitialPageViewCapiSent = true;
          void trackMetaEvent('PageView', {}, { eventId: initialId, skipPixel: true });
        }
      }
      return;
    }

    // 2. Safeguard: Never track administrative routes or consoles
    if (isAdminRoute) {
      return;
    }

    // 3. Deduplicate URL + tab commits so pushing history + updating currentTab does not fire PageView twice
    const currentPathKey = `${location.pathname}${location.search}`;
    const pathChanged = currentPathKey !== lastTrackedPathRef.current;
    const tabChanged = currentTab !== lastTabRef.current;

    if (!pathChanged && !tabChanged) {
      return;
    }
    if (tabChanged && !pathChanged && (currentPathKey !== '/' || lastTrackedPathRef.current === currentPathKey)) {
      lastTabRef.current = currentTab;
      if (!pathChanged && currentTab && currentTab !== 'home') {
        // Virtual tab change without URL push (fallback path)
        void trackMetaEvent('PageView');
      }
      return;
    }

    lastTrackedPathRef.current = currentPathKey;
    lastTabRef.current = currentTab;
    void trackMetaEvent('PageView');
  }, [location.pathname, location.search, currentTab]);

  return null;
}
