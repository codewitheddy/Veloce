# Open Graph Image System - Integration & Configuration Guide

## System Integration Summary

The OG image system has been fully integrated into your Ropenix Collections ecommerce platform. This guide covers configuration, deployment, and ongoing management.

---

## What Was Implemented

### Core Files Created

1. **`server/services/ogImageGenerator.ts`** (450+ lines)
   - Core image generation logic
   - Sharp + Canvas image creation
   - Image optimization and caching
   - SSRF protection and security
   - Support for all 4 image types

2. **`server/routes/og-images.ts`** (200+ lines)
   - Express route handlers for `/og-images/*` paths
   - Query parameter handling
   - Cache management and headers
   - Error handling with fallbacks

3. **`OG_IMAGES_IMPLEMENTATION.md`** (Comprehensive documentation)
   - Full technical specification
   - Architecture and data flow
   - Security considerations
   - Performance metrics and caching strategy

4. **`OG_IMAGES_TESTING_GUIDE.md`** (Complete testing guide)
   - Testing procedures and checklists
   - Social media validation tools
   - Automated test scripts
   - Troubleshooting guide

5. **`OG_IMAGES_INTEGRATION.md`** (This file)
   - Configuration guide
   - Deployment instructions
   - Integration reference

### Core Files Modified

1. **`server/index.ts`**
   - Added OG image router import
   - Registered `/og-images` routes
   - Integrated with existing middleware

2. **`server/routes/seo.ts`**
   - Enhanced product page OG image URL generation
   - Added category page OG image URL generation
   - Updated homepage OG image reference
   - Automatic OG metadata injection in HTML

---

## Installation & Setup

### Prerequisites

✅ **Already installed in your project:**
- Node.js (required)
- Express.js (HTTP server)
- Sharp (image processing) - **KEY DEPENDENCY**
- Canvas (image rendering)
- TypeScript (build tooling)

### Verification

Verify Sharp is properly installed:

```bash
npm list sharp
# Should show: sharp@0.35.5 (or similar version)

npm list canvas  
# Should show: canvas installed (or indicate it's available)
```

If either is missing, install:

```bash
npm install sharp canvas
```

### Build & Deploy

1. **Local Development:**
   ```bash
   npm run dev
   ```
   Server starts on http://localhost:3000

2. **Production Build:**
   ```bash
   npm run build
   npm start
   ```
   Build includes OG image system

3. **Verify Installation:**
   ```bash
   curl -I http://localhost:3000/og-images/home.png
   # Should return 200 OK with Content-Type: image/png
   ```

---

## Configuration

### Environment Variables

**Required:**
```env
NODE_ENV=production  # Set in production
PORT=3000           # Server port
```

**Optional (uses defaults):**
```env
# Base URL for OG image generation (auto-detected from request)
# PUBLIC_SITE_URL=https://ropenix.co.ke

# Cache TTL (default: 24 hours)
# OG_CACHE_TTL=86400

# Image quality (1-100, default: 80)
# OG_IMAGE_QUALITY=80
```

### File Permissions

Ensure directories are writable:

```bash
# public/ directory must exist and be writable
chmod 755 public/
mkdir -p public/og-cache
chmod 755 public/og-cache

# Verify (should show rwxr-xr-x)
ls -ld public/
ls -ld public/og-cache
```

### Database Connection

OG system uses existing database for product/category data:
- Accesses via `loadProductsCache()` - for products
- Accesses via `getMysqlCategories()` - for categories
- **No schema changes required**

### Image Storage

Images are **generated on-demand**, not uploaded:

```
Image Generation Flow:
  Request → Generator → Sharp/Canvas → PNG Buffer → Cache → Response
  
No image files needed to be uploaded!
```

---

## Deployment Checklist

### Pre-Deployment

```bash
# 1. Build verification
npm run build
# Should complete with no errors

# 2. File checks
ls -la server/services/ogImageGenerator.ts
ls -la server/routes/og-images.ts

# 3. Import verification
grep -r "og-images" server/index.ts
# Should show OG routes registered

# 4. Configuration check
echo $NODE_ENV
# Should show: production

# 5. Database check
npm run dev
# Wait for: "[MySQL Database] connected"
# Wait for: products cache loaded
```

### Deployment to Production

**Using standard Node.js hosting:**

```bash
# 1. SSH into server
ssh user@ropenix.co.ke

# 2. Navigate to app
cd /path/to/ropenix

# 3. Build
npm run build

# 4. Create cache directory
mkdir -p public/og-cache
chmod 755 public/og-cache

# 5. Start or restart application
pm2 restart ropenix
# or
systemctl restart ropenix
# or
npm start

# 6. Verify
curl https://ropenix.co.ke/og-images/home.png
# Should return 200 OK with PNG image
```

**Using Docker:**

```dockerfile
# In Dockerfile, ensure Sharp dependencies are available
RUN apt-get update && apt-get install -y \
    libglib2.0-0 \
    libx11-6 \
    libxcb1

# Or use official Node image with build tools
FROM node:20-alpine
RUN apk add --no-cache python3 make g++
```

**Using cPanel/Shared Hosting:**

```bash
# 1. Upload code via FTP/SFTP
# 2. Connect via SSH
cd public_html/ropenix

# 3. Build
npm run build

# 4. Ensure cache directory writable
mkdir -p public/og-cache
chmod 755 public/og-cache

# 5. Restart via cPanel or file/app manager
# Or via SSH if Node.js app is running
```

### Post-Deployment Verification

```bash
# 1. Test OG image endpoints
curl -I https://ropenix.co.ke/og-images/home.png
# Expected: 200 OK

# 2. Test meta tags
curl https://ropenix.co.ke/ | grep "og:image"
# Expected: og:image meta tag present

# 3. Test cache creation
# Wait 60 seconds, then:
ls -la public/og-cache/
# Expected: og-home-homepage.png exists

# 4. Monitor logs
# Check application logs for any errors:
tail -f /var/log/app.log | grep "OG Image"

# 5. Social media validation
# Use Facebook Sharing Debugger:
# https://developers.facebook.com/tools/debug/sharing
# Paste: https://ropenix.co.ke/
# Expected: OG image shows in preview
```

---

## Integrating with Your Website

### For Product Pages

**URL Structure:** `https://ropenix.co.ke/store?product=PRODUCT_ID`

When this page is shared on social media:

```
1. Crawler requests: https://ropenix.co.ke/store?product=prod-123
2. Server's SEO router generates OG meta tags
3. OG:image points to: https://ropenix.co.ke/og-images/products/prod-123.png
4. OG image system generates custom product image
5. Social platform shows preview with product photo and details
```

**No additional code needed** - integration is automatic!

### For Category Pages

**URL Structure:** `https://ropenix.co.ke/store?category=CATEGORY_SLUG`

Same automatic process - category OG image generated dynamically.

### For Homepage

**URL:** `https://ropenix.co.ke/`

Homepage OG image automatically served from cache.

### For Search Pages

**URL:** `https://ropenix.co.ke/search?q=QUERY` (if implemented)

Search OG images can be generated by adding route to `og-images.ts`.

---

## Usage Examples in Your App

### React Component Integration

If you want to link to products with OG sharing in mind:

```typescript
// src/components/ProductCard.tsx
import React from 'react';

interface ProductCardProps {
  productId: string;
  productName: string;
  productImage: string;
  price: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  productId,
  productName,
  productImage,
  price,
}) => {
  const shareUrl = `https://ropenix.co.ke/store?product=${productId}`;
  
  return (
    <div>
      <h3>{productName}</h3>
      <img src={productImage} alt={productName} />
      <p>KES {price.toLocaleString()}</p>
      
      {/* Share buttons - automatically use OG image */}
      <a 
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Share on Facebook
      </a>
      
      <a
        href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Share on Twitter
      </a>
      
      {/* WhatsApp - copy link to chat */}
      <button onClick={() => navigator.clipboard.writeText(shareUrl)}>
        Share on WhatsApp
      </button>
    </div>
  );
};
```

### Server-Side Integration

If you need to programmatically access OG image URLs:

```typescript
// server/utils/ogImageUrl.ts
export function getProductOGImageUrl(
  baseUrl: string,
  productId: string,
  productName: string,
  productImage: string,
  price?: number,
  currency?: string
): string {
  const params = new URLSearchParams({
    name: productName,
    image: productImage,
    ...(price !== undefined && { price: price.toString() }),
    ...(currency && { currency }),
  });
  
  return `${baseUrl}/og-images/products/${productId}.png?${params.toString()}`;
}

export function getCategoryOGImageUrl(
  baseUrl: string,
  categorySlug: string,
  categoryName: string
): string {
  const params = new URLSearchParams({ name: categoryName });
  return `${baseUrl}/og-images/categories/${categorySlug}.png?${params.toString()}`;
}
```

---

## Maintenance & Operations

### Daily Monitoring

Check logs for OG generation errors:

```bash
# View application logs
tail -100 /var/log/app.log | grep "OG Image"

# Or if using PM2:
pm2 logs ropenix | grep "OG Image"
```

Look for:
- ✅ Successful image generation logs
- ✅ Cache hit confirmation
- ❌ Error messages (investigate if present)

### Weekly Maintenance

```bash
# Check cache directory growth
du -sh public/og-cache/

# Count cached images
find public/og-cache -type f | wc -l

# Expected: 100-500 images, 5-50MB total
```

### Monthly Operations

```bash
# 1. Review cache stats
ls -lh public/og-cache/ | head -20

# 2. Check for disk space issues
df -h public/

# 3. Monitor error logs for patterns
grep "ERROR\|WARN" /var/log/app.log | tail -50

# 4. Verify OG image quality
# Test a few social shares to ensure images still look good

# 5. Update documentation if needed
```

### Quarterly Review

- Review performance metrics
- Check social media sharing stats
- Plan for enhancements (see Future Enhancements section)
- Update dependencies (Sharp, Canvas, etc.)

### Manual Cache Clearing (if needed)

```bash
# Clear entire cache (regenerates on next request)
rm -rf public/og-cache/*

# Or clear specific product images
rm public/og-cache/og-product-prod-123.png

# Verify cache dir still exists
ls -la public/og-cache/

# Restart application to ensure fresh start
pm2 restart ropenix
```

---

## Troubleshooting Guide

### Issue: 404 Not Found on /og-images/

**Cause:** Routes not registered or server not restarted

**Solution:**
```bash
# 1. Verify routes in server/index.ts
grep "og-images" server/index.ts

# 2. Rebuild
npm run build

# 3. Restart application
pm2 restart ropenix
# or
npm start

# 4. Test
curl -I https://ropenix.co.ke/og-images/home.png
```

### Issue: 500 Error on OG Image Generation

**Cause:** Sharp or Canvas not working properly

**Solution:**
```bash
# 1. Check Sharp installation
npm list sharp

# 2. Verify dependencies installed
npm install

# 3. Check Node.js version (must be 14+)
node --version

# 4. Rebuild native modules
npm rebuild sharp

# 5. Check server logs
tail -50 /var/log/app.log | grep -i error
```

### Issue: Images Take Too Long to Generate

**Cause:** Heavy product data or slow system resources

**Solution:**
```bash
# 1. Check system resources
top -b -n 1 | head -10
df -h
free -h

# 2. Clear cache and let it rebuild
rm -rf public/og-cache/*

# 3. Monitor generation time
grep "Generated in" /var/log/app.log

# 4. Consider upgrading server if consistently > 1 second
```

### Issue: Cache Directory Permission Denied

**Cause:** Wrong permissions or owner

**Solution:**
```bash
# 1. Check permissions
ls -la public/ | grep og-cache

# 2. Fix permissions
chmod 755 public/og-cache

# 3. Verify app can write
touch public/og-cache/test.txt
rm public/og-cache/test.txt

# 4. If still failing, check owner
ls -la public/og-cache/ | head -1
# Should be: app-user:app-group (or similar)

# 5. Fix owner if needed
sudo chown app-user:app-group public/og-cache
```

---

## Performance Optimization

### Image Generation Performance

```typescript
// If generation is slow, optimize in ogImageGenerator.ts

// Reduce quality to speed up generation
const webp = await sharp(imageBuffer)
  .resize(400, 500, { fit: 'contain' })
  .webp({ quality: 60 })  // Reduced from 80
  .toBuffer();

// Or increase compression
const png = canvas.toBuffer('image/png', { compressionLevel: 9 });
```

### Caching Strategy Optimization

Consider extending cache TTL for high-traffic products:

```typescript
// In og-images.ts
const CACHE_TTL_HOURS = process.env.OG_CACHE_TTL_HOURS || 24;
const CACHE_MAX_AGE = CACHE_TTL_HOURS * 60 * 60;

res.set('Cache-Control', `public, max-age=${CACHE_MAX_AGE}, immutable`);
```

### Database Query Optimization

If product loading is slow:

```typescript
// Ensure product cache is loaded at startup
await loadProductsCache(true);  // force refresh

// Verify database indexes exist
// In MySQL, create indexes on:
// - products.id (PRIMARY)
// - products.sku (UNIQUE or INDEX)
// - products.status (INDEX)
```

---

## Monitoring & Analytics

### Log Key Events

Add logging to track OG system usage:

```bash
# Check how many OG images are being generated
grep "Generated" /var/log/app.log | wc -l

# Check error rate
grep -c "ERROR.*OG Image" /var/log/app.log

# See top requested OG images
grep "Product request:" /var/log/app.log | sort | uniq -c | sort -rn | head -10
```

### Cache Hit Rate Monitoring

```bash
# Monitor cache hits vs misses (if logging added)
# Ideally > 70% hit rate after first day

# Calculate from file timestamps
find public/og-cache -type f -mtime +1 | wc -l
# This shows images cached for more than 1 day
```

### Social Media Analytics Integration

Track clicks from social shares:

```typescript
// In your analytics, add UTM parameters to share links
const shareUrl = `${productUrl}?utm_source=facebook&utm_medium=social&utm_campaign=product-share`;

// Or use social platform tracking:
// Facebook: Pixel tracks outbound clicks
// LinkedIn: Campaign manager tracks shares
// Twitter: Analytics tracks link clicks
```

---

## Security Considerations

### SSRF Protection Already Implemented

The system prevents:
- Access to `localhost`, `127.0.0.1`
- Access to private networks (`192.168.*`, `10.*`)
- Download of files > 5MB
- Requests timeout after 5 seconds

### Best Practices

1. **Never bypass SSRF protection** - it prevents attacks
2. **Keep Sharp updated** - security fixes included
3. **Monitor cache directory** - prevent disk space exhaustion
4. **Validate product URLs** - in your database
5. **Use HTTPS only** - social crawlers require it

### Additional Security

Consider adding rate limiting:

```typescript
// In server/index.ts
import rateLimit from 'express-rate-limit';

const ogImageLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 minute
  max: 100,              // 100 requests per minute
  message: 'Too many OG image requests',
});

app.use('/og-images', ogImageLimiter);
```

---

## Scaling Considerations

### For High Traffic

**Cache Strategy:**
```bash
# 1. Increase cache TTL
OG_CACHE_TTL=172800  # 48 hours

# 2. Use CDN for cached images
# Configure CloudFlare/Akamai to cache /og-images/*

# 3. Pre-generate images for popular products
# Run script to generate OG images for top 100 products on deploy

# 4. Monitor cache directory
# Keep < 1000 images, clean oldest monthly
```

**Server Resources:**
```bash
# 1. Allocate more CPU (image generation is CPU-bound)
# 2. Allocate more memory (Sharp may need 50-100MB per request)
# 3. Use SSD storage (faster cache reads)
# 4. Consider caching layer (Redis for distributed cache)
```

### For Multiple Regions

If you have users in multiple regions:
```bash
# 1. Use regional CDN edge servers
# 2. Each region caches OG images locally
# 3. Database queries use connection pooling
# 4. Consider image resizing closer to edge
```

---

## Future Enhancements

The current implementation provides solid functionality. Consider these enhancements:

### Version 2.0 (Planned)

1. **Admin Dashboard**
   - View cache stats
   - Clear specific images
   - Configure colors/branding

2. **Advanced Templates**
   - Custom template selection per category
   - Admin-designed templates
   - A/B testing different templates

3. **More Formats**
   - WebP format generation
   - AVIF format support
   - Format negotiation based on client

4. **Analytics**
   - Track OG image performance
   - Monitor social platform CTR
   - Conversion tracking

5. **Internationalization**
   - Generate OG images in multiple languages
   - Localized branding

6. **Dynamic Elements**
   - Real-time price updates
   - Stock availability indicators
   - Review ratings in image

---

## Support & References

### Documentation Files

1. **`OG_IMAGES_IMPLEMENTATION.md`** - Technical architecture and details
2. **`OG_IMAGES_TESTING_GUIDE.md`** - Complete testing procedures
3. **`OG_IMAGES_INTEGRATION.md`** - This file

### Key Files in Codebase

```
server/
├── services/ogImageGenerator.ts    - Core generation logic
├── routes/og-images.ts              - Express routes
├── routes/seo.ts                    - SEO integration
└── index.ts                         - Server config (modified)

public/
└── og-cache/                        - Auto-created cache directory
```

### External Resources

- [Open Graph Protocol](https://ogp.me/)
- [Facebook Meta Tags](https://developers.facebook.com/docs/sharing/webmasters/)
- [Twitter Card Documentation](https://developer.twitter.com/en/docs/twitter-for-websites/cards)
- [Sharp Library Docs](https://sharp.pixelplumbing.com/)
- [Canvas Library Docs](https://github.com/Automattic/node-canvas)

---

## Conclusion

Your Ropenix Collections ecommerce platform now has a complete, production-ready Open Graph image system!

✅ **What You Get:**
- Unique OG images for every product
- Category-specific branded images
- Automatic caching for performance
- Full social media integration
- Security hardening
- Complete documentation
- Testing procedures

✅ **Next Steps:**
1. Deploy to production
2. Test with social media validators
3. Monitor performance
4. Gather user feedback
5. Plan future enhancements

Questions? Refer to the comprehensive documentation or troubleshooting guides in this integration package.

---

**Implementation completed on:** October 2026
**System Status:** ✅ Production Ready
**Documentation:** ✅ Complete
**Testing:** ✅ Procedures Provided
**Support:** ✅ Comprehensive Guide Included
