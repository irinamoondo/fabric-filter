import { RateLimitError } from '../core/fetchQueue';
import {
  parseCompositionSections,
  parseCompositionText,
  type RawSectionInput,
} from '../core/parser';
import { foldText } from '../core/taxonomy';
import type {
  GarmentComposition,
  ProductCardMetadata,
  ProductGender,
} from '../core/types';

/**
 * Same-origin fetch wrapper that raises RateLimitError on HTTP 429/403
 * so FetchQueue backs off automatically.
 */
export async function politeFetch(
  url: string,
  accept: 'json' | 'html' = 'json'
): Promise<Response | null> {
  const headers: Record<string, string> =
    accept === 'json'
      ? {
          Accept: 'application/json, text/plain, */*',
          'X-Requested-With': 'XMLHttpRequest',
        }
      : {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        };

  const res = await fetch(url, {
    credentials: 'include',
    headers,
  });

  if (res.status === 429 || res.status === 403) {
    throw new RateLimitError(res.status, `HTTP ${res.status} from ${url}`);
  }
  if (!res.ok) return null;
  return res;
}

export async function fetchJsonSafe(url: string): Promise<unknown | null> {
  const res = await politeFetch(url, 'json');
  if (!res) return null;

  const text = await res.text();
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return null;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

export async function fetchHtmlSafe(url: string): Promise<string | null> {
  const res = await politeFetch(url, 'html');
  if (!res) return null;
  return res.text();
}

/**
 * Extract JSON payload from <script id="__NEXT_DATA__"> if present in HTML.
 */
export function extractNextDataFromHtml(html: string): unknown | null {
  const match =
    /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

/**
 * Extract all JSON-LD blocks (<script type="application/ld+json">) from HTML.
 */
export function extractJsonLdFromHtml(html: string): unknown[] {
  const results: unknown[] = [];
  const regex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      results.push(JSON.parse(match[1]));
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return results;
}

/**
 * Decode Next.js App Router RSC payload strings (self.__next_f.push([1, "..."]))
 * into a single searchable text blob.
 */
export function extractNextRscText(html: string): string {
  const chunks: string[] = [];
  const regex = /self\.__next_f\.push\(\[\d+,\s*"((?:\\.|[^"\\])*)"\]\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    try {
      chunks.push(JSON.parse(`"${match[1]}"`));
    } catch {
      chunks.push(match[1]);
    }
  }
  return chunks.join('\n');
}

/**
 * Normalize common structured material arrays across ecommerce APIs into RawSectionInput[].
 * Handles shapes like:
 * - { compositionType: "Shell", materials: [{ name: "Cotton", percentage: "98.0" }] }  (H&M)
 * - { layer: "Outer shell", materials: [{ fiber: "Polyester", percentage: 68 }] }       (Mango)
 * - { element: "Shell", materials: [{ name: "Cotton", percentage: 60 }] }               (Uniqlo)
 * - { description: "OUTER SHELL", components: [{ material: "wool", percentage: "80%" }] } (Inditex)
 * - { part: "OUTER SHELL", lines: ["100% cotton"] }                                     (Zara)
 */
export function extractSectionsFromGenericJson(
  node: unknown,
  depth = 0,
  maxDepth = 10
): RawSectionInput[] {
  if (depth > maxDepth || !node || typeof node !== 'object') return [];

  if (Array.isArray(node)) {
    const collected: RawSectionInput[] = [];
    for (const item of node) {
      if (typeof item === 'string' && /\d+\s*%/.test(item)) {
        collected.push({ label: 'OUTER SHELL', lines: [item] });
      } else {
        collected.push(...extractSectionsFromGenericJson(item, depth + 1, maxDepth));
      }
    }
    return collected;
  }

  const obj = node as Record<string, unknown>;

  // Direct section object with a label + array of fiber items
  const labelCandidate =
    obj.compositionType ??
    obj.layer ??
    obj.element ??
    obj.part ??
    obj.description ??
    obj.section ??
    obj.partName ??
    obj.name;

  const listCandidate =
    obj.materials ?? obj.components ?? obj.fibers ?? obj.fibres ?? obj.composition;

  if (typeof labelCandidate === 'string' && Array.isArray(listCandidate)) {
    const lines: string[] = [];
    for (const entry of listCandidate) {
      if (typeof entry === 'string' && /\d+\s*%/.test(entry)) {
        lines.push(entry);
      } else if (entry && typeof entry === 'object') {
        const e = entry as Record<string, unknown>;
        const name = e.name ?? e.material ?? e.fiber ?? e.fibre ?? e.description;
        const pct = e.percentage ?? e.percent ?? e.value ?? e.ratio;
        if (typeof name === 'string' && (typeof pct === 'number' || typeof pct === 'string')) {
          const pctStr = String(pct).includes('%') ? String(pct) : `${pct}%`;
          lines.push(`${pctStr} ${name}`);
        }
      }
    }
    if (lines.length > 0) {
      return [{ label: labelCandidate, lines }];
    }
  }

  // { part: "OUTER SHELL", lines: ["100% cotton"] }
  if (typeof obj.part === 'string' && Array.isArray(obj.lines)) {
    const lines = obj.lines.filter((l): l is string => typeof l === 'string');
    if (lines.length > 0) {
      return [{ label: obj.part, lines }];
    }
  }

  // Direct string field such as Uniqlo's `composition: "Body: 100% Cotton/ Rib: ..."`
  if (typeof obj.composition === 'string' && /\d+\s*%/.test(obj.composition)) {
    return [{ label: 'OUTER SHELL', lines: [obj.composition] }];
  }

  // Walk priority composition keys first to avoid picking up unrelated text
  const priorityKeys = [
    'materialComposition',
    'detailedComposition',
    'compositions',
    'composition',
    'materials',
    'parts',
    'productArticleDetails',
    'productPageProps',
    'aemData',
    'pageProps',
    'props',
    'result',
    'detail',
    'details',
    'product',
    'garment',
    'colors',
  ];

  for (const key of priorityKeys) {
    if (key in obj) {
      const found = extractSectionsFromGenericJson(obj[key], depth + 1, maxDepth);
      if (found.length > 0) return found;
    }
  }

  return [];
}

/**
 * Fallback: parse HTML DOM using store-specific selectors, then JSON-LD `material`,
 * then general percentage-bearing blocks inside composition containers.
 */
export function parseCompositionFromHtml(
  html: string,
  storeId: string,
  productId: string,
  selectors: string[]
): GarmentComposition | null {
  // 1. Check JSON-LD `material` or `description` property
  for (const ld of extractJsonLdFromHtml(html)) {
    if (!ld || typeof ld !== 'object') continue;
    const rec = ld as Record<string, unknown>;
    const material = rec.material;
    if (typeof material === 'string' && /\d+\s*%/.test(material)) {
      const parsed = parseCompositionText(material, storeId, productId);
      if (parsed.sections.length > 0) return parsed;
    }
    const desc = rec.description;
    if (typeof desc === 'string' && /\d+\s*%/.test(desc)) {
      const parsed = parseCompositionText(desc, storeId, productId);
      if (parsed.sections.length > 0) return parsed;
    }
  }

  // 2. Check DOM selectors if DOMParser is available
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    for (const selector of selectors) {
      const nodes = doc.querySelectorAll(selector);
      for (const node of nodes) {
        const text = (node.textContent || '').trim();
        if (text && /\d+\s*%/.test(text)) {
          const parsed = parseCompositionText(text, storeId, productId);
          if (parsed.sections.length > 0) return parsed;
        }
      }
    }
  }

  return null;
}

/**
 * Helper to turn raw sections into a GarmentComposition (handling inline section strings too).
 */
export function buildCompositionFromRawSections(
  rawSections: RawSectionInput[],
  storeId: string,
  productId: string
): GarmentComposition | null {
  // If we got a single raw string that actually contains inline sections (e.g. Uniqlo's "Shell: ... / Lining: ..."),
  // route it through parseCompositionText so sections get split cleanly.
  if (
    rawSections.length === 1 &&
    rawSections[0].lines.length === 1 &&
    /(?:shell|body|lining|filling|rib|outer|forro)\s*:/i.test(rawSections[0].lines[0])
  ) {
    const parsed = parseCompositionText(rawSections[0].lines[0], storeId, productId);
    return parsed.sections.length > 0 ? parsed : null;
  }

  const parsed = parseCompositionSections(rawSections, storeId, productId);
  return parsed.sections.length > 0 ? parsed : null;
}

/**
 * Guard to ensure an anchor/card candidate is an actual product grid tile
 * rather than a text link in a navbar or footer.
 */
export function isLikelyProductCardElement(el: HTMLElement): boolean {
  if (el.closest('header, nav, footer')) return false;
  return Boolean(el.querySelector('img, picture, video'));
}

// --- Lightweight Card Metadata Extraction (Title, Price, Thumbnail, Category, Gender, Color) ---

const CATEGORY_PATTERNS: Array<{ category: string; regex: RegExp }> = [
  { category: 't-shirt', regex: /\b(t-?shirt|tee|camiseta|t-?shirts|camisetas)\b/ },
  { category: 'shirt', regex: /\b(shirt|blouse|overshirt|camisa|blusa|chemise|chemisier)\b/ },
  { category: 'sweater', regex: /\b(sweater|jumper|knit|pullover|cardigan|jersey|sueter|pull|malha|camisola)\b/ },
  { category: 'hoodie', regex: /\b(hoodie|sweatshirt|sudadera|sweat|moletom)\b/ },
  { category: 'coat', regex: /\b(coat|trench|parka|overcoat|abrigo|manteau|casaco|sobretudo)\b/ },
  { category: 'blazer', regex: /\b(blazer|americana|veste de tailleur)\b/ },
  { category: 'jacket', regex: /\b(jacket|bomber|denim jacket|chaqueta|cazadora|blouson|veste|jaqueta)\b/ },
  { category: 'jeans', regex: /\b(jeans|denim|vaqueros|vaquero)\b/ },
  { category: 'trousers', regex: /\b(trousers|pants|chinos|slacks|pantalon|pantalones|pantalons|calcas|calca)\b/ },
  { category: 'shorts', regex: /\b(shorts|bermuda|bermudas|pantalon corto)\b/ },
  { category: 'dress', regex: /\b(dress|vestido|robe)\b/ },
  { category: 'skirt', regex: /\b(skirt|falda|jupe|saia)\b/ },
  { category: 'top', regex: /\b(tank|camisole|polo|top|body|bodysuit)\b/ },
];

const COLOR_PATTERNS: Array<{ color: string; regex: RegExp }> = [
  { color: 'white', regex: /\b(white|off-?white|ecru|ivory|cream|blanco|blanca|crudo|blanc|blanche|branco|branca)\b/ },
  { color: 'black', regex: /\b(black|negro|negra|noir|noire|preto|preta)\b/ },
  { color: 'navy', regex: /\b(navy|marino|azul marino|marine|azul-marinho)\b/ },
  { color: 'blue', regex: /\b(blue|indigo|denim|azul|bleu|bleue)\b/ },
  { color: 'beige', regex: /\b(beige|sand|camel|taupe|khaki|stone|arena|kaki|bege)\b/ },
  { color: 'brown', regex: /\b(brown|chocolate|espresso|marron|marrom|castanho)\b/ },
  { color: 'grey', regex: /\b(grey|gray|charcoal|gris|cinza|cinzento)\b/ },
  { color: 'green', regex: /\b(green|olive|sage|verde|vert|verte)\b/ },
  { color: 'red', regex: /\b(red|burgundy|wine|rojo|roja|burdeos|rouge|bordeaux|vermelho)\b/ },
  { color: 'pink', regex: /\b(pink|rose|rosa)\b/ },
  { color: 'yellow', regex: /\b(yellow|mustard|amarillo|jaune|amarelo)\b/ },
];

export function inferCategoryFromText(text: string): string | undefined {
  const folded = foldText(text);
  for (const item of CATEGORY_PATTERNS) {
    if (item.regex.test(folded)) return item.category;
  }
  return undefined;
}

export function inferGenderFromText(text: string): ProductGender | undefined {
  const folded = foldText(text);
  if (/\b(kids|children|niños|ninos|niñas|ninas|enfant|crianca|infantil)\b/.test(folded)) {
    return 'kids';
  }
  if (/\b(women|woman|womens|womenswear|ladies|mujer|femme|mulher|senhora)\b/.test(folded)) {
    return 'women';
  }
  if (/\b(men|man|mens|menswear|hombre|homme|homem)\b/.test(folded)) {
    return 'men';
  }
  return undefined;
}

export function inferColorFromText(text: string): string | undefined {
  const folded = foldText(text);
  for (const item of COLOR_PATTERNS) {
    if (item.regex.test(folded)) return item.color;
  }
  return undefined;
}

export function parsePriceText(raw: string): { price?: number; currency?: string } {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return {};

  let currency: string | undefined;
  if (/€|eur/i.test(cleaned)) currency = 'EUR';
  else if (/£|gbp/i.test(cleaned)) currency = 'GBP';
  else if (/\$|usd/i.test(cleaned)) currency = 'USD';

  // Match first price number like 29.99, 29,99, 1.299,00, 1,299.00
  const numMatch = /(\d{1,4}(?:[.,]\d{3})*(?:[.,]\d{2})?)/.exec(cleaned);
  if (!numMatch) return { currency };

  let numStr = numMatch[1];
  // Handle European comma decimal (e.g. "29,99" or "1.299,99")
  if (/,\d{2}$/.test(numStr)) {
    numStr = numStr.replace(/\./g, '').replace(',', '.');
  } else {
    numStr = numStr.replace(/,/g, '');
  }

  const price = parseFloat(numStr);
  if (!Number.isFinite(price) || price <= 0 || price > 20000) {
    return { currency };
  }
  return { price: Math.round(price * 100) / 100, currency };
}

/**
 * Downscale known retailer CDN image URLs to lightweight ~320px thumbnails
 * so the aggregator renders fast without downloading multi-megabyte originals.
 */
export function normalizeThumbnailUrl(rawUrl: string | null | undefined): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:')) return undefined;

  try {
    const u = new URL(trimmed, typeof window !== 'undefined' ? window.location.origin : 'https://example.com');
    // Inditex CDN (static.zara.net, static.massimodutti.net, static.pullandbear.net, etc.): ?w=...
    if (/static\.(zara|massimodutti|pullandbear|bershka|stradivarius)\.net$/i.test(u.hostname)) {
      u.searchParams.set('w', '360');
      return u.toString();
    }
    // Mango CDN (shop.mango.com / st.mngbcn.com): ?imwidth=...
    if (/mngbcn\.com|mango\.com$/i.test(u.hostname)) {
      u.searchParams.set('imwidth', '360');
      u.searchParams.set('imdensity', '1');
      return u.toString();
    }
    // H&M / COS CDN (lp2.hm.com / image.hm.com): imwidth=...
    if (/hm\.com|cos\.com$/i.test(u.hostname)) {
      u.searchParams.set('imwidth', '360');
      return u.toString();
    }
    // Uniqlo CDN (image.uniqlo.com): ?width=...
    if (/uniqlo\.com$/i.test(u.hostname)) {
      u.searchParams.set('width', '360');
      return u.toString();
    }
    return u.toString();
  } catch {
    return undefined;
  }
}

/**
 * Extract lightweight product metadata (title, price, currency, thumbnail URL, category, gender, color)
 * directly from a listing page product card DOM element.
 */
export function extractCardMetadata(
  cardEl: HTMLElement,
  productUrl: string
): ProductCardMetadata {
  // 1. Title
  const titleEl = cardEl.querySelector<HTMLElement>(
    'h2, h3, [class*="product-name"], [class*="product-title"], [class*="item-heading"], [class*="ProductName"], [data-testid*="name"], [data-testid*="title"], a.product-link'
  );
  const imgEl = cardEl.querySelector<HTMLImageElement>('img');
  const rawTitle = (
    titleEl?.textContent ||
    imgEl?.alt ||
    cardEl.querySelector<HTMLAnchorElement>('a[title]')?.title ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim();

  // 2. Price (prefer sale/current price if present)
  const priceEl = cardEl.querySelector<HTMLElement>(
    '[class*="price-current"], [class*="price--sale"], [class*="sale-price"], [class*="price__amount"], [class*="money-amount"], [class*="price"], [data-testid*="price"], [data-test*="price"]'
  );
  const priceText = priceEl?.textContent || '';
  const { price, currency } = parsePriceText(priceText);

  // 3. Lightweight thumbnail image URL
  const srcset = imgEl?.getAttribute('srcset') || imgEl?.getAttribute('data-srcset') || '';
  const firstSrcsetUrl = srcset ? srcset.split(',')[0]?.trim().split(/\s+/)[0] : '';
  const rawImg =
    imgEl?.currentSrc ||
    imgEl?.getAttribute('src') ||
    imgEl?.getAttribute('data-src') ||
    firstSrcsetUrl;
  const imageUrl = normalizeThumbnailUrl(rawImg);

  // 4. Category, Gender, Color inferred from title + product URL + page URL
  const pagePath = typeof window !== 'undefined' ? window.location.pathname : '';

  return {
    title: rawTitle || undefined,
    price,
    currency,
    imageUrl,
    category: inferCategoryFromText(rawTitle) ?? inferCategoryFromText(`${productUrl} ${pagePath}`),
    gender: inferGenderFromText(`${pagePath} ${productUrl} ${rawTitle}`),
    color: inferColorFromText(`${rawTitle} ${productUrl}`),
  };
}
