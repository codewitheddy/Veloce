/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Standalone One-Off Product Catalog Repair Migration Script
 * 
 * Safely inspects and repairs product catalog anomalies:
 * 1. Cleans accidental typos in descriptions (e.g. "amper your skin" -> "Pamper your skin").
 * 2. Deduplicates primary and gallery image arrays.
 * 3. Inspects phantom variant matrices on food/beverage items.
 * 
 * RUN MODE:
 * - Default: DRY-RUN (Prints diagnostic diffs without writing to MySQL)
 * - To apply changes: tsx scripts/repair-products.ts --apply
 */

import { getMysqlProducts, saveMysqlProduct, dedupeUrls, closeDbPool } from '../src/lib/mysql-db';

interface RepairSummary {
  productId: string;
  name: string;
  changes: string[];
}

async function runRepairMigration() {
  const isApply = process.argv.includes('--apply');
  console.log('=====================================================');
  console.log(`🔧 Product Catalog Repair Script [${isApply ? 'APPLY MODE' : 'DRY-RUN MODE'}]`);
  console.log('=====================================================\n');

  if (!isApply) {
    console.log('ℹ Running in DRY-RUN mode. No database writes will be executed.');
    console.log('ℹ Pass `--apply` to commit changes to the MySQL database.\n');
  }

  const products = await getMysqlProducts();
  console.log(`Fetched ${products.length} products from database for inspection.\n`);

  const repairs: RepairSummary[] = [];

  for (const p of products) {
    const changes: string[] = [];

    // 1. Text description repair: "amper your skin" -> "Pamper your skin"
    if (typeof p.detailedDescription === 'string' && p.detailedDescription.includes('amper your skin')) {
      changes.push('Fixed typo "amper your skin" in detailedDescription');
      if (isApply) {
        p.detailedDescription = p.detailedDescription.replace(/\bamper your skin\b/gi, 'Pamper your skin');
      }
    }
    if (typeof p.description === 'string' && p.description.includes('amper your skin')) {
      changes.push('Fixed typo "amper your skin" in description');
      if (isApply) {
        p.description = p.description.replace(/\bamper your skin\b/gi, 'Pamper your skin');
      }
    }

    // 2. Image deduplication
    if (Array.isArray(p.images) || p.imageUrl || p.image_url) {
      const rawImgs = Array.isArray(p.images)
        ? p.images
        : (typeof p.images === 'string' && p.images.trim().startsWith('[')
            ? (() => { try { return JSON.parse(p.images); } catch { return []; } })()
            : []);
      const primary = p.imageUrl || p.image_url || rawImgs[0] || '';
      const cleaned = dedupeUrls([primary, ...rawImgs]);
      if (!Array.isArray(p.images) || cleaned.length !== p.images.length || cleaned.some((u, i) => u !== p.images[i])) {
        changes.push(`Deduplicated images (original count: ${rawImgs.length}, cleaned count: ${cleaned.length})`);
        if (isApply) {
          p.images = cleaned;
          p.gallery_images = cleaned;
          if (primary) {
            p.imageUrl = primary;
            p.image_url = primary;
          }
        }
      }
    }

    // 3. Inspect food & beverage variant flags without deleting user data
    const pCat = String(p.category || '').toLowerCase();
    const pName = String(p.name || '').toLowerCase();
    const isFood = pCat.includes('food') || pCat.includes('beverage') || pCat.includes('drink') || pCat.includes('snack') || pCat.includes('grocery') || pName.includes('pepero');
    const matrix = Array.isArray(p.variantMatrix || p.variant_matrix) ? (p.variantMatrix || p.variant_matrix) : [];
    const hasRealMatrix = matrix.length > 0 && matrix.some((v: any) => v && v.attributes && Object.keys(v.attributes).length > 0);

    if (isFood && !hasRealMatrix && (p.hasVariants || p.has_variants)) {
      changes.push('Note: Food/Beverage item flagged with hasVariants=true but contains no real variant matrix');
      if (isApply) {
        p.hasVariants = false;
        p.has_variants = false;
      }
    }

    if (changes.length > 0) {
      repairs.push({
        productId: String(p.id),
        name: String(p.name || 'Unnamed'),
        changes,
      });

      if (isApply) {
        await saveMysqlProduct(p);
      }
    }
  }

  // Print results
  if (repairs.length === 0) {
    console.log('✔ Catalog is clean. No repair actions required.');
  } else {
    console.log(`Found ${repairs.length} products requiring adjustments:`);
    for (const r of repairs) {
      console.log(`\n• [${r.productId}] ${r.name}`);
      for (const ch of r.changes) {
        console.log(`   - ${ch}`);
      }
    }
    if (!isApply) {
      console.log(`\n⚠️  DRY-RUN completed. ${repairs.length} items evaluated. No records were modified in MySQL.`);
      console.log('   Run with `--apply` to commit these updates.');
    } else {
      console.log(`\n✔ Successfully applied repairs to ${repairs.length} products in MySQL.`);
    }
  }

  await closeDbPool();
}

runRepairMigration().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
