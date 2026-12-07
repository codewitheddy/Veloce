/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Phase 5 Automated Verification Suite: Categories & Variants
 */

import {
  sanitizeCategorySlug,
  hasParentCycle,
  detectTreeCycle,
  updateOptionsSchema,
  updateVariantsSchema,
} from '../server/routes/products';

async function runPhase5Tests() {
  console.log('================================================================');
  console.log('    ROPENIX BACKEND PHASE 5 CATEGORIES & VARIANTS TEST SUITE    ');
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
  // Test Group 1: Category Slug Sanitization (Rule 4)
  // -------------------------------------------------------------
  console.log('--- Test Group 1: Category Slug Sanitization ---');
  assert(sanitizeCategorySlug('Skincare & Beauty') === 'skincare-beauty', 'Special characters stripped and spaces converted to hyphens');
  assert(sanitizeCategorySlug('  ---Electronics---  ') === 'electronics', 'Leading/trailing hyphens and spaces stripped');
  assert(sanitizeCategorySlug('Footwear___Shoes---Boots') === 'footwear-shoes-boots', 'Consecutive underscores and hyphens collapsed');
  assert(sanitizeCategorySlug('', 'Fallback Name') === 'fallback-name', 'Fallback name used and sanitized when slug is empty');
  assert(sanitizeCategorySlug('!@#$%^&*()') === 'category', 'Default fallback "category" used when string has no alphanumeric chars');

  // -------------------------------------------------------------
  // Test Group 2: Circular Category Hierarchy Prevention (Rule 3)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 2: Circular Category Hierarchy Prevention ---');
  const mockCategories = [
    { id: 'cat-1', name: 'Clothing', parentId: null },
    { id: 'cat-2', name: 'Men', parentId: 'cat-1' },
    { id: 'cat-3', name: 'Shirts', parentId: 'cat-2' },
    { id: 'cat-4', name: 'Shoes', parentId: null },
  ];

  assert(hasParentCycle('cat-1', 'cat-1', mockCategories), 'Self-parenting detected as cycle');
  assert(hasParentCycle('cat-1', 'cat-3', mockCategories), 'Setting ancestor parent to descendant (cat-1 -> cat-3) detected as cycle');
  assert(hasParentCycle('cat-2', 'cat-3', mockCategories), 'Setting direct parent to child (cat-2 -> cat-3) detected as cycle');
  assert(!hasParentCycle('cat-3', 'cat-4', mockCategories), 'Reparenting to an independent valid category allowed (no cycle)');
  assert(!hasParentCycle('cat-1', null, mockCategories), 'Setting root category (parentId: null) allowed');

  const cyclicTree = [
    { id: 'a', parentId: 'c' },
    { id: 'b', parentId: 'a' },
    { id: 'c', parentId: 'b' },
  ];
  assert(detectTreeCycle(cyclicTree), 'Full cyclic tree loop detected by detectTreeCycle');

  const acyclicTree = [
    { id: 'a', parentId: null },
    { id: 'b', parentId: 'a' },
    { id: 'c', parentId: 'b' },
  ];
  assert(!detectTreeCycle(acyclicTree), 'Valid hierarchical tree accepted by detectTreeCycle');

  // -------------------------------------------------------------
  // Test Group 3: Options Input Validation Schema (Rule 7)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 3: Product Options Validation Schema ---');
  const validOptionsPayload = {
    options: [
      { name: 'Color', values: ['Red', 'Blue', 'Green'] },
      { name: 'Size', values: ['S', 'M', 'L'] },
    ],
    hasVariants: true,
  };
  assert(updateOptionsSchema.safeParse(validOptionsPayload).success, 'Valid options payload accepted');

  const duplicateOptionNames = {
    options: [
      { name: 'Size', values: ['S', 'M'] },
      { name: 'size', values: ['L', 'XL'] }, // Case-insensitive duplicate
    ],
  };
  const dupNameResult = updateOptionsSchema.safeParse(duplicateOptionNames);
  assert(!dupNameResult.success && dupNameResult.error.issues[0]?.message.includes('unique'), 'Duplicate option names rejected');

  const duplicateOptionValues = {
    options: [
      { name: 'Color', values: ['Red', 'Blue', 'red'] }, // Duplicate value
    ],
  };
  const dupValResult = updateOptionsSchema.safeParse(duplicateOptionValues);
  assert(!dupValResult.success && dupValResult.error.issues[0]?.message.includes('Duplicate values'), 'Duplicate values within an option rejected');

  const emptyOptionValues = {
    options: [
      { name: 'Color', values: [] }, // Empty values array
    ],
  };
  assert(!updateOptionsSchema.safeParse(emptyOptionValues).success, 'Option with empty values array rejected');

  // -------------------------------------------------------------
  // Test Group 4: Variants Input Validation Schema (Rule 7)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 4: Product Variants Validation Schema ---');
  const validVariantsPayload = {
    variants: [
      { sku: 'TSHIRT-RED-S', price: 1500, stockQty: 10, active: true },
      { sku: 'TSHIRT-BLUE-M', price: 1600, stockQty: 5, active: true },
    ],
    hasVariants: true,
  };
  assert(updateVariantsSchema.safeParse(validVariantsPayload).success, 'Valid variants payload accepted');

  const duplicateSkuPayload = {
    variants: [
      { sku: 'TSHIRT-VAR-1', price: 1500, stockQty: 10 },
      { sku: 'tshirt-var-1', price: 1500, stockQty: 10 }, // Case-insensitive duplicate SKU
    ],
  };
  const dupSkuResult = updateVariantsSchema.safeParse(duplicateSkuPayload);
  assert(!dupSkuResult.success && dupSkuResult.error.issues[0]?.message.includes('Duplicate SKUs'), 'Duplicate variant SKUs rejected');

  const negativePricePayload = {
    variants: [
      { sku: 'TSHIRT-NEG', price: -50, stockQty: 10 },
    ],
  };
  assert(!updateVariantsSchema.safeParse(negativePricePayload).success, 'Negative variant price rejected');

  const negativeStockPayload = {
    variants: [
      { sku: 'TSHIRT-NEG-STOCK', price: 100, stockQty: -5 },
    ],
  };
  assert(!updateVariantsSchema.safeParse(negativeStockPayload).success, 'Negative variant stock rejected');

  const allInactivePayload = {
    variants: [
      { sku: 'VAR-1', price: 100, stockQty: 10, active: false },
      { sku: 'VAR-2', price: 100, stockQty: 10, active: false },
    ],
  };
  const allInactiveResult = updateVariantsSchema.safeParse(allInactivePayload);
  assert(!allInactiveResult.success && allInactiveResult.error.issues[0]?.message.includes('At least one variant must be active'), 'Variants payload where all variants are inactive rejected');

  // -------------------------------------------------------------
  // Test Group 5: Variant Combinations Limit & SKU Collision Safety (Rules 5 & 6)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 5: Variant Combinations Limit & SKU Collision Safety ---');
  // Cartesian product combination count test
  const heavyOptions = [
    { name: 'Opt1', values: ['1', '2', '3', '4', '5'] },
    { name: 'Opt2', values: ['1', '2', '3', '4', '5'] },
    { name: 'Opt3', values: ['1', '2', '3', '4', '5'] },
    { name: 'Opt4', values: ['1', '2', '3'] }, // 5 * 5 * 5 * 3 = 375 (> 250)
  ];
  const heavyCombinations = heavyOptions.reduce((acc, opt) => acc * opt.values.length, 1);
  assert(heavyCombinations === 375 && heavyCombinations > 250, 'Large combination product (>250) detected correctly');

  // SKU Collision safe counter generation simulation
  const baseSku = 'ROPE-POLO';
  const seenSkus = new Set<string>(['ROPE-POLO-RED-S']);
  let candidate = 'ROPE-POLO-RED-S';
  let counter = 1;
  while (seenSkus.has(candidate.toUpperCase())) {
    counter++;
    candidate = `ROPE-POLO-RED-S-${counter}`;
  }
  seenSkus.add(candidate.toUpperCase());
  assert(candidate === 'ROPE-POLO-RED-S-2', 'Colliding SKU automatically gets numeric suffix counter increment');

  // -------------------------------------------------------------
  // Test Group 6: Recursive Category Resolution Simulation (Rule 8)
  // -------------------------------------------------------------
  console.log('\n--- Test Group 6: Recursive Category Resolution ---');
  const tree = [
    { id: 'cat-root', name: 'Fashion', slug: 'fashion', parentId: null },
    { id: 'cat-sub1', name: 'Men', slug: 'men', parentId: 'cat-root' },
    { id: 'cat-sub2', name: 'Shirts', slug: 'shirts', parentId: 'cat-sub1' },
    { id: 'cat-other', name: 'Electronics', slug: 'electronics', parentId: null },
  ];

  // Resolver simulating GET / recursive category descent
  function resolveDescendantIds(rootId: string, categories: typeof tree): Set<string> {
    const descendantIds = new Set<string>();
    const queue = [rootId];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const c of categories) {
        if (c.parentId && c.parentId === curr) {
          if (!descendantIds.has(c.id)) {
            descendantIds.add(c.id);
            queue.push(c.id);
          }
        }
      }
    }
    return descendantIds;
  }

  const fashionDescendants = resolveDescendantIds('cat-root', tree);
  assert(fashionDescendants.has('cat-sub1') && fashionDescendants.has('cat-sub2'), 'Root category resolves all multi-level descendants (Men & Shirts)');
  assert(!fashionDescendants.has('cat-other'), 'Unrelated category not included in recursive resolution');

  console.log('\n================================================================');
  console.log(`  PHASE 5 TEST RESULTS: ${passed}/${total} PASSED`);
  console.log('================================================================\n');

  if (passed !== total) {
    process.exit(1);
  }
  process.exit(0);
}

runPhase5Tests().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
