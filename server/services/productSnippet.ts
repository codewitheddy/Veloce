/**
 * productSnippet.ts
 *
 * Builds a server-rendered HTML snippet of products for injection into
 * the homepage (<div id="root">) and /store page.
 *
 * Goals:
 *  - Give Googlebot real <a href="/store?product=ID"> links with product
 *    names and prices in KES so the store is crawlable.
 *  - Cache the snippet for 3 minutes; invalidate on product mutations.
 *  - Keep the HTML small and hidden from visual display.
 *
 * React replaces this on hydration. No visible flash.
 */

import { loadProductsCache } from '../routes/products';

export interface ProductSnippetItem {
  id: string | number;
  name: string;
  price: number;
  currency: string;
}

interface SnippetCache {
  home: string;
  store: string;
  ts: number;
}

let _cache: SnippetCache | null = null;
const CACHE_TTL = 3 * 60 * 1000; // 3 minutes

export function invalidateProductSnippetCache(): void {
  _cache = null;
}

function escHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatKes(price: number): string {
  return `KES ${Number(price).toLocaleString('en-KE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function buildListHtml(products: ProductSnippetItem[], limit: number): string {
  const items = products
    .slice(0, limit)
    .map(
      (p) =>
        `<li><a href="/store?product=${encodeURIComponent(String(p.id))}">${escHtml(p.name)} — ${escHtml(formatKes(p.price))}</a></li>`
    )
    .join('');
  return `<ul aria-label="Featured products">${items}</ul>`;
}

async function buildSnippets(): Promise<SnippetCache> {
  const all = await loadProductsCache();
  const active: ProductSnippetItem[] = Array.isArray(all)
    ? all
        .filter(
          (p: any) =>
            p.status !== 'Draft' &&
            p.status !== 'Archived' &&
            !p.isHidden &&
            !p.isArchived
        )
        .map((p: any) => ({
          id: p.id,
          name: String(p.title || p.name || ''),
          price: Number(p.price || 0),
          currency: String(p.currency || 'KES'),
        }))
        .filter((p) => p.name && p.id)
    : [];

  const wrap = (inner: string) =>
    `<div id="rop-ssr-products" aria-hidden="true" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">${inner}</div>`;

  return {
    home: wrap(buildListHtml(active, 12)),
    store: wrap(buildListHtml(active, 24)),
    ts: Date.now(),
  };
}

export async function getProductSnippet(page: 'home' | 'store'): Promise<string> {
  if (!_cache || Date.now() - _cache.ts > CACHE_TTL) {
    try {
      _cache = await buildSnippets();
    } catch {
      return '';
    }
  }
  return _cache[page];
}
