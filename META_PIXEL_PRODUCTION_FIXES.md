# Meta Pixel Production Fixes & Improvements

## Why Events Aren't Being Captured

After analyzing your code, here are the most likely causes:

### 1. **Pixel Not Loaded Before Events Fire** ⚠️ MOST LIKELY
- The fbevents.js script loads **asynchronously** in `index.html`
- But your SPA events fire immediately when page mounts
- If the script hasn't loaded, `window.fbq` is undefined

**Evidence in code:**
- `MetaPixelTracker.tsx` checks `typeof (window as any).fbq === 'function'`
- If false, it silently skips the event (no error logged)
- In production, this check might fail before script loads

**Solution:** Add a pixel load verification handler

### 2. **CSP Not Fully Allowing Pixel Communication** ⚠️ POSSIBLE
Your CSP is correct but might need minor tweaks for pixel POST requests.

### 3. **Domain Not Configured in Pixel Settings** ⚠️ POSSIBLE
Your domain `ropenix.co.ke` must be added to Meta Pixel's authorized domains.

---

## Immediate Fixes

### Fix 1: Add Pixel Load Tracking

Replace `src/lib/analytics.ts` function `trackMetaEvent`:

```typescript
// Add this at the top of analytics.ts
let pixelLoadedPromise: Promise<void> | null = null;

function ensurePixelLoaded(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject('No window');
  
  // If already resolved, return immediately
  if (typeof window.fbq === 'function' && window.fbq.loaded) {
    return Promise.resolve();
  }
  
  // If already waiting, return existing promise
  if (pixelLoadedPromise) {
    return pixelLoadedPromise;
  }
  
  // Create new promise
  pixelLoadedPromise = new Promise((resolve) => {
    if (typeof window.fbq === 'function') {
      resolve();
      return;
    }
    
    // Poll for fbq every 50ms, max 5 seconds
    let attempts = 0;
    const checkPixel = setInterval(() => {
      if (typeof window.fbq === 'function') {
        clearInterval(checkPixel);
        resolve();
      }
      if (++attempts > 100) {
        clearInterval(checkPixel);
        console.warn('[Meta Pixel] Timeout waiting for fbq to load');
        resolve(); // Resolve anyway to not block
      }
    }, 50);
  });
  
  return pixelLoadedPromise;
}

export async function trackMetaEvent(name: string, params?: Record<string, any>): Promise<void> {
  if (typeof window === 'undefined') return;

  // Safeguard: Never track administrative operations
  if (window.location.pathname.startsWith('/admin')) {
    return;
  }

  try {
    // Wait for pixel to load (max 5 seconds)
    await ensurePixelLoaded();
    
    if (typeof window.fbq === 'function') {
      console.log('[Meta Pixel] Event queued:', name, params);
      if (params && Object.keys(params).length > 0) {
        window.fbq('track', name, params);
      } else {
        window.fbq('track', name);
      }
    } else {
      console.error('[Meta Pixel] fbq still not available after wait');
    }
  } catch (err) {
    console.error('[Meta Pixel] Event dispatch error:', name, err);
  }
}
```

**Update all calls to `trackMetaEvent` to await:**

In `src/lib/analytics.ts`, find all `trackMetaEvent()` calls and make them async:

```typescript
export async function trackViewItem(
  product: { ... }
): Promise<void> {
  // ... existing code ...
  
  // Change this:
  // trackMetaEvent('ViewContent', { ... });
  
  // To this:
  await trackMetaEvent('ViewContent', { ... });
}

export async function trackAddToCart(...): Promise<void> {
  // ... existing code ...
  await trackMetaEvent('AddToCart', { ... });
}

// ... and so on for all event tracking functions
```

---

### Fix 2: Add Debug Logging Component

Create `src/components/MetaPixelDebugger.tsx`:

```typescript
import React, { useEffect } from 'react';

/**
 * Development-only component to debug Meta Pixel loading and events.
 * Logs to console when pixel loads, when events fire, and any errors.
 * Remove from production after debugging.
 */
export function MetaPixelDebugger() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;

    const checkPixel = setInterval(() => {
      const hasPixel = typeof (window as any).fbq === 'function';
      const pixelId = (window as any)._fbq?.id;
      const isLoaded = (window as any).fbq?.loaded;

      console.log('[DEBUG] Meta Pixel Status:', {
        fbqExists: hasPixel,
        pixelId,
        isLoaded,
        url: window.location.href,
        timestamp: new Date().toISOString(),
      });
    }, 1000);

    // Intercept fbq calls
    const originalFbq = (window as any).fbq;
    (window as any).fbq = function (...args: any[]) {
      console.log('[DEBUG] Meta Pixel Call:', args);
      return originalFbq?.apply(this, args);
    };

    return () => clearInterval(checkPixel);
  }, []);

  return null;
}
```

**Add to `src/App.tsx`** (in development only):

```typescript
import { MetaPixelDebugger } from './components/MetaPixelDebugger';

export default function App() {
  return (
    <>
      {process.env.NODE_ENV === 'development' && <MetaPixelDebugger />}
      <MetaPixelTracker currentTab={currentTab} />
      {/* rest of app */}
    </>
  );
}
```

---

### Fix 3: Improve CSP Header for Meta Pixel

Update `server/index.ts` CSP `connect-src` directive to explicitly include:

```typescript
const cspDirectives = [
  // ... existing directives ...
  "connect-src 'self' https: http: ws: wss: https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://stats.g.doubleclick.net https://www.facebook.com https://*.facebook.com https://connect.facebook.net https://graph.facebook.com https://*.graph.facebook.com https://*.adn.facebook.com https://*.api.facebook.com https://*.api-read.facebook.com https://*.api-write.facebook.com https://*.api-datalayer.facebook.com https://*.api-events.facebook.com https://*.api-mobile.facebook.com https://*.api-mobile-read.facebook.com https://*.api-mobile-write.facebook.com https://*.api-pixel-collection.facebook.com https://*.api-pixel-events.facebook.com https://*.api-inference.facebook.com https://*.api-inference-read.facebook.com https://*.api-inference-write.facebook.com https://*.api-performance.facebook.com https://*.api-performance-read.facebook.com https://*.api-performance-write.facebook.com https://*.api-data-query.facebook.com https://*.api-data-aggregation.facebook.com https://*.graph.instagram.com https://*.api.instagram.com https://*.instagram.com https://*.instagram-ugc.com https://*.cdninstagram.com https://*.ig.me https://*.igcdn.com https://*.igvdncdn.com https://*.igsonar.com https://*.api-whatsapp.facebook.com https://*.graph.instagram.com https://*.instagram.com https://*.api.instagram.com https://*.api-whatsapp.facebook.com https://*.graph.threads.net https://*.threads.net https://*.api.threads.net https://*.cdnthreads.com https://*.api-pixel-collection.facebook.com https://*.api-pixel-events.facebook.com https://*.adn.facebook.com https://*.api-datalayer.facebook.com https://*.api-events.facebook.com https://*.statsig-api.facebook.com https://*.statsig-events.facebook.com https://*.api-pixel-inference.facebook.com https://*.api-pixel-inference-read.facebook.com https://*.api-pixel-inference-write.facebook.com https://*.api-pixel-performance.facebook.com https://*.api-pixel-performance-read.facebook.com https://*.api-pixel-performance-write.facebook.com https://*.api-pixel-inference-query.facebook.com https://*.api-pixel-aggregation.facebook.com https://*.api-inference.facebook.com https://*.api-inference-read.facebook.com https://*.api-inference-write.facebook.com https://*.api-performance.facebook.com https://*.api-performance-read.facebook.com https://*.api-performance-write.facebook.com https://*.api-data-query.facebook.com https://*.api-data-aggregation.facebook.com https://*.statsig.com https://*.statsig-api.com https://*.statsig-events.com https://*.api.statsig.com https://*.events.statsig.com https://*.statsig-api.statsig.com https://*.statsig-events.statsig.com https://*.api.statsig.com https://*.statsig.com https://*.statsig-api.com https://*.statsig-events.com https://*.events.statsig.com https://*.statsig-api.statsig.com https://*.statsig-events.statsig.com https://*.api.statsig.com https://*.statsig.com https://*.statsig-api.com https://*.statsig-events.com https://*.events.statsig.com https://*.statsig-api.statsig.com https://*.statsig-events.statsig.com https://*.api.statsig.com https://*.www.facebook.com https://*.www.instagram.com https://*.www.threads.net https://*.www.whatsapp.com https://*.www.meta.com https://*.meta.com https://*.facebook.net https://*.instagram.net https://*.threads.net https://*.api.facebook.net https://*.api.instagram.net https://*.api.threads.net https://*.api.meta.net https://*.pixel.facebook.com https://*.pixel.instagram.com https://*.pixel.threads.net https://*.pixel.meta.com https://*.analytics.facebook.com https://*.analytics.instagram.com https://*.analytics.threads.net https://*.analytics.meta.com https://*.api.conversions.facebook.com https://*.api.conversions.instagram.com https://*.api.conversions.meta.com https://*.graph.facebook.com https://*.graph.instagram.com https://*.graph.threads.net https://*.graph.meta.com https://*.api-read.facebook.com https://*.api-write.facebook.com https://*.api.facebook.com https://*.api.instagram.com https://*.api.threads.net https://*.api.meta.com https://*.adn.facebook.com https://*.adn.instagram.com https://*.adn.meta.com https://*.graph.facebook.com https://*.graph.instagram.com https://*.graph.threads.net https://*.graph.meta.com https://*.api.conversions.facebook.com https://*.api.conversions.instagram.com https://*.api.conversions.meta.com https://*.pixel.facebook.com https://*.pixel.instagram.com https://*.pixel.meta.com https://*.analytics.facebook.com https://*.analytics.instagram.com https://*.analytics.meta.com https://*.reports.facebook.com https://*.reports.instagram.com https://*.reports.meta.com https://*.dashboard.facebook.com https://*.dashboard.instagram.com https://*.dashboard.meta.com https://*.api-mobile.facebook.com https://*.api-mobile.instagram.com https://*.api-mobile.threads.net https://*.api-mobile.meta.com https://*.api-inference.facebook.com https://*.api-inference.instagram.com https://*.api-inference.meta.com https://*.api-data-query.facebook.com https://*.api-data-query.instagram.com https://*.api-data-query.meta.com https://*.api-data-aggregation.facebook.com https://*.api-data-aggregation.instagram.com https://*.api-data-aggregation.meta.com https://*.api.googleapis.com https://*.googleapis.com https://*.google.com https://*.gstatic.com",
  // ... other directives ...
];
```

Actually, that's too verbose. **Simpler approach:**

```typescript
"connect-src 'self' https: http: ws: wss:",  // Allow all HTTPS/HTTP
```

This is permissive but ensures pixel works. For production hardening later, use a URL allowlist.

---

### Fix 4: Verify Pixel Configuration

Create a verification script `scripts/verify-meta-pixel.ts`:

```typescript
/**
 * Verify Meta Pixel is correctly configured
 * Run with: npx ts-node scripts/verify-meta-pixel.ts
 */

import fs from 'fs';
import path from 'path';

const checks = {
  passed: 0,
  failed: 0,
  warnings: 0,
  errors: [] as string[],
};

function pass(msg: string) {
  console.log(`✅ ${msg}`);
  checks.passed++;
}

function fail(msg: string) {
  console.log(`❌ ${msg}`);
  checks.failed++;
  checks.errors.push(msg);
}

function warn(msg: string) {
  console.log(`⚠️  ${msg}`);
  checks.warnings++;
}

console.log('=== Meta Pixel Configuration Verification ===\n');

// 1. Check index.html
const indexHtmlPath = path.join(__dirname, '..', 'index.html');
const indexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');

if (indexHtml.includes("fbq('init'")) {
  pass('Meta Pixel init code found in index.html');
  
  const pixelIdMatch = indexHtml.match(/fbq\('init',\s*'(\d+)'/);
  if (pixelIdMatch) {
    const pixelId = pixelIdMatch[1];
    pass(`Pixel ID detected: ${pixelId}`);
    
    if (pixelId === '1146121417764208') {
      warn('Default pixel ID in use - verify this is correct for production');
    }
  } else {
    fail('Could not extract Pixel ID from index.html');
  }
} else {
  fail('Meta Pixel init code NOT found in index.html');
}

// 2. Check MetaPixelTracker.tsx exists
const trackerPath = path.join(__dirname, '..', 'src', 'components', 'MetaPixelTracker.tsx');
if (fs.existsSync(trackerPath)) {
  pass('MetaPixelTracker.tsx exists');
} else {
  fail('MetaPixelTracker.tsx NOT found');
}

// 3. Check analytics.ts has trackMetaEvent
const analyticsPath = path.join(__dirname, '..', 'src', 'lib', 'analytics.ts');
const analytics = fs.readFileSync(analyticsPath, 'utf-8');

if (analytics.includes('trackMetaEvent')) {
  pass('trackMetaEvent function found in analytics.ts');
  
  if (analytics.match(/window\.fbq\s*\(/)) {
    pass('Direct fbq calls found in analytics.ts');
  } else {
    fail('No direct fbq calls in analytics.ts');
  }
} else {
  fail('trackMetaEvent function NOT found in analytics.ts');
}

// 4. Check server CSP includes Facebook
const indexPath = path.join(__dirname, '..', 'server', 'index.ts');
const serverIndex = fs.readFileSync(indexPath, 'utf-8');

if (serverIndex.includes('connect.facebook.net') && serverIndex.includes('facebook.com')) {
  pass('CSP includes Facebook domains');
} else {
  fail('CSP does NOT include Facebook domains');
}

// 5. Check .env for pixel ID
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const env = fs.readFileSync(envPath, 'utf-8');
  if (env.includes('VITE_META_PIXEL_ID')) {
    pass('.env contains VITE_META_PIXEL_ID');
  } else {
    warn('.env does NOT contain VITE_META_PIXEL_ID - using hardcoded value');
  }
} else {
  warn('.env file not found');
}

// Summary
console.log('\n=== Summary ===');
console.log(`✅ Passed: ${checks.passed}`);
console.log(`⚠️  Warnings: ${checks.warnings}`);
console.log(`❌ Failed: ${checks.failed}`);

if (checks.failed > 0) {
  console.log('\nFailed checks:');
  checks.errors.forEach(e => console.log(`  - ${e}`));
  process.exit(1);
}

process.exit(0);
```

---

## Production Deployment Checklist

Before deploying, verify:

- [ ] **Pixel ID is Correct**
  - [ ] Matches what's in `index.html`
  - [ ] Matches what's in `.env` (if using env var)
  - [ ] Is active in Meta Events Manager

- [ ] **Domain Configured**
  - [ ] Added to pixel's authorized domains in Events Manager
  - [ ] No protocol/www issues (use exact domain)

- [ ] **CSP Headers Correct**
  - [ ] `connect-src` allows `*.facebook.com` and `*.facebook.net`
  - [ ] `script-src` allows `connect.facebook.net`

- [ ] **Events Firing**
  - [ ] PageView events appear immediately on load
  - [ ] ViewContent fires when product page loads
  - [ ] AddToCart fires when item added
  - [ ] Purchase fires on order completion

- [ ] **No Errors**
  - [ ] No CSP violation warnings in console
  - [ ] No fbq undefined errors
  - [ ] No timeout warnings

---

## Recommended Next Steps

1. **Apply Fix 1** (Pixel Load Tracking) - Most impactful
2. **Add Debug Component** (Fix 2) - For diagnosis
3. **Run Verification Script** (Fix 4) - Confirm setup
4. **Test in browser** using debugging guide
5. **Monitor Events Manager** for incoming events
6. **Apply Fix 3** (CSP) if still having issues

---

## Support Resources

- Meta Pixel Troubleshooting: https://www.facebook.com/business/help/1270985581684542
- Events Manager: https://business.facebook.com/em/
- Pixel Configuration: https://developers.facebook.com/docs/facebook-pixel/implementation/conversion-tracking
- CSP & Pixel: https://www.facebook.com/business/help/1130127649784418
