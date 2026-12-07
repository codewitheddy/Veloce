# Open Graph Image System - Testing & Validation Guide

## Quick Start Testing

### 1. Test Local Development

Start the development server:

```bash
npm run dev
```

The application will start on `http://localhost:3000` (or configured PORT).

### 2. Test OG Image Generation

Test each image type:

#### Homepage OG Image
```
http://localhost:3000/og-images/home.png
```
✅ Expected: PNG image with Ropenix branding, logo, tagline, and features listed

#### Product OG Image  
```
http://localhost:3000/og-images/products/sample-product.png
```
✅ Expected: PNG image showing product placeholder with product details

#### Category OG Image
```
http://localhost:3000/og-images/categories/shoes.png
```
✅ Expected: PNG image with gradient background and "SHOES" category name

#### Search OG Image
```
http://localhost:3000/og-images/search.png?q=shoes
```
✅ Expected: PNG image with search query "shoes" displayed

### 3. Verify Meta Tags

#### Check Product Page Meta Tags
```bash
curl http://localhost:3000/store?product=1 | grep -A2 "og:image"
```

Expected output should include:
```html
<meta property="og:image" content="http://localhost:3000/og-images/products/1.png?..." />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
```

#### Check Homepage Meta Tags  
```bash
curl http://localhost:3000/ | grep "og:image"
```

Expected output:
```html
<meta property="og:image" content="http://localhost:3000/og-images/home.png" />
```

---

## Production Testing

### Prerequisites

1. **Domain deployed:** Application must be publicly accessible via HTTPS
2. **DNS configured:** Domain must resolve correctly
3. **SSL certificate:** Valid HTTPS certificate required (OG crawlers require HTTPS)
4. **Products in database:** At least one active product for testing

### 1. Direct URL Testing

Test OG image endpoints directly:

#### Homepage
```
https://ropenix.co.ke/og-images/home.png
```

Should return:
- Status: `200 OK`
- Content-Type: `image/png`
- Cache-Control: `public, max-age=86400, immutable`
- File size: 50-150KB

#### Product (with actual product ID)
```
https://ropenix.co.ke/og-images/products/prod-123.png
```

Should return:
- Status: `200 OK`
- Content-Type: `image/png`
- File size: 50-150KB

#### Category
```
https://ropenix.co.ke/og-images/categories/shoes.png
```

Should return:
- Status: `200 OK`
- File properly cached after first request

### 2. Meta Tags Verification

#### Using curl with headers
```bash
curl -I https://ropenix.co.ke/store?product=prod-123
```

Verify response headers:
- `Content-Type: text/html; charset=utf-8`
- `Cache-Control: no-cache, no-store, must-revalidate`

#### Verify HTML contains OG tags
```bash
curl https://ropenix.co.ke/store?product=prod-123 | grep "og:"
```

Expected lines:
```html
<meta property="og:type" content="product" />
<meta property="og:title" content="[Product Name] | Ropenix Collections" />
<meta property="og:description" content="[Product description]" />
<meta property="og:image" content="https://ropenix.co.ke/og-images/products/prod-123.png?..." />
<meta property="og:url" content="https://ropenix.co.ke/store?product=prod-123" />
```

---

## Social Media Validation Tools

### 1. Facebook Sharing Debugger

**URL:** https://developers.facebook.com/tools/debug/sharing

**Steps:**
1. Navigate to the tool
2. Enter test URL: `https://ropenix.co.ke/store?product=prod-123`
3. Click "Debug"
4. Verify:
   - ✅ OG title displays correctly
   - ✅ OG description shows
   - ✅ OG image thumbnail displays
   - ✅ Image dimensions are 1200×630 or close
   - ✅ No "Missing required property" errors

**Preview:**
- Shows how link will appear in Facebook feed
- Click "Scrape Again" to force fresh image cache

### 2. LinkedIn Post Inspector

**URL:** https://www.linkedin.com/post-inspector/

**Steps:**
1. Navigate to the tool (requires LinkedIn login)
2. Paste URL: `https://ropenix.co.ke/store?product=prod-123`
3. Click "Inspect"
4. Verify:
   - ✅ Title displays
   - ✅ Description shows (first 160 chars)
   - ✅ Image preview shows OG image
   - ✅ No validation errors

**Preview:**
- Shows how link will appear in LinkedIn post/comments
- Shows platform-specific formatting

### 3. Twitter Card Validator

**URL:** https://cards-dev.twitter.com/validator

**Steps:**
1. Navigate to the tool (requires Twitter developer login)
2. Enter URL: `https://ropenix.co.ke/store?product=prod-123`
3. Click "Preview card"
4. Verify:
   - ✅ Card type is "summary_large_image"
   - ✅ Title displays correctly
   - ✅ OG image shows as large preview
   - ✅ No "Invalid URL" or SSL certificate errors

**Preview:**
- Shows card as it appears in Twitter feed
- Displays mobile and desktop previews

### 4. Open Graph Debugger (Alternative)

**URL:** https://www.opengraphcheck.com/

**Steps:**
1. Navigate to the tool
2. Enter URL: `https://ropenix.co.ke/store?product=prod-123`
3. Click "Check" or "Validate"
4. Verify all OG properties are present and valid

---

## Test Scenarios

### Scenario 1: Product Page Share

**Setup:**
- Product ID: `prod-123`
- Product Name: "Premium Tailored Shirt"
- Product Price: 5500 KES
- Product Image: Available

**Test Steps:**

1. Direct image test:
   ```bash
   curl -I https://ropenix.co.ke/og-images/products/prod-123.png
   ```
   Expected: 200 OK, PNG image

2. Meta tags test:
   ```bash
   curl https://ropenix.co.ke/store?product=prod-123 | grep "og:image"
   ```
   Expected: OG image URL with product parameters

3. Social validation:
   - Facebook Debugger: Should show product image preview
   - LinkedIn Inspector: Should show product details
   - Twitter Validator: Should display summary_large_image card

**Expected Result:** All tools show consistent product information and custom OG image

### Scenario 2: Category Page Share

**Setup:**
- Category Slug: `shoes`
- Category Name: "Premium Footwear"

**Test Steps:**

1. Direct image test:
   ```bash
   curl -I https://ropenix.co.ke/og-images/categories/shoes.png
   ```
   Expected: 200 OK, PNG with gradient and category name

2. Meta tags test:
   ```bash
   curl https://ropenix.co.ke/store?category=shoes | grep "og:"
   ```
   Expected: OG tags with category-specific image URL

3. Social validation:
   - Facebook: Should show category collection preview
   - LinkedIn: Should show category title
   - Twitter: Should display category image

**Expected Result:** All tools display category-branded OG image

### Scenario 3: Homepage Share

**Setup:**
- URL: `https://ropenix.co.ke/`

**Test Steps:**

1. Direct image test:
   ```bash
   curl -I https://ropenix.co.ke/og-images/home.png
   ```
   Expected: 200 OK, branded homepage image

2. Meta tags test:
   ```bash
   curl https://ropenix.co.ke/ | grep "og:image"
   ```
   Expected: OG image URL pointing to homepage image

3. Social validation:
   - Facebook: Shows branded homepage preview
   - LinkedIn: Shows store branding
   - Twitter: Displays homepage OG image

**Expected Result:** Homepage branding consistent across all platforms

### Scenario 4: Image Caching

**Setup:**
- After previous tests, check cache behavior

**Test Steps:**

1. First request (cache miss):
   ```bash
   time curl -o /dev/null -s https://ropenix.co.ke/og-images/products/prod-456.png
   ```
   Expected: ~200-500ms

2. Second request (cache hit):
   ```bash
   time curl -o /dev/null -s https://ropenix.co.ke/og-images/products/prod-456.png
   ```
   Expected: ~20-100ms (significantly faster)

3. Verify cache directory:
   ```bash
   ls -lah public/og-cache/
   ```
   Expected: `og-product-prod-456.png` file created

**Expected Result:** Second request is significantly faster, file exists in cache

### Scenario 5: Error Handling

**Test Steps:**

1. Non-existent product:
   ```bash
   curl https://ropenix.co.ke/og-images/products/invalid-product.png
   ```
   Expected: 200 OK with generic product placeholder image

2. Missing parameters:
   ```bash
   curl https://ropenix.co.ke/og-images/categories/unknown-category.png
   ```
   Expected: 200 OK with category template using slug as name

3. Invalid image URL:
   ```bash
   curl 'https://ropenix.co.ke/og-images/products/test.png?image=http://localhost:8888/invalid.jpg'
   ```
   Expected: 200 OK with product placeholder (SSRF blocked)

**Expected Result:** All errors handled gracefully with fallback images

---

## Automated Testing Script

Create a file `test-og-images.sh`:

```bash
#!/bin/bash

echo "=== Ropenix OG Image System - Test Suite ==="
echo

# Color codes
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

TEST_DOMAIN="${1:-http://localhost:3000}"
PASS=0
FAIL=0

test_url() {
  local name="$1"
  local url="$2"
  local expected_code="$3"
  
  echo -n "Testing: $name ... "
  
  local response=$(curl -s -o /dev/null -w "%{http_code}" "$url")
  
  if [ "$response" == "$expected_code" ]; then
    echo -e "${GREEN}PASS${NC} (HTTP $response)"
    ((PASS++))
  else
    echo -e "${RED}FAIL${NC} (HTTP $response, expected $expected_code)"
    ((FAIL++))
  fi
}

test_header() {
  local name="$1"
  local url="$2"
  local header="$3"
  local expected="$4"
  
  echo -n "Testing: $name ... "
  
  local value=$(curl -s -I "$url" | grep -i "^$header:" | cut -d' ' -f2- | tr -d '\r')
  
  if [[ "$value" == *"$expected"* ]]; then
    echo -e "${GREEN}PASS${NC}"
    ((PASS++))
  else
    echo -e "${RED}FAIL${NC} (got: $value)"
    ((FAIL++))
  fi
}

# Test OG image endpoints
echo "--- OG Image Endpoint Tests ---"
test_url "Homepage OG image" "$TEST_DOMAIN/og-images/home.png" "200"
test_url "Product OG image" "$TEST_DOMAIN/og-images/products/sample.png" "200"
test_url "Category OG image" "$TEST_DOMAIN/og-images/categories/shoes.png" "200"
test_url "Search OG image" "$TEST_DOMAIN/og-images/search.png?q=shoes" "200"
echo

# Test HTTP headers
echo "--- HTTP Header Tests ---"
test_header "Homepage image cache" "$TEST_DOMAIN/og-images/home.png" "Cache-Control" "max-age=86400"
test_header "Product image content-type" "$TEST_DOMAIN/og-images/products/sample.png" "Content-Type" "image/png"
echo

# Test meta tags
echo "--- Meta Tag Tests ---"
echo -n "Testing: Product page has OG image meta ... "
if curl -s "$TEST_DOMAIN/store?product=1" | grep -q "og:image"; then
  echo -e "${GREEN}PASS${NC}"
  ((PASS++))
else
  echo -e "${RED}FAIL${NC}"
  ((FAIL++))
fi

echo -n "Testing: Homepage has OG image meta ... "
if curl -s "$TEST_DOMAIN/" | grep -q "og:image"; then
  echo -e "${GREEN}PASS${NC}"
  ((PASS++))
else
  echo -e "${RED}FAIL${NC}"
  ((FAIL++))
fi
echo

# Summary
echo "=== Test Summary ==="
echo -e "Passed: ${GREEN}$PASS${NC}"
echo -e "Failed: ${RED}$FAIL${NC}"
echo "Total: $((PASS + FAIL))"
echo

if [ $FAIL -eq 0 ]; then
  echo -e "${GREEN}All tests passed!${NC}"
  exit 0
else
  echo -e "${RED}Some tests failed!${NC}"
  exit 1
fi
```

**Run the script:**

```bash
chmod +x test-og-images.sh

# Local testing
./test-og-images.sh http://localhost:3000

# Production testing
./test-og-images.sh https://ropenix.co.ke
```

---

## Performance Testing

### Load Test OG Image Generation

```bash
# Install Apache Bench if not available
# macOS: brew install httpd
# Ubuntu: sudo apt-get install apache2-utils

# Test homepage image (should be cached)
ab -n 100 -c 10 http://localhost:3000/og-images/home.png

# Test product images (mix of cached/uncached)
ab -n 100 -c 10 http://localhost:3000/og-images/products/test.png
```

**Expected Results:**
- Cached images: > 1000 req/sec
- Uncached images: 100-500 req/sec
- Average response time (cached): < 50ms
- Average response time (uncached): 200-500ms

### Cache Hit Rate Monitoring

After production deployment, monitor:

```bash
# Check cache directory size
du -sh public/og-cache/

# Count cached images
ls public/og-cache/ | wc -l

# Monitor cache growth
watch -n 60 'du -sh public/og-cache/ && echo "Files:" && ls public/og-cache/ | wc -l'
```

---

## Debugging

### Enable Detailed Logging

Add to `server/routes/og-images.ts`:

```typescript
// Add logging before response
router.get('/products/:productId.png', async (req: Request, res: Response) => {
  const startTime = Date.now();
  console.log(`[OG Image] Product request: ${req.params.productId}`);
  
  try {
    // ... existing code ...
    const duration = Date.now() - startTime;
    console.log(`[OG Image] Generated in ${duration}ms`);
  } catch (err) {
    console.error(`[OG Image] Error: ${err}`);
  }
});
```

### Check Server Logs

```bash
# View real-time logs (development)
npm run dev 2>&1 | grep "\[OG Image\]"

# View production logs (if using PM2)
pm2 logs app 2>&1 | grep "\[OG Image\]"

# View system logs (if using systemd)
journalctl -u ropenix -f | grep "OG Image"
```

### Inspect Generated Images

```bash
# View image info
file public/og-cache/og-product-*.png

# Get image dimensions
identify public/og-cache/og-product-*.png

# View full metadata
identify -verbose public/og-cache/og-product-*.png | head -20
```

### Clear Cache for Testing

```bash
# Remove all cached images
rm -rf public/og-cache/*

# Remove specific product image
rm public/og-cache/og-product-prod-123.png

# Verify cache dir still exists
ls -la public/og-cache/
```

---

## Checklist for Launch

### Pre-Launch

- [ ] All OG image routes tested and working
- [ ] Meta tags properly injected on HTML pages
- [ ] Cache directory exists with write permissions
- [ ] HTTPS certificate valid (required by crawlers)
- [ ] robots.txt allows `/og-images/` crawling
- [ ] Product data accessible from database
- [ ] Remote image downloads working (if products have images)
- [ ] Error handling tested (missing products, invalid URLs, etc.)
- [ ] Performance acceptable (cached images < 100ms)
- [ ] Logging configured and working

### Launch Day

- [ ] Deploy to production
- [ ] Verify build includes OG image system
- [ ] Test homepage OG image
- [ ] Test product page OG image
- [ ] Test category page OG image
- [ ] Run Facebook Sharing Debugger test
- [ ] Run LinkedIn Post Inspector test
- [ ] Run Twitter Card Validator test
- [ ] Check server logs for errors
- [ ] Monitor cache directory growth
- [ ] Test product page sharing manually on Facebook
- [ ] Test product page sharing manually on LinkedIn
- [ ] Test product page sharing manually on Twitter

### Post-Launch

- [ ] Monitor OG image request errors (daily for first week)
- [ ] Check cache hit rates (should be 70%+ after day 1)
- [ ] Verify images display correctly on social platforms
- [ ] Update social media profiles with test links
- [ ] Document any issues encountered
- [ ] Plan for future enhancements

---

## Common Test Cases by Platform

### Facebook Testing

**Test URL:** `https://ropenix.co.ke/store?product=prod-123`

Expected in Facebook preview:
- ✅ Product name as title
- ✅ Product description (160 chars max)
- ✅ OG image showing product
- ✅ Link clickable to product page
- ✅ Domain shows as ropenix.co.ke

**Share to Test:**
1. Facebook Debugger (verify meta tags)
2. Personal Facebook feed (verify appearance)
3. Facebook Messenger (verify thumbnail)

### WhatsApp Testing

WhatsApp uses Open Graph metadata same as Facebook.

**Test Steps:**
1. Share link in WhatsApp chat
2. Verify preview shows:
   - ✅ Thumbnail from OG image
   - ✅ Title and description
   - ✅ Domain URL

### LinkedIn Testing

**Test URL:** `https://ropenix.co.ke/store?product=prod-123`

Expected in LinkedIn preview:
- ✅ Product name as headline
- ✅ Short description
- ✅ Product OG image as thumbnail
- ✅ Domain attribution

### Twitter/X Testing

**Test URL:** `https://ropenix.co.ke/store?product=prod-123`

Expected card type: `summary_large_image`

Expected card content:
- ✅ Product name as title
- ✅ Description text
- ✅ Large OG image preview
- ✅ Domain link

### Telegram Testing

Telegram uses OG metadata for preview generation.

**Test Steps:**
1. Send link via Telegram
2. Verify preview shows:
   - ✅ Thumbnail from OG image
   - ✅ Page title
   - ✅ Description excerpt

### Discord Testing

Discord shows OG metadata in embed previews.

**Test Steps:**
1. Send link in Discord channel
2. Verify embed shows:
   - ✅ OG image as embed thumbnail
   - ✅ Title
   - ✅ Description
   - ✅ Domain

---

## Troubleshooting Matrix

| Issue | Symptoms | Solution |
|-------|----------|----------|
| Image not generating | 500 error on /og-images | Check Sharp installed, verify Canvas available |
| Cache not creating | "Failed to create cache dir" | Verify public/ writable, mkdir public/og-cache |
| Wrong product data | Incorrect name/price shown | Check DB, verify product status, clear cache |
| Old image on social | Still shows cached version | Use platform debugger to "Scrape Again" |
| SSRF error | localhost images blocked | Try actual HTTPS URL, check firewall |
| Slow generation | > 1 second response | Check CPU load, optimize Sharp settings |
| Missing meta tags | curl shows no og:image | Verify seo.ts routing, check server logs |
| Image too large | File > 150KB | Verify Sharp optimization, check PNG compression |

---

## Success Criteria

✅ Implementation is successful when:

1. **Generation:** All OG image types generate without errors
2. **Caching:** Subsequent requests serve from cache (< 100ms)
3. **Meta Tags:** HTML pages include correct og:image meta tags
4. **Social Crawlers:** Facebook, LinkedIn, Twitter can retrieve images
5. **Quality:** Images display properly on all social platforms
6. **Performance:** No negative impact on page load times
7. **Monitoring:** Server logs show successful generations and cache hits
8. **Security:** No SSRF vulnerabilities or unprotected access
9. **Fallbacks:** Missing products/categories handled gracefully
10. **Documentation:** This guide accurately describes the system

---

## Questions & Support

### Common Questions

**Q: Why are some images taking longer to generate?**
A: First request for each unique image generates and caches (~300-500ms). Subsequent requests are cached (~50ms).

**Q: Can I use external OG image generation services instead?**
A: This system uses Sharp (locally) for better performance and control. External services add latency and dependency risks.

**Q: How often should I clear the cache?**
A: Automatic 24-hour TTL handles expiry. Manual clearing needed if images should update immediately.

**Q: Why is the SSRF protection blocking my image URLs?**
A: Security measure prevents internal network access. Use public HTTPS URLs for product images.

**Q: Can I customize the image templates?**
A: Edit `ogImageGenerator.ts` to modify colors, fonts, layouts. Advanced customization planned for v2.

### Getting Help

1. Check logs: `npm run dev 2>&1 | grep "OG Image"`
2. Test directly: `curl -I https://ropenix.co.ke/og-images/home.png`
3. Verify setup: Confirm public/og-cache/ exists and is writable
4. Social debuggers: Use Facebook/LinkedIn/Twitter tools to debug meta tags
5. Review implementation documentation: `OG_IMAGES_IMPLEMENTATION.md`
