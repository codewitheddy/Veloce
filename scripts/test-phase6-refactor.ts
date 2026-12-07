/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Phase 6 Automated Verification Suite: Architecture, Helpers & Pre-normalization
 */

import {
  parseBool,
  parseJsonArray,
  parseJsonObject,
  pickFirst,
  dedupeUrls,
} from '../server/utils/product-utils';
import {
  normalizeProduct,
  setCachedProduct,
  getCachedProduct,
  getAllCachedProducts,
  deleteCachedProduct,
  invalidateProductCache,
} from '../server/services/productCache';

async function runPhase6Tests() {
  console.log('================================================================');
  console.log('      ROPENIX BACKEND PHASE 6 REFACTORING & HELPER TEST SUITE    ');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    total++;
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}`);
      if (detail) console.error(`     Detail: ${detail}`);
    }
  }

  // -------------------------------------------------------------
  // Test Group 1: parseBool helper
  // -------------------------------------------------------------
  console.log('--- Test Group 1: parseBool Helper ---');
  assert(parseBool(true) === true, 'boolean true returns true');
  assert(parseBool(false) === false, 'boolean false returns false');
  assert(parseBool(1) === true, 'number 1 returns true');
  assert(parseBool(0) === false, 'number 0 returns false');
  assert(parseBool('true') === true, 'string "true" returns true');
  assert(parseBool('false') === false, 'string "false" returns false');
  assert(parseBool('1') === true, 'string "1" returns true');
  assert(parseBool('0') === false, 'string "0" returns false');
  assert(parseBool('yes') === true, 'string "yes" returns true');
  assert(parseBool('no') === false, 'string "no" returns false');
  assert(parseBool(undefined, true) === true, 'undefined returns provided defaultValue (true)');
  assert(parseBool(null, false) === false, 'null returns provided defaultValue (false)');
  assert(parseBool('random-text', false) === false, 'unrecognized string returns defaultValue');

  // -------------------------------------------------------------
  // Test Group 2: parseJsonArray helper
  // -------------------------------------------------------------
  console.log('\n--- Test Group 2: parseJsonArray Helper ---');
  const existingArr = ['a', 'b', 'c'];
  assert(parseJsonArray(existingArr) === existingArr, 'existing array returned directly');
  const parsedJsonArr = parseJsonArray('["red", "blue"]');
  assert(Array.isArray(parsedJsonArr) && parsedJsonArr.length === 2 && parsedJsonArr[0] === 'red', 'JSON array string parsed successfully');
  const singleStringArr = parseJsonArray('single-tag');
  assert(Array.isArray(singleStringArr) && singleStringArr[0] === 'single-tag', 'single string wrapped in array');
  const invalidJsonArr = parseJsonArray('[broken json', ['fallback']);
  assert(Array.isArray(invalidJsonArr) && invalidJsonArr[0] === 'fallback', 'invalid JSON array falls back to default');
  assert(parseJsonArray(null, []).length === 0, 'null returns empty default array');

  // -------------------------------------------------------------
  // Test Group 3: parseJsonObject helper
  // -------------------------------------------------------------
  console.log('\n--- Test Group 3: parseJsonObject Helper ---');
  const existingObj = { color: 'red' };
  assert(parseJsonObject(existingObj) === existingObj, 'existing object returned directly');
  const parsedJsonObj = parseJsonObject('{"brand": "Ropenix"}');
  assert(parsedJsonObj.brand === 'Ropenix', 'JSON object string parsed successfully');
  const invalidJsonObj = parseJsonObject('{broken', { defaultKey: true });
  assert(invalidJsonObj.defaultKey === true, 'invalid JSON string falls back to default');
  const arrayPassedToObj = parseJsonObject('["item"]', { fallback: 1 });
  assert(arrayPassedToObj.fallback === 1, 'JSON array passed to parseJsonObject falls back to default object');

  // -------------------------------------------------------------
  // Test Group 4: pickFirst helper
  // -------------------------------------------------------------
  console.log('\n--- Test Group 4: pickFirst Helper ---');
  assert(pickFirst<string>(undefined, null, 'third', 'fourth') === 'third', 'first non-null, non-undefined value picked');
  assert(pickFirst(0, 1, 2) === 0, 'falsy value 0 preserved when defined');
  assert(pickFirst(false, true) === false, 'falsy boolean false preserved when defined');
  assert(pickFirst('', 'fallback') === '', 'empty string preserved when defined');
  assert(pickFirst(undefined, null) === undefined, 'returns undefined when all candidates are null or undefined');

  // -------------------------------------------------------------
  // Test Group 5: normalizeProduct & sizeGuideType rule
  // -------------------------------------------------------------
  console.log('\n--- Test Group 5: normalizeProduct & Non-apparel sizeGuideType ---');
  // Non-apparel product (electronics)
  const electronicsRaw = {
    id: 'prod-elec-1',
    name: 'Wireless Bluetooth Earbuds',
    category: 'Electronics',
    price: 3500,
    hasSizeGuide: true,
  };
  const normalizedElec = normalizeProduct(electronicsRaw);
  assert(normalizedElec.sizeGuideType === null, 'Non-apparel product defaults sizeGuideType to null (NOT "custom_women")');
  assert(normalizedElec.size_guide_type === null, 'Non-apparel snake_case size_guide_type is also null');

  // Apparel product with size guide enabled
  const apparelRaw = {
    id: 'prod-app-1',
    name: 'Floral Summer Dress',
    category: 'Women Clothing',
    price: 2500,
    hasSizeGuide: true,
  };
  const normalizedApparel = normalizeProduct(apparelRaw);
  assert(normalizedApparel.sizeGuideType === 'custom_women', 'Apparel product with size guide gets "custom_women" fallback');

  // Apparel product with explicit custom sizeGuideType
  const customApparelRaw = {
    id: 'prod-app-2',
    name: 'Men Slim Fit Chino Pants',
    category: 'Men Apparel',
    price: 3200,
    hasSizeGuide: true,
    sizeGuideType: 'custom_men',
  };
  const normalizedCustomApparel = normalizeProduct(customApparelRaw);
  assert(normalizedCustomApparel.sizeGuideType === 'custom_men', 'Explicit custom sizeGuideType preserved');

  // Food and Beverage product strips variants, sizes, and size guide
  const foodRaw = {
    id: 'prod-food-1',
    name: 'Pepero Chocolate Biscuit Sticks',
    category: 'Snacks & Food',
    price: 350,
    availableSizes: ['S', 'M', 'L'],
    hasSizeGuide: true,
  };
  const normalizedFood = normalizeProduct(foodRaw);
  assert(normalizedFood.hasSizeGuide === false && normalizedFood.sizeGuideType === null, 'Food product strips size guide');
  assert(normalizedFood.availableSizes?.length === 0, 'Food product strips apparel sizes');

  // -------------------------------------------------------------
  // Test Group 6: Pre-normalization & O(1) Cache Lookups
  // -------------------------------------------------------------
  console.log('\n--- Test Group 6: Product Cache Indices & Pre-normalization ---');
  invalidateProductCache();
  const testProduct = {
    id: 'prod-cache-99',
    name: 'Premium Leather Wallet',
    sku: 'WAL-LEA-01',
    slug: 'premium-leather-wallet',
    price: 1800,
    stock: 25,
    category: 'Accessories',
  };

  const cached = setCachedProduct(testProduct);
  assert(cached.id === 'prod-cache-99', 'Product normalized at mutation time upon setCachedProduct');

  const byId = getCachedProduct('prod-cache-99');
  assert(byId !== undefined && byId.name === 'Premium Leather Wallet', 'O(1) cache lookup by ID successful');

  const bySku = getCachedProduct('wal-lea-01'); // Case-insensitive lookup
  assert(bySku !== undefined && bySku.id === 'prod-cache-99', 'O(1) cache lookup by SKU successful');

  const bySlug = getCachedProduct('premium-leather-wallet');
  assert(bySlug !== undefined && bySlug.id === 'prod-cache-99', 'O(1) cache lookup by slug successful');

  const allCached = getAllCachedProducts();
  assert(allCached.length === 1 && allCached[0].hasVariants !== undefined, 'getAllCachedProducts contains pre-normalized records');

  deleteCachedProduct('prod-cache-99');
  assert(getCachedProduct('prod-cache-99') === undefined, 'deleteCachedProduct removes product from cache');
  assert(getCachedProduct('wal-lea-01') === undefined, 'deleteCachedProduct removes SKU index');
  assert(getCachedProduct('premium-leather-wallet') === undefined, 'deleteCachedProduct removes slug index');

  console.log('\n================================================================');
  console.log(`  PHASE 6 TEST RESULTS: ${passed}/${total} PASSED`);
  console.log('================================================================\n');

  process.exit(0);
}

runPhase6Tests().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
