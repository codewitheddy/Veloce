/**
 * Generates a light-theme og-image.png to replace the old dark branded one.
 * Run with: node scripts/gen-og-image.mjs
 */
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const svg = `
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FAF8F5"/>
      <stop offset="100%" stop-color="#F1EDE6"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="0" y="0" width="14" height="630" fill="#B4572F"/>
  <circle cx="130" cy="130" r="44" fill="#1C1917"/>
  <text x="130" y="143" text-anchor="middle" fill="#FFFFFF"
    font-family="system-ui, -apple-system, Segoe UI, sans-serif"
    font-size="38" font-weight="600">R</text>
  <text x="86" y="255" fill="#1C1917"
    font-family="system-ui, -apple-system, Segoe UI, sans-serif"
    font-size="68" font-weight="600">Ropenix Collections</text>
  <text x="86" y="320" fill="#6E675F"
    font-family="system-ui, -apple-system, Segoe UI, sans-serif"
    font-size="28">Curated Luxury Fashion, Bespoke Tailoring &amp; Lifestyle</text>
  <text x="86" y="405" fill="#1C1917"
    font-family="system-ui, -apple-system, Segoe UI, sans-serif"
    font-size="24">• Bespoke Tailoring   • Verified Delivery Across Kenya   • M-Pesa &amp; Card</text>
  <rect x="86" y="460" width="220" height="52" rx="10" fill="#1C1917"/>
  <text x="196" y="494" text-anchor="middle" fill="#FFFFFF"
    font-family="system-ui, -apple-system, Segoe UI, sans-serif"
    font-size="20" font-weight="600">Shop Now</text>
  <rect x="0" y="558" width="1200" height="72" fill="#1C1917"/>
  <text x="600" y="603" text-anchor="middle" fill="#FFFFFF"
    font-family="system-ui, -apple-system, Segoe UI, sans-serif"
    font-size="24" letter-spacing="2">ROPENIX.CO.KE</text>
</svg>`;

const pngBuf = await sharp(Buffer.from(svg)).png().toBuffer();
const jpgBuf = await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer();

fs.writeFileSync(path.join(ROOT, 'public', 'og-image.png'), pngBuf);
fs.writeFileSync(path.join(ROOT, 'public', 'og-image.jpg'), jpgBuf);

console.log(`✔ og-image.png  ${(pngBuf.length / 1024).toFixed(1)} KB`);
console.log(`✔ og-image.jpg  ${(jpgBuf.length / 1024).toFixed(1)} KB`);
