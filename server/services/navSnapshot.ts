/**
 * navSnapshot.ts
 *
 * Builds a lightweight static HTML nav + footer that is injected into
 * <div id="root"> on every server-rendered HTML response.
 *
 * Goals:
 *  - Gives Googlebot real <a href> links without user-agent sniffing.
 *  - React mounts over this markup cleanly (same DOM shape) so there is
 *    no visible flash and no duplicated nav.
 *  - Zero external dependencies; plain string building.
 *
 * The nav is intentionally minimal (<1 KB) so it does not slow TTFB.
 * React replaces it on hydration; browsers see it instantly.
 */

export interface NavCategory {
  name: string;
  encodedName: string;
}

/** Returns the static nav + footer HTML string. */
export function buildNavSnapshot(categories: NavCategory[]): string {
  const catLinks = categories
    .slice(0, 20) // cap at 20 to keep the snapshot small
    .map(
      (c) =>
        `<li><a href="/store?category=${c.encodedName}">${escHtml(c.name)}</a></li>`
    )
    .join('');

  return `<div id="rop-ssr-nav" aria-hidden="true" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">` +
    `<nav aria-label="Site navigation">` +
    `<a href="/">Home</a>` +
    `<a href="/store">Store</a>` +
    `<a href="/services">Services</a>` +
    `<a href="/blog">Journal</a>` +
    `<a href="/contact">Contact</a>` +
    `<a href="/privacy">Privacy</a>` +
    (catLinks ? `<ul aria-label="Product categories">${catLinks}</ul>` : '') +
    `</nav>` +
    `<footer>` +
    `<a href="/">Ropenix Collections</a>` +
    `<a href="/store">Shop</a>` +
    `<a href="/services">Bespoke Tailoring</a>` +
    `<a href="/blog">Journal</a>` +
    `<a href="/contact">Contact</a>` +
    `<a href="/privacy">Privacy Policy</a>` +
    `</footer>` +
    `</div>`;
}

function escHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
