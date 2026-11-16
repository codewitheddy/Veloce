import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom Metrics
const failureRate = new Rate('failed_requests');
const apiDuration = new Trend('api_p95_duration');

/**
 * Gentle Ramped Load Testing Scenario for cPanel Shared Hosting
 * Target: Assess behavior under 10 -> 50 -> 150 -> 300 Concurrent VUs
 * NOTE: Always run against a dedicated staging environment, never directly on production!
 */
export const options = {
  stages: [
    { duration: '1m', target: 10 },   // Warmup: Establish connection pools
    { duration: '2m', target: 50 },   // Normal daytime load (~2,000 visits/day equivalent)
    { duration: '3m', target: 150 },  // High traffic peak (~5,000 visits/day equivalent)
    { duration: '2m', target: 300 },  // Stress Target: 300 concurrent users (cPanel EP ceiling test)
    { duration: '1m', target: 0 },    // Cool-down: Verify recovery & connection pool release
  ],
  thresholds: {
    'http_req_failed': ['rate<0.02'],       // Failed requests must be under 2% (avoids HTTP 508 / 503)
    'http_req_duration': ['p(95)<1500'],    // 95% of total requests under 1500ms
    'api_p95_duration': ['p(95)<500'],      // 95% of API requests under 500ms target
    'failed_requests': ['rate<0.02'],
  },
};

const BASE_URL = __ENV.TARGET_URL || 'https://staging.ropenix.co.ke';

const HEADERS = {
  'User-Agent': 'k6-load-test-runner/1.0 (Ropenix Performance Audit)',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.5',
};

const JSON_HEADERS = {
  'User-Agent': 'k6-load-test-runner/1.0 (Ropenix Performance Audit)',
  'Accept': 'application/json',
  'Content-Type': 'application/json',
};

export default function () {
  // Scenario 1: Shopper lands on Homepage
  group('1. Homepage & Static Bundle Load', () => {
    const resHome = http.get(`${BASE_URL}/`, { headers: HEADERS });
    const success = check(resHome, {
      'Home status is 200': (r) => r.status === 200,
      'Home contains HTML': (r) => r.body && r.body.includes('<!doctype html>'),
    });
    failureRate.add(!success);
    sleep(1);
  });

  // Scenario 2: Browse Store Catalog with Pagination
  group('2. Catalog Browsing & Category Filtering', () => {
    const start = Date.now();
    const resCatalog = http.get(`${BASE_URL}/api/products?page=1&limit=24`, { headers: JSON_HEADERS });
    apiDuration.add(Date.now() - start);

    const success = check(resCatalog, {
      'Catalog status is 200': (r) => r.status === 200,
      'Catalog returns valid data': (r) => {
        try {
          const body = JSON.parse(r.body);
          return Array.isArray(body) || (body.results && Array.isArray(body.results));
        } catch {
          return false;
        }
      },
    });
    failureRate.add(!success);
    sleep(1.5);
  });

  // Scenario 3: Real-Time Catalog Search (Debounced API lookup)
  group('3. Product Keyword Search', () => {
    const keywords = ['shirt', 'bespoke', 'suit', 'watch', 'black', 'shoes'];
    const keyword = keywords[Math.floor(Math.random() * keywords.length)];

    const start = Date.now();
    const resSearch = http.get(`${BASE_URL}/api/products?search=${keyword}&limit=12`, { headers: JSON_HEADERS });
    apiDuration.add(Date.now() - start);

    const success = check(resSearch, {
      'Search status is 200': (r) => r.status === 200,
    });
    failureRate.add(!success);
    sleep(1.5);
  });

  // Scenario 4: View Product Detail Page & Fetch Detail JSON
  group('4. Product Detail Page & Review Summary', () => {
    const start = Date.now();
    const resDetail = http.get(`${BASE_URL}/api/products?limit=1`, { headers: JSON_HEADERS });
    apiDuration.add(Date.now() - start);

    let productId = '1';
    try {
      const parsed = JSON.parse(resDetail.body);
      const items = Array.isArray(parsed) ? parsed : (parsed.results || []);
      if (items.length > 0 && items[0].id) {
        productId = String(items[0].id);
      }
    } catch {}

    const resSingle = http.get(`${BASE_URL}/api/products/${productId}`, { headers: JSON_HEADERS });
    const success = check(resSingle, {
      'Product Detail status is 200 or 404': (r) => r.status === 200 || r.status === 404,
    });
    failureRate.add(!success);
    sleep(2);
  });

  // Scenario 5: Cart Sync & Validation
  group('5. Add to Cart & Price Verification', () => {
    const payload = JSON.stringify({
      items: [
        {
          productId: '1',
          name: 'Classic Tailored Piece',
          price: 4500,
          quantity: 1,
        },
      ],
    });

    const start = Date.now();
    const resCart = http.post(`${BASE_URL}/api/cart/validate`, payload, { headers: JSON_HEADERS });
    apiDuration.add(Date.now() - start);

    const success = check(resCart, {
      'Cart validate status is 200 or 400': (r) => r.status === 200 || r.status === 400,
    });
    failureRate.add(!success);
    sleep(2);
  });
}

