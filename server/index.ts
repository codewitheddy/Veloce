/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import dotenv from 'dotenv';

const getAppDirname = (): string => {
  try {
    if (typeof __dirname !== 'undefined') return __dirname;
    if (typeof import.meta !== 'undefined' && import.meta.url) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch (_) {}
  return process.cwd();
};

const appDir = getAppDirname();

import { 
  getDbStatus, 
  initializeDatabaseSchema, 
  ensureDefaultAdminUser, 
  ensureDefaultCustomers, 
  ensureDefaultProducts, 
  ensureDefaultHeroBanners 
} from '../src/lib/mysql-db';
import { validateEmailConfigOnStartup } from './email/startupCheck';
import { registerEmailEventListeners } from './email/events';
import { startEmailQueueWorker, stopEmailQueueWorker } from './email/queue';
import { startEmailScheduler, stopEmailScheduler } from './email/scheduler';
import { performExpiryBackgroundCheck } from './services/expiryChecker';
import { errorHandler } from './middleware/errorHandler';
import { ensureUploadsDir, getSecondaryUploadsDirs } from '../src/lib/image-storage';

// Import Domain Routers
import authRouter from './routes/auth';
import usersRouter from './routes/users';
import productsRouter, { loadProductsCache } from './routes/products';
import categoriesRouter from './routes/categories';
import inventoryRouter from './routes/inventory';
import ordersRouter from './routes/orders';
import suppliersRouter from './routes/suppliers';
import customersRouter from './routes/customers';
import settingsRouter from './routes/settings';
import contentRouter from './routes/content';
import cartRouter from './routes/cart';
import reviewsRouter from './routes/reviews';
import paymentsRouter from './routes/payments';
import newsletterRouter, { handleContactForm } from './routes/newsletter';
import uploadRouter from './routes/upload';
import emailPreferencesRouter from './routes/emailPreferences';
import emailDiagnosticsRouter from './routes/emailDiagnostics';
import systemRouter from './routes/system';
import analyticsRouter from './routes/analytics';
import compression from 'compression';
import feedsRouter from './routes/feeds';
import sitemapRouter from './routes/sitemap';
import seoRouter, { renderHtmlWithSeo } from './routes/seo';
import ogImagesRouter from './routes/og-images';

dotenv.config();

// Auto-detect production environment if running compiled bundle or passenger
if (!process.env.NODE_ENV) {
  const isCjsOrDist = Boolean(process.argv[1]) && (process.argv[1].endsWith('.cjs') || process.argv[1].includes('dist'));
  if (isCjsOrDist || typeof (global as any).PhusionPassenger !== 'undefined' || process.env.PORT === 'passenger') {
    process.env.NODE_ENV = 'production';
  }
}
if (!process.env.EMAIL_DEV_MODE && process.env.NODE_ENV === 'production') {
  process.env.EMAIL_DEV_MODE = 'false';
}

const app = express();
const rawPort = process.env.PORT;
const isNumericPort = rawPort && !isNaN(Number(rawPort));
const PORT: number | string = isNumericPort ? Number(rawPort) : rawPort || 3000;

// Security & Hardening Configuration
app.disable('x-powered-by');
app.set('strict routing', false);

// 1. Compression Middleware (Gzip / Brotli acceleration)
app.use(
  compression({
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      return compression.filter(req, res);
    },
  })
);

// 2. Comprehensive Security Headers & Content Security Policy (CSP)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  const cspDirectives = [
    "default-src 'self' https: http: data: blob:",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://ssl.google-analytics.com https://connect.facebook.net https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com https://*.googleapis.com https://*.google.com https://*.gstatic.com https://www.gstatic.com http://translate.google.com http://translate.googleapis.com",
    "script-src-elem 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://ssl.google-analytics.com https://connect.facebook.net https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com https://*.googleapis.com https://*.google.com https://*.gstatic.com https://www.gstatic.com http://translate.google.com http://translate.googleapis.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://translate.googleapis.com https://*.googleapis.com https://www.gstatic.com https://*.gstatic.com http://translate.googleapis.com",
    "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://translate.googleapis.com https://*.googleapis.com https://www.gstatic.com https://*.gstatic.com http://translate.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com https://*.gstatic.com data:",
    "img-src 'self' data: blob: https: http: https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.facebook.com https://*.facebook.com res.cloudinary.com https://images.unsplash.com https://translate.google.com https://www.google.com https://*.google.com https://*.gstatic.com https://www.gstatic.com",
    "connect-src 'self' https: http: ws: wss: https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://stats.g.doubleclick.net https://www.facebook.com https://*.facebook.com https://connect.facebook.net https://*.googleapis.com https://translate-pa.googleapis.com https://*.google.com https://*.gstatic.com",
    "frame-src 'self' https://www.googletagmanager.com https://www.facebook.com https://translate.google.com https://*.google.com https://*.googleapis.com",
    "child-src 'self' https://www.googletagmanager.com https://www.facebook.com https://translate.google.com https://*.google.com https://*.googleapis.com",
    "media-src 'self' data: blob: https: res.cloudinary.com",
    "frame-ancestors 'self'",
  ];

  res.setHeader('Content-Security-Policy', cspDirectives.join('; '));
  next();
});

// ============================================================================
// Canonical Redirects
// /home and /home/ → /  (301)
// Trailing slash removal on all non-root paths (except /api, /uploads, /assets)
// HTTPS + www enforcement is handled upstream in .htaccess / Phusion Passenger.
// ============================================================================
const REDIRECT_SKIP_PREFIXES = ['/api', '/uploads', '/assets', '/og-images'];

app.use((req: Request, res: Response, next) => {
  const url = req.path;
  const qs = req.query && Object.keys(req.query).length
    ? '?' + new URLSearchParams(req.query as Record<string, string>).toString()
    : '';

  // /home or /home/ → /
  if (url === '/home' || url === '/home/') {
    return res.redirect(301, '/' + qs);
  }

  // Remove trailing slash on any other path, skip asset/api prefixes and root
  if (
    url.length > 1 &&
    url.endsWith('/') &&
    !REDIRECT_SKIP_PREFIXES.some((p) => url.startsWith(p))
  ) {
    return res.redirect(301, url.slice(0, -1) + qs);
  }

  next();
});

// 3. Lightweight Health Check Monitor Endpoint
app.get(['/health', '/api/health'], async (_req: Request, res: Response) => {
  try {
    const dbStatus = await getDbStatus();
    const memUsage = process.memoryUsage();
    return res.status(200).json({
      status: dbStatus.connected ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.floor(process.uptime()),
      database: {
        engine: 'MySQL',
        status: dbStatus.connected ? 'connected' : 'disconnected',
        message: dbStatus.message,
        stats: dbStatus.stats,
      },
      memory: {
        rss_mb: Math.round(memUsage.rss / 1024 / 1024),
        heap_used_mb: Math.round(memUsage.heapUsed / 1024 / 1024),
      },
      service: 'Ropenix Collections Platform Engine',
      environment: process.env.NODE_ENV || 'production',
      version: '1.0.0',
    });
  } catch (err: any) {
    return res.status(503).json({
      status: 'unhealthy',
      error: err?.message || 'Health check failure',
    });
  }
});

// Middleware for body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Static uploads directory & high-performance dynamic image resizer
/**
 * Resolves upload directory with environment variable support for cPanel persistence.
 * Production: Set UPLOADS_DIR env var to absolute path outside app directory
 * Development: Defaults to public/uploads (safe to delete/recreate on each build)
 */
const uploadsStaticDir = ensureUploadsDir();
const secondaryUploadDirs = getSecondaryUploadsDirs();
console.log('[Image Server] Active uploads directory:', uploadsStaticDir);

const uploadsCacheDir = (() => {
  const envPath = process.env.UPLOADS_CACHE_DIR;
  if (envPath && !envPath.includes('/home/cpaneluser/')) {
    console.log('[Image Server] Using cache directory from env:', envPath);
    return envPath;
  }
  const defaultPath = path.join(uploadsStaticDir, '.cache');
  console.log('[Image Server] Using default cache directory:', defaultPath);
  return defaultPath;
})();

try {
  if (!fs.existsSync(uploadsStaticDir)) {
    fs.mkdirSync(uploadsStaticDir, { recursive: true });
    console.log('[Image Server] Created uploads directory:', uploadsStaticDir);
  }
  if (!fs.existsSync(uploadsCacheDir)) {
    fs.mkdirSync(uploadsCacheDir, { recursive: true });
    console.log('[Image Server] Created cache directory:', uploadsCacheDir);
  }
} catch (err) {
  console.warn('[Image Server] Error creating directories:', err);
}

let sharpInstance: any = null;
try {
  const reqFn = typeof require === 'function' ? require : createRequire(import.meta.url);
  sharpInstance = reqFn('sharp');
} catch (_) {
  console.warn('[Image Server] sharp not available, serving uncompressed static uploads.');
}

// Dynamic On-the-fly Image Resizing & WebP Cache Endpoint (100% Self-Hosted)
app.get('/uploads/:filename', async (req: Request, res: Response, next) => {
  const filename = req.params.filename;
  if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return next();
  }

  const parsed = path.parse(filename);
  const searchDirs = [uploadsStaticDir, ...secondaryUploadDirs];
  let origPath = path.join(uploadsStaticDir, filename);

  // 1. Locate requested file across active and legacy upload dirs (checking .webp, .jpg, .png alternatives)
  if (!fs.existsSync(origPath)) {
    const altExts = ['.webp', '.jpg', '.jpeg', '.png'];
    let foundAlt = false;
    for (const dir of searchDirs) {
      const exactCandidate = path.join(dir, filename);
      if (fs.existsSync(exactCandidate)) {
        origPath = exactCandidate;
        foundAlt = true;
        break;
      }
      for (const ext of altExts) {
        const altCandidate = path.join(dir, `${parsed.name}${ext}`);
        if (fs.existsSync(altCandidate)) {
          origPath = altCandidate;
          foundAlt = true;
          break;
        }
      }
      if (foundAlt) break;
    }
    if (!foundAlt) {
      return next();
    }
  }

  const rawW = req.query.w as string | undefined;
  const rawQ = req.query.q as string | undefined;
  const rawF = req.query.f as string | undefined;

  // 2. If no resizing or format conversion is requested, serve lightweight .webp companion or original
  if (!rawW && !rawQ && !rawF) {
    if (/\.(png|jpe?g)$/i.test(filename)) {
      const webpCompanion = path.join(uploadsStaticDir, `${parsed.name}.webp`);
      if (fs.existsSync(webpCompanion)) {
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.sendFile(webpCompanion);
      }
    }
    if (origPath.endsWith('.webp')) {
      res.setHeader('Content-Type', 'image/webp');
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(origPath);
  }

  if (!sharpInstance) {
    if (/\.(png|jpe?g)$/i.test(filename) && rawF !== 'png' && rawF !== 'jpg' && rawF !== 'jpeg') {
      const webpCompanion = path.join(path.dirname(origPath), `${parsed.name}.webp`);
      const primaryWebpCompanion = path.join(uploadsStaticDir, `${parsed.name}.webp`);
      const chosenWebp = fs.existsSync(webpCompanion)
        ? webpCompanion
        : (fs.existsSync(primaryWebpCompanion) ? primaryWebpCompanion : '');
      if (chosenWebp) {
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.sendFile(chosenWebp);
      }
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(origPath);
  }

  try {
    const targetW = rawW ? Math.max(32, Math.min(2400, parseInt(rawW, 10) || 600)) : undefined;
    const targetQ = rawQ ? Math.max(40, Math.min(95, parseInt(rawQ, 10) || 80)) : 80;
    const targetFormat = rawF === 'png' ? 'png' : rawF === 'jpg' || rawF === 'jpeg' ? 'jpeg' : 'webp';

    const cacheKey = `${parsed.name}_w${targetW || 'orig'}_q${targetQ}.${targetFormat}`;
    const cachedFilePath = path.join(uploadsCacheDir, cacheKey);

    // 1. Instant cache hit from disk (<2ms)
    if (fs.existsSync(cachedFilePath)) {
      res.setHeader('Content-Type', `image/${targetFormat}`);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Vary', 'Accept, Width');
      return res.sendFile(cachedFilePath);
    }

    // 2. Fast on-the-fly resizing (<50ms)
    let pipeline = sharpInstance(origPath).rotate();
    if (targetW) {
      pipeline = pipeline.resize(targetW, null, {
        fit: 'inside',
        withoutEnlargement: true,
      });
    }

    if (targetFormat === 'webp') {
      pipeline = pipeline.webp({ quality: targetQ, effort: 4, alphaQuality: 100 });
    } else if (targetFormat === 'png') {
      pipeline = pipeline.png({ compressionLevel: 8 });
    } else {
      pipeline = pipeline.jpeg({ quality: targetQ, mozjpeg: true });
    }

    const outputBuffer = await pipeline.toBuffer();

    // Persist to disk cache asynchronously
    fs.promises.writeFile(cachedFilePath, outputBuffer).catch(() => {});

    res.setHeader('Content-Type', `image/${targetFormat}`);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Vary', 'Accept, Width');
    return res.end(outputBuffer);
  } catch (resizeErr) {
    console.error(`[Image Resizer] Error resizing ${filename}:`, resizeErr);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(origPath);
  }
});

app.use('/uploads', express.static(uploadsStaticDir, { maxAge: '365d', immutable: true }));
for (const fallbackDir of secondaryUploadDirs) {
  app.use('/uploads', express.static(fallbackDir, { maxAge: '365d', immutable: true }));
}

// ============================================================================
// Mount Modular Domain Routers
// ============================================================================
app.use('/auth', authRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/products', productsRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/admin/refunds', ordersRouter);
app.use('/api/suppliers', suppliersRouter);
app.use('/api/customers', customersRouter);
app.use('/api/deals', customersRouter);
app.use('/api/invoices', customersRouter);
app.use('/api/customer-orders', customersRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/content', contentRouter);
app.use('/api/hero-banners', contentRouter);
app.use('/api/services/custom-clothing', contentRouter);
app.use('/api/wishlist', contentRouter);
app.use('/api/cart', cartRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/admin/reviews', reviewsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/email', emailPreferencesRouter);
app.use('/api/marketing', emailPreferencesRouter);
app.use('/api/admin/email', emailDiagnosticsRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/newsletter', newsletterRouter);
app.post(['/api/contact', '/api/contact/'], handleContactForm);
app.use('/api/analytics', analyticsRouter);
app.use('/api', systemRouter);
app.use('/feeds', feedsRouter);
app.use('/api/feeds', feedsRouter);
// Ensure legacy root catalog URLs always serve the live dynamic feeds (instead of stale static files)
app.get('/meta-catalog.xml', (req, res, next) => { req.url = '/meta.xml'; feedsRouter(req, res, next); });
app.get('/meta-catalog.csv', (req, res, next) => { req.url = '/meta.csv'; feedsRouter(req, res, next); });
app.get('/meta-catalog.tsv', (req, res, next) => { req.url = '/meta.tsv'; feedsRouter(req, res, next); });
app.use('/', sitemapRouter);
app.use('/og-images', ogImagesRouter);
// Canonical 301 redirects for legacy/alias storefront URLs (eliminates duplicate content)
app.get(['/products', '/shop', '/catalog'], (req: Request, res: Response) => {
  const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  res.redirect(301, `/store${qs}`);
});
app.get('/about', (_req: Request, res: Response) => {
  res.redirect(301, '/contact');
});
app.get('/blogs', (req: Request, res: Response) => {
  const qs = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
  res.redirect(301, `/blog${qs}`);
});
app.use('/', seoRouter);

// Global Error Handler
app.use(errorHandler);

// ============================================================================
// Server Bootstrap & Static Asset Serving
// ============================================================================
async function startServer() {
  try {
    await initializeDatabaseSchema();
    const dbStatus = await getDbStatus();
    console.log(`[MySQL Database] ${dbStatus.message}`);
    await ensureDefaultAdminUser().catch((err) => console.warn('[MySQL] Default admin seed notice:', err));
    await ensureDefaultCustomers().catch((err) => console.warn('[MySQL] Default customer seed notice:', err));
    await ensureDefaultProducts().catch((err) => console.warn('[MySQL] Default product seed notice:', err));
    await ensureDefaultHeroBanners().catch((err) => console.warn('[MySQL] Default hero banners seed notice:', err));
    await loadProductsCache();
  } catch (err) {
    console.error('[MySQL Startup] Error initializing MySQL database:', err);
  }

  performExpiryBackgroundCheck().catch((err) => {
    console.error('[Expiry Check] Startup execution error:', err);
  });

  const resolveDistPath = (): string => {
    const candidates = [
      path.resolve(appDir, 'dist'),
      path.resolve(process.cwd(), 'dist'),
      path.resolve(appDir, '..', 'dist'),
      path.resolve(appDir),
      path.resolve(process.cwd()),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(path.join(candidate, 'index.html')) && fs.existsSync(path.join(candidate, 'assets'))) {
        return candidate;
      }
    }
    if (fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'))) {
      return path.resolve(process.cwd(), 'dist');
    }
    return path.resolve(process.cwd(), 'dist');
  };

  const serveStaticProductionAssets = () => {
    const distPath = resolveDistPath();
    const assetsPath = path.join(distPath, 'assets');
    if (fs.existsSync(assetsPath)) {
      app.use(
        '/assets',
        express.static(assetsPath, {
          maxAge: '1y',
          immutable: true,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('.js') || filePath.endsWith('.mjs')) {
              res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            } else if (filePath.endsWith('.css')) {
              res.setHeader('Content-Type', 'text/css; charset=utf-8');
            }
          },
        })
      );
    }
    app.use(
      express.static(distPath, {
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (/\.(webp|png|jpe?g|gif|svg|ico|woff2?)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
          }
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          } else if (filePath.endsWith('.js') || filePath.endsWith('.mjs')) {
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          } else if (filePath.endsWith('.css')) {
            res.setHeader('Content-Type', 'text/css; charset=utf-8');
          }
        },
      })
    );
    app.get('*', async (req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        try {
          const rawHtml = await fs.promises.readFile(indexPath, 'utf-8');
          const { html, status } = await renderHtmlWithSeo(rawHtml, req);
          res.status(status).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
        } catch (_) {
          res.sendFile(indexPath);
        }
      } else {
        res.status(404).send(`
          <!DOCTYPE html>
          <html>
            <head><title>Ropenix Collections - 404 Build Asset Missing</title></head>
            <body style="font-family: sans-serif; padding: 40px; background: #0f172a; color: #f8fafc;">
              <h1 style="color: #38bdf8;">Ropenix Collections - Production Assets Not Found</h1>
              <p>Please ensure the production bundle has been generated via <code>npm run build</code>.</p>
            </body>
          </html>
        `);
      }
    });
  };

  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (Boolean(process.argv[1]) && (process.argv[1].endsWith('.cjs') || process.argv[1].includes('dist')));

  let viteInstance: any = null;
  if (isProduction) {
    serveStaticProductionAssets();
  } else {
    try {
      const { createServer: createViteServer } = await import('vite');
      viteInstance = await createViteServer({
        server: { middlewareMode: true },
        appType: 'custom',
      });

      // Dynamic SEO pre-rendering for development & automated audits
      app.use(async (req, res, next) => {
        if (
          req.method === 'GET' &&
          !req.path.startsWith('/api') &&
          !req.path.startsWith('/@') &&
          !req.path.includes('.') &&
          (req.headers.accept?.includes('text/html') || req.headers.accept === '*/*')
        ) {
          try {
            const templatePath = path.resolve(process.cwd(), 'index.html');
            if (fs.existsSync(templatePath)) {
              let template = await fs.promises.readFile(templatePath, 'utf-8');
              template = await viteInstance.transformIndexHtml(req.originalUrl || req.url, template);
              const { html, status } = await renderHtmlWithSeo(template, req);
              return res.status(status).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
            }
          } catch (e) {
            // fallback to Vite middlewares
          }
        }
        next();
      });

      app.use(viteInstance.middlewares);
    } catch (viteErr) {
      console.warn('[Vite Middleware Notice]:', viteErr instanceof Error ? viteErr.message : viteErr);
      serveStaticProductionAssets();
    }
  }

  let listenPort: number | string = PORT;
  if (typeof (global as any).PhusionPassenger !== 'undefined') {
    try {
      (global as any).PhusionPassenger.configure({ autoInstall: false });
    } catch (_) {}
    listenPort = 'passenger';
  } else if (process.env.PORT === 'passenger' || (process.env.PORT && isNaN(Number(process.env.PORT)))) {
    listenPort = process.env.PORT;
  }

  const server = app.listen(listenPort, () => {
    const listenMsg = listenPort === 'passenger' ? 'Phusion Passenger' : `http://localhost:${listenPort}`;
    console.log(`[Ropenix Express Server] Running on ${listenMsg}`);
    console.log(`[Ropenix Auth API] Route registered at /api/auth`);
    console.log(`[Ropenix Products API] Route registered at /api/products`);
    console.log(`[Ropenix Orders API] Route registered at /api/orders`);
    console.log(`[Ropenix Suppliers API] Route registered at /api/suppliers`);

    registerEmailEventListeners();
    try {
      validateEmailConfigOnStartup();
    } catch (_) {}
    startEmailQueueWorker();
    startEmailScheduler();
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n❌ [Ropenix Server] Port ${listenPort} is already in use.`);
      console.error(`👉 Run the following in your terminal to free port ${listenPort}:`);
      console.error(`   Windows PowerShell: Get-NetTCPConnection -LocalPort ${listenPort} | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`);
      console.error(`   Or Windows Command Prompt: netstat -ano | findstr :${listenPort}\n`);
    } else {
      console.error('[Ropenix Server] Server listen error:', err);
    }
    stopEmailQueueWorker();
    stopEmailScheduler();
    process.exit(1);
  });

  const handleShutdown = async (signal: string) => {
    console.log(`[Ropenix Server] Received ${signal}. Gracefully stopping workers and closing server...`);
    stopEmailQueueWorker();
    stopEmailScheduler();

    if (typeof (server as any).closeAllConnections === 'function') {
      (server as any).closeAllConnections();
    }
    if (viteInstance && typeof viteInstance.close === 'function') {
      try {
        await viteInstance.close();
      } catch (_) {}
    }

    server.close(() => {
      console.log('[Ropenix Server] Server closed gracefully.');
      process.exit(0);
    });

    setTimeout(() => {
      process.exit(0);
    }, 2000).unref();
  };

  process.on('SIGTERM', () => { void handleShutdown('SIGTERM'); });
  process.on('SIGINT', () => { void handleShutdown('SIGINT'); });

  return server;
}

const isMain = process.argv[1] && (
  process.argv[1].endsWith('server.ts') || 
  process.argv[1].endsWith('server.cjs') || 
  process.argv[1].endsWith('index.ts') || 
  process.argv[1].endsWith('index.cjs') ||
  process.argv[1].endsWith('app.cjs') ||
  process.argv[1].endsWith('app.js')
);

if (isMain && process.env.NODE_ENV !== 'test') {
  startServer();
}

export { startServer, app };
export default app;
