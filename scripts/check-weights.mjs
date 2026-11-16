#!/usr/bin/env node
/**
 * Design System Guardrail: Font-Weight & Token Compliance Check
 *
 * Flags forbidden bold weight classes (`font-semibold`, `font-bold`, `font-extrabold`, `font-black`)
 * in design-system and storefront files. Also verifies that `@theme` in `src/index.css`
 * clamps `--font-weight-semibold`, `--font-weight-bold`, `--font-weight-extrabold`, and
 * `--font-weight-black` to `500`.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const FORBIDDEN_WEIGHT_REGEX = /\bfont-(semibold|bold|extrabold|black)\b/g;

const TARGET_FILES = [
  'src/index.css',
  'src/lib/cn.ts',
  'src/lib/motion.ts',
  'src/components/ui/Icon.tsx',
  'src/components/ui/Typography.tsx',
  'src/components/ui/Button.tsx',
  'src/components/ui/FormControls.tsx',
  'src/components/ui/Feedback.tsx',
  'src/components/ui/Image.tsx',
  'src/components/ui/OptionSelector.tsx',
  'src/components/ui/FashionComponents.tsx',
  'src/components/ui/ProductGallery.tsx',
  'src/components/ui/ProductCard.tsx',
  'src/components/StyleguidePage.tsx',
  'src/components/LandingHome.tsx',
  'src/components/HeroBannerSlider.tsx',
  'src/components/BestSellersNewArrivalsCarousel.tsx',
  'src/components/DailyOffersSection.tsx',
  'src/components/BestSellingByCategory.tsx',
  'src/components/SaleProducts.tsx',
];

let violations = 0;

// 1. Verify @theme weight clamp in src/index.css
const indexCssPath = path.join(ROOT, 'src/index.css');
if (fs.existsSync(indexCssPath)) {
  const css = fs.readFileSync(indexCssPath, 'utf8');
  for (const prop of [
    '--font-weight-semibold: 500',
    '--font-weight-bold: 500',
    '--font-weight-extrabold: 500',
    '--font-weight-black: 500',
  ]) {
    if (!css.includes(prop)) {
      console.error(`[FAIL] Missing @theme guardrail in src/index.css: ${prop}`);
      violations++;
    }
  }
}

// 2. Scan target components for forbidden bold utilities
for (const relPath of TARGET_FILES) {
  if (relPath === 'src/index.css' || relPath === 'src/lib/cn.ts') continue;
  const fullPath = path.join(ROOT, relPath);
  if (!fs.existsSync(fullPath)) continue;

  const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    // Ignore documentation comments or styleguide explanatory strings
    if (line.trim().startsWith('*') || line.trim().startsWith('//') || line.includes('--font-weight-')) {
      return;
    }
    const matches = line.match(FORBIDDEN_WEIGHT_REGEX);
    if (matches) {
      console.error(
        `[FAIL] Forbidden bold class (${matches.join(', ')}) in ${relPath}:${idx + 1}`
      );
      violations++;
    }
  });
}

if (violations > 0) {
  console.error(`\n✖ Design System Weight Guardrail failed with ${violations} violation(s).`);
  process.exit(1);
} else {
  console.log('✔ Design System Weight Guardrail passed: 0 bold classes found; @theme clamps active (max weight 500).');
}

