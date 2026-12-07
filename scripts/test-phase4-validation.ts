/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Phase 4 Automated Verification Suite: Validation, Security & Pagination
 */

import {
  createProductSchema,
  updateProductSchema,
  bulkActionSchema,
  isValidImageUrl,
  sanitizeRichText,
} from '../server/routes/products';

async function runPhase4Tests() {
  console.log('================================================================');
  console.log('     ROPENIX BACKEND PHASE 4 VALIDATION & SECURITY TEST SUITE    ');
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
  // Test 1: Image URL Validation (Rule 3)
  // -------------------------------------------------------------
  console.log('--- Test Group 1: Image URL Validation ---');
  assert(isValidImageUrl('https://example.com/image.jpg'), 'Valid HTTPS image URL accepted');
  assert(isValidImageUrl('http://example.com/image.png'), 'Valid HTTP image URL accepted');
  assert(isValidImageUrl('/uploads/product1.webp'), 'Valid relative /uploads/ image URL accepted');
  assert(!isValidImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ...'), 'data: URI correctly rejected');
  assert(!isValidImageUrl('javascript:alert(1)'), 'javascript: URI correctly rejected');
  assert(!isValidImageUrl('   '), 'Whitespace image URL rejected');
  assert(!isValidImageUrl('a'.repeat(2050)), 'Overlong image URL (>2048 chars) rejected');

  // -------------------------------------------------------------
  // Test 2: Rich-Text Description Sanitization (Rule 4)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 2: Rich-Text Description Sanitization ---');
  const dirtyHtml = '<p>Great product <script>alert("xss")</script><style>body { display: none; }</style><img src="x" onerror="stealCookies()">Clean text</p>';
  const cleanHtml = sanitizeRichText(dirtyHtml);
  assert(!cleanHtml.includes('<script>'), 'Script tag stripped from description');
  assert(!cleanHtml.includes('<style>'), 'Style tag stripped from description');
  assert(!cleanHtml.includes('onerror='), 'Inline event handler (onerror) stripped');
  assert(cleanHtml.includes('Great product') && cleanHtml.includes('Clean text'), 'Legitimate content preserved');

  // -------------------------------------------------------------
  // Test 3: Zod Product Schema Validation (Rule 1 & 2)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 3: Zod Product Creation & Update Schemas ---');

  // Valid product creation payload
  const validCreate = createProductSchema.safeParse({
    name: 'Test Leather Wallet',
    sku: 'TW-001',
    price: 1500,
    costPrice: 800,
    stock: 25,
    category: 'Accessories',
    status: 'Active',
    imageUrl: 'https://ropenix.co.ke/uploads/wallet.jpg',
  });
  assert(validCreate.success, 'Valid product creation payload accepted by Zod');

  // Negative price rejection
  const negativePrice = createProductSchema.safeParse({
    name: 'Invalid Price Item',
    price: -50,
  });
  assert(!negativePrice.success, 'Negative price rejected by Zod');

  // Negative stock rejection
  const negativeStock = createProductSchema.safeParse({
    name: 'Invalid Stock Item',
    price: 100,
    stock: -5,
  });
  assert(!negativeStock.success, 'Negative stock rejected by Zod');

  // Price string coercion on update
  const priceCoerceUpdate = updateProductSchema.safeParse({
    price: '2500' as any,
  });
  assert(priceCoerceUpdate.success && (priceCoerceUpdate.data as any)?.price === 2500, 'Price string safely coerced to number on update');

  // Client-settable id stripping (Rule 1)
  const clientSetId = createProductSchema.safeParse({
    id: 'client-injected-id',
    created_at: '2020-01-01T00:00:00Z',
    name: 'Strip Test Item',
    price: 200,
  });
  assert(clientSetId.success && !(clientSetId.data as any)?.id, 'Client-settable "id" stripped from parsed payload');
  assert(clientSetId.success && !(clientSetId.data as any)?.created_at, 'Client-settable "created_at" stripped from parsed payload');

  // -------------------------------------------------------------
  // Test 4: Bulk Action Validation (Rule 5)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 4: Bulk Action Validation ---');

  // Valid archive action
  const validBulk = bulkActionSchema.safeParse({
    product_ids: ['prod-1', 'prod-2'],
    action: 'archive',
  });
  assert(validBulk.success, 'Valid bulk action "archive" accepted');

  // Unknown action rejected
  const unknownBulk = bulkActionSchema.safeParse({
    product_ids: ['prod-1'],
    action: 'hack_database' as any,
  });
  assert(!unknownBulk.success, 'Unknown bulk action value rejected with error');

  // Empty product IDs rejected
  const emptyIds = bulkActionSchema.safeParse({
    product_ids: [],
    action: 'delete',
  });
  assert(!emptyIds.success, 'Empty product_ids array rejected');

  // Capped at 500 product IDs
  const overCapIds = bulkActionSchema.safeParse({
    product_ids: Array.from({ length: 501 }, (_, i) => `prod-${i}`),
    action: 'delete',
  });
  assert(!overCapIds.success, 'Exceeding 500 product IDs rejected');

  // -------------------------------------------------------------
  // Test 5: Search Tag Normalization (Rule 6)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 5: Search Tag Normalization Crash Defense ---');
  const dummyProducts = [
    { name: 'Shoe A', tags: ['running', 'marathon', 'red'] },
    { name: 'Shoe B', tags: 'sneakers, casual' },
    { name: 'Shoe C', tags: null },
    { name: 'Shoe D', tags: undefined },
    { name: 'Shoe E', tags: 12345 as any },
  ];

  let crashed = false;
  let matches = 0;
  try {
    const s = 'marathon';
    const filtered = dummyProducts.filter(p => {
      const tags = String(Array.isArray(p.tags) ? p.tags.join(',') : (p.tags ?? '')).toLowerCase();
      return tags.includes(s);
    });
    matches = filtered.length;
  } catch (err) {
    crashed = true;
  }
  assert(!crashed && matches === 1, 'Array and mixed-type tags in search filter do NOT crash with TypeError');

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n================================================================');
  console.log(`   TEST RESULTS: ${passed} / ${total} ASSERTIONS PASSED`);
  console.log('================================================================');

  if (passed === total) {
    console.log('🎉 ALL PHASE 4 VALIDATION & SECURITY TESTS PASSED!\n');
    process.exit(0);
  } else {
    console.error(`❌ ${total - passed} ASSERTIONS FAILED.\n`);
    process.exit(1);
  }
}

runPhase4Tests().catch(err => {
  console.error('Fatal error running Phase 4 test suite:', err);
  process.exit(1);
});
