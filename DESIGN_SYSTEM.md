# Tethys Centralized Design System (`DESIGN_SYSTEM.md`)

An editorial, fashion-first, category-agnostic design system built with **React**, **Tailwind CSS v4 (`@theme`)**, **`cva()` + `cn()`**, and **`motion/react`**.

---

## 1. Core Design Principles

1. **Zero Bold Typography (`300`, `400`, `500` Only)**
   - Visual hierarchy is established through **font family** (`Cormorant Garamond` serif display vs. `Inter` UI sans), **type scale**, **letter-spacing**, and **whitespace** — never heavy bold weights.
   - `@theme` in [`src/index.css`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/index.css) clamps `--font-weight-semibold`, `--font-weight-bold`, `--font-weight-extrabold`, and `--font-weight-black` to `500`.
   - Run `npm run check:weights` at any time to verify zero bold classes exist across the design system.
2. **Photography Carries the Vibrance**
   - UI chrome remains warm, stone-toned, and neutral (`bg-background`, `bg-surface`, `text-foreground`, `text-muted`, `border-border`).
   - Terracotta (`bg-accent`, `text-accent`) is reserved for primary editorial badges, focus rings, and key interactive highlights.
   - Text over photography always sits over a semantic gradient scrim (`scrim="editorial"` or `bg-scrim-bottom`) to guarantee WCAG 2.1 AA contrast.
3. **Single Source of Truth & Automatic Dark Mode**
   - All tokens live in [`src/index.css`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/index.css) under `:root`, `.dark`, and `@theme`.
   - Components never use per-component `dark:` color classes, raw hex literals (`#...`), arbitrary pixel brackets (`text-[13px]`), or inline styles.

---

## 2. How to Add or Update a Token

1. Open [`src/index.css`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/index.css).
2. Add the underlying light-mode CSS variable under `:root` and its dark-mode counterpart under `.dark`:
   ```css
   :root {
     --ds-highlight: #E9DFD3;
   }
   .dark {
     --ds-highlight: #2C2621;
   }
   ```
3. Expose it inside the `@theme` block so Tailwind CSS v4 automatically generates `bg-highlight`, `text-highlight`, and `border-highlight`:
   ```css
   @theme {
     --color-highlight: var(--ds-highlight);
   }
   ```

---

## 3. How to Add a Component or Variant

All primitives and product components live in [`src/components/ui/`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/components/ui/index.ts) and use `cva` + `cn` from [`src/lib/cn.ts`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/lib/cn.ts).

### Adding a Variant to an Existing Component
Open the component file (e.g. [`src/components/ui/Button.tsx`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/components/ui/Button.tsx)) and add the key inside `buttonVariants`:
```tsx
variant: {
  // ...existing variants
  editorial: 'bg-surface-subtle text-foreground border-border-strong hover:border-primary',
}
```
Pages must compose components from `src/components/ui/` and never override their internal styling with ad-hoc utility classes.

### Creating a New UI Component
1. Create `src/components/ui/MyComponent.tsx`.
2. Define its variants with `cva()` using semantic token classes only (`bg-surface`, `text-foreground`, `border-border`, `focus-visible:outline-accent`).
3. Support all interactive states (`default`, `hover`, `focus-visible`, `active`, `disabled`, `loading`).
4. Export the component and its props from [`src/components/ui/index.ts`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/components/ui/index.ts) and showcase it on [`src/components/StyleguidePage.tsx`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/components/StyleguidePage.tsx) (`/styleguide`).

---

## 4. How to Add a New Product Category

The design system is **fashion-first, category-agnostic**:

1. **Category Token Overrides (`data-category`)**:
   - In [`src/index.css`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/index.css) (Section 2), add a `[data-category="your-category"]` rule to override `--ds-accent`, `--ds-accent-hover`, `--ds-accent-soft`, and `--ds-category-aspect`:
     ```css
     [data-category="jewelry"] {
       --ds-accent: #8C6D3F;
       --ds-accent-hover: #705630;
       --ds-accent-soft: #F7F2E8;
       --ds-category-aspect: 1 / 1;
     }
     ```
   - Pass `category="jewelry"` to `<Section category="jewelry">` or `data-category="jewelry"` on any page wrapper. Any `<Image ratio="category" />` or `<ProductCard ratio="category" />` inside that scope will automatically adopt the `1:1` aspect ratio and warm gold accent.

2. **Generic Product Options (`OptionSelector`)**:
   - Model any product's configurable attributes using `ProductOptionGroup[]` from [`src/components/ui/OptionSelector.tsx`](file:///c:/Users/EddyDesigns/Documents/ropenix/src/components/ui/OptionSelector.tsx):
     - `type: 'swatch'` — Color, finish, fabric, or material swatches (`ColorSwatch`)
     - `type: 'button'` — Apparel sizes (`XS`–`XL`), storage capacities (`256GB`–`1TB`), or dimensions
     - `type: 'select'` — Dropdown configurations with optional price deltas (`+$30.00`)

