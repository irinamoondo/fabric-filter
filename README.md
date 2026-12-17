# Fabric Filter

> A privacy-first, zero-dependency cross-browser extension (**Chrome & Safari**) that filters clothing ecommerce grids by **fabric composition** in real time—so you never have to open 30 tabs just to avoid polyester.

---

## The Problem
Most major clothing retailers do not offer a reliable filter for fabric composition (e.g., *only cotton, linen, or wool; no polyester or acrylic*). Finding natural-fiber garments requires opening every item in a new tab and hunting through collapsed care/composition accordions.

## The Solution
**Fabric Filter** injects a lightweight, Shadow DOM–isolated control panel onto product listing pages across **10 major US & Spain/EU retailers**. As you scroll, it lazily resolves each visible item's material breakdown, caches it locally in **IndexedDB**, badges every product card with its fabric composition + Eco/Quality insights, and dims or hides non-matching items immediately.

- **100% client-side & privacy-first:** Zero backend servers, zero tracking, zero external runtime dependencies.
- **Multilingual (EN / ES / FR / PT):** Auto-detects storefront language from URL/DOM/browser and parses localized material labels & section headers.
- **Garment-part aware:** Separates **Outer Shell** from **Lining / Filling / Trim**, so a 100% wool coat isn't discarded just because it has a polyester lining (and displays a clear `Poly lining` pill instead).

---

## Supported Retailers (10)

| Retailer | Region | Composition Extraction Strategy |
| :--- | :--- | :--- |
| **Zara** | US / EU / Global | Localized `extra-detail?ajax=true` JSON → `?ajax=true` → HTML fallback |
| **Massimo Dutti** | US / EU / Global | Inditex `itxrest` detail JSON → `extra-detail` → HTML fallback |
| **Mango** | US / EU / Global | Next.js `__NEXT_DATA__` / App Router RSC → JSON-LD / DOM |
| **H&M** | US / EU / Global | Variant-aware `__NEXT_DATA__` (`productArticleDetails`) → RSC / DOM |
| **Uniqlo** | US / EU / Global | Regional v5 Commerce API (`/api/commerce/v5/.../details`) → HTML fallback |
| **COS** | US / EU / Global | H&M Group `__NEXT_DATA__` → JSON-LD description / DOM |
| **Pull&Bear** | US / EU | Shared Inditex adapter (`itxrest` / `extra-detail` / HTML) |
| **Bershka** | US / EU | Shared Inditex adapter (`itxrest` / `extra-detail` / HTML) |
| **Stradivarius** | US / EU | Shared Inditex adapter (`itxrest` / `extra-detail` / HTML) |
| **Gap & Banana Republic** | US / EU | `?pid=` discovery → `fabricAndCare` / `fabricComposition` / JSON-LD / DOM |

---

## Architecture

```mermaid
flowchart TD
    DOM["Product Grid DOM<br/>(IntersectionObserver + MutationObserver)"] --> Queue["Rate-Limited FetchQueue<br/>(Viewport-first, concurrency=2, jitter, 429/403 backoff)"]
    Queue --> Cache{"IndexedDB Cache<br/>(14-day TTL)"}
    Cache -- Hit --> Engine["Filter Engine & Eco/Quality Scorer<br/>(Natural / Semi-Synth / Synth · Shell vs Lining · Elastane %)"]
    Cache -- Miss --> Adapter["StoreAdapter Registry<br/>(10 modular retailer adapters)"]
    Adapter --> Parser["Multilingual Section Parser<br/>(EN / ES / FR / PT)"]
    Parser --> Cache
    Parser --> Engine
    Engine --> UI["Shadow DOM Filter Panel + Card Badges<br/>(Dim / Hide · Tooltips · Alt+F toggle)"]
```

### Engineering Highlights
- **Adapter Pattern (`src/adapters/`):** All retailer-specific DOM selectors and API/HTML parsers live behind a 4-method `StoreAdapter` interface; the core taxonomy, parser, cache, fetch queue, and UI are 100% store-agnostic.
- **Shadow DOM Isolation (`src/ui/FilterPanel.ts`):** Floating filter panel renders inside a Shadow Root so retailer CSS resets never break the UI and extension styles never leak into the store.
- **Polite Viewport-First Fetching (`src/core/fetchQueue.ts`):** Uses `IntersectionObserver` to fetch visible items first, caps concurrency to 2 with random jitter, deduplicates in-flight requests, and automatically backs off on HTTP `429`/`403`.
- **Single-Codebase Cross-Browser Build (`scripts/build.mjs`):** Compiles one TypeScript codebase via `esbuild` into both a **Manifest V3 Extension** (Chrome + Safari via Xcode converter) and a **Userscript** (instant zero-Xcode testing in Safari).

---

## Key Features
- **3-Tier Fiber Taxonomy:** Normalizes marketing synonyms (*recycled polyester → polyester*, *faux leather → polyurethane*, *spandex → elastane*) into **Natural**, **Semi-synthetic** (*viscose, lyocell/Tencel, modal, cupro*), and **Synthetic**.
- **Flexible Rules:** Quick presets (*Natural + Semi*, *100% Natural*, *Badges Only*), **Outer shell only** toggle, **Allow ≤ 5% elastane** stretch toggle, minimum % threshold, and clickable **Include / Exclude** fiber chips.
- **Transparent Hover Insights:** Hover any card badge to view the full section-by-section breakdown plus **Eco & Quality scores** (mono-material recyclability, `GOTS`/`OCS`/`European Flax`/`EcoVero`/`RWS`/`Supima` certifications, and lining notes).
- **Clean Grid UX:** Only mounts on pages containing product cards; dimmed cards stay clearly dimmed and grayscale on hover; toggle collapse anytime with **`Alt + F`**.

---

## Getting Started

```bash
npm install
npm run typecheck
npm test
npm run build
```

### Load in Chrome (Manifest V3 Extension)
1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `dist/extension`.
3. Click the **Fabric Filter** toolbar icon or open any supported retailer category page.

### Load in Safari (Userscript — No Xcode Required)
1. Install the free **Userscripts** extension from the Mac App Store and enable it in **Safari → Settings → Extensions**.
2. Point Userscripts' Save Location to `dist/userscript` (or copy `dist/userscript/fabric-filter.user.js` into your Userscripts folder).
3. Allow Userscripts on supported store domains as you visit them.

### Package as a Native Safari Extension (Xcode)
```bash
npm run safari:convert
```
Open the generated Xcode project in `dist/safari-xcode`, build & run it, and enable **Fabric Filter** in **Safari → Settings → Extensions**.

---

## Project Structure

```text
fabric-filter/
├── manifest.json               # Manifest V3 config (Chrome & Safari compatible)
├── assets/icons/               # Generated 16px / 48px / 128px PNG icons
├── scripts/
│   ├── build.mjs               # Dual esbuild pipeline (MV3 Extension + Userscript)
│   └── generate-icons.mjs      # Zero-dependency PNG icon generator
├── src/
│   ├── core/
│   │   ├── types.ts            # Domain models & FilterConfig
│   │   ├── taxonomy.ts         # Multilingual fiber & garment-section classifier
│   │   ├── parser.ts           # Multi-section & inline composition parser
│   │   ├── filterEngine.ts     # Rule evaluator (shell vs lining, elastane, thresholds)
│   │   ├── scoring.ts          # Transparent Eco & Material Quality scorer
│   │   ├── i18n.ts             # EN / ES / FR / PT localization & auto-detection
│   │   ├── cache.ts            # IndexedDB 14-day cache + config persistence
│   │   └── fetchQueue.ts       # Viewport-prioritized, rate-limited async queue
│   ├── adapters/               # 10 retailer adapters + shared extraction helpers
│   ├── ui/                     # Shadow DOM FilterPanel + ProductOverlay + styles
│   ├── popup/                  # Chrome/Safari toolbar popup UI
│   ├── controller.ts           # Lifecycle, SPA hooks, observers, and state wiring
│   └── content.ts              # Extension & Userscript entrypoint
└── tests/                      # Vitest unit test suite (29 tests)
```
