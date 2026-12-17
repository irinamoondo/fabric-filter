import { parseCompositionText, type RawSectionInput } from '../core/parser';
import type { GarmentComposition, ProductCardRef } from '../core/types';
import {
  buildCompositionFromRawSections,
  extractNextDataFromHtml,
  extractNextRscText,
  extractSectionsFromGenericJson,
  fetchHtmlSafe,
  isLikelyProductCardElement,
  parseCompositionFromHtml,
} from './shared';
import type { StoreAdapter } from './types';

/**
 * Extract H&M's 10-digit article code from a card element or product URL, e.g.:
 *   https://www2.hm.com/en_us/productpage.1234567001.html -> "1234567001"
 */
export function extractHmArticleCode(
  element: HTMLElement,
  productUrl: string
): string | null {
  const attr =
    element.getAttribute('data-articlecode') ||
    element.getAttribute('data-article-code') ||
    element.dataset.articlecode ||
    element.dataset.articleCode;
  if (attr && /^\d{7,12}$/.test(attr.trim())) {
    return attr.trim();
  }

  const urlMatch = /productpage\.(\d{7,12})\.html/i.exec(productUrl);
  if (urlMatch) return urlMatch[1];

  return null;
}

/**
 * Convert H&M's `compositions` array (which may contain either structured objects
 * `{ compositionType, materials: [{ name, percentage }] }` or strings like
 * `"Shell: Cotton 98%, Elastane 2%"`) into GarmentComposition.
 */
export function parseHmCompositionsArray(
  compositions: unknown,
  articleCode: string
): GarmentComposition | null {
  if (!Array.isArray(compositions) || compositions.length === 0) return null;

  // String array format: ["Shell: Cotton 98%, Elastane 2%", "Pocket lining: Polyester 100%"]
  if (compositions.every((item) => typeof item === 'string')) {
    const joined = (compositions as string[]).join('\n');
    const parsed = parseCompositionText(joined, 'hm', articleCode);
    return parsed.sections.length > 0 ? parsed : null;
  }

  // Structured object array format
  const rawSections: RawSectionInput[] = [];
  for (const item of compositions) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label =
      typeof rec.compositionType === 'string'
        ? rec.compositionType
        : typeof rec.type === 'string'
          ? rec.type
          : 'OUTER SHELL';

    const mats = Array.isArray(rec.materials) ? rec.materials : [];
    const lines: string[] = [];
    for (const m of mats) {
      if (typeof m === 'string' && /\d+\s*%/.test(m)) {
        lines.push(m);
      } else if (m && typeof m === 'object') {
        const mat = m as Record<string, unknown>;
        const name = mat.name ?? mat.material;
        const pct = mat.percentage ?? mat.percent;
        if (typeof name === 'string' && (typeof pct === 'number' || typeof pct === 'string')) {
          const pctStr = String(pct).includes('%') ? String(pct) : `${pct}%`;
          lines.push(`${pctStr} ${name}`);
        }
      }
    }
    if (lines.length > 0) {
      rawSections.push({ label, lines });
    }
  }

  return buildCompositionFromRawSections(rawSections, 'hm', articleCode);
}

/**
 * Recursively find H&M's variant-specific or product-level `compositions` node inside __NEXT_DATA__.
 */
function findHmVariationCompositions(
  node: unknown,
  articleCode: string,
  depth = 0
): unknown | null {
  if (depth > 10 || !node || typeof node !== 'object') return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findHmVariationCompositions(item, articleCode, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const obj = node as Record<string, unknown>;

  // Exact article variation match (e.g. variations["1234567001"].compositions)
  if (articleCode in obj && obj[articleCode] && typeof obj[articleCode] === 'object') {
    const variant = obj[articleCode] as Record<string, unknown>;
    if (Array.isArray(variant.compositions)) return variant.compositions;
  }

  if (Array.isArray(obj.compositions) && obj.compositions.length > 0) {
    return obj.compositions;
  }

  const priorityKeys = [
    'props',
    'pageProps',
    'productPageProps',
    'aemData',
    'productArticleDetails',
    'variations',
    'product',
    'article',
  ];
  for (const key of priorityKeys) {
    if (key in obj) {
      const found = findHmVariationCompositions(obj[key], articleCode, depth + 1);
      if (found) return found;
    }
  }

  return null;
}

/**
 * Parse H&M product page HTML using __NEXT_DATA__, App Router RSC, legacy inline JSON, or DOM.
 */
export function parseHmHtml(
  html: string,
  articleCode: string
): GarmentComposition | null {
  // 1. __NEXT_DATA__ (modern www2.hm.com)
  const nextData = extractNextDataFromHtml(html);
  if (nextData) {
    const exactCompositions = findHmVariationCompositions(nextData, articleCode);
    if (exactCompositions) {
      const parsed = parseHmCompositionsArray(exactCompositions, articleCode);
      if (parsed) return parsed;
    }
    const generic = extractSectionsFromGenericJson(nextData);
    const parsedGeneric = buildCompositionFromRawSections(generic, 'hm', articleCode);
    if (parsedGeneric) return parsedGeneric;
  }

  // 2. App Router RSC / inline script `"compositions": [...]`
  const rscText = extractNextRscText(html);
  const searchSpace = rscText ? `${rscText}\n${html}` : html;
  const compMatch = /"compositions"\s*:\s*(\[[\s\S]{0,4000}?\])/.exec(searchSpace);
  if (compMatch) {
    try {
      const arr = JSON.parse(compMatch[1]);
      const parsed = parseHmCompositionsArray(arr, articleCode);
      if (parsed) return parsed;
    } catch {
      // Fall through to DOM
    }
  }

  // 3. DOM / JSON-LD fallback
  return parseCompositionFromHtml(html, 'hm', articleCode, [
    '#section-materialsAndSuppliersAccordion',
    '[id*="materials"]',
    '[data-testid*="materials"]',
    '[class*="composition"]',
    '.details-attributes-list',
  ]);
}

export class HmAdapter implements StoreAdapter {
  readonly id = 'hm';
  readonly displayName = 'H&M';

  matches(url: URL): boolean {
    return /(^|\.)hm\.com$/i.test(url.hostname);
  }

  findProductCards(root: Document | HTMLElement): ProductCardRef[] {
    const cards: ProductCardRef[] = [];
    const seen = new Set<HTMLElement>();

    const addCandidate = (el: HTMLElement, linkEl?: HTMLAnchorElement | null) => {
      if (seen.has(el) || !isLikelyProductCardElement(el)) return;
      const link =
        linkEl ??
        el.querySelector<HTMLAnchorElement>(
          'a[href*="productpage."], a.link, a[href]'
        );
      const url = link?.href || '';
      const productId = extractHmArticleCode(el, url);
      if (!productId || !url) return;

      seen.add(el);
      const badgeAnchor =
        el.querySelector<HTMLElement>(
          '.item-details, [class*="product-info"], [data-testid*="product-info"]'
        ) || el;

      cards.push({ productId, url, element: el, badgeAnchor });
    };

    const primaryNodes = root.querySelectorAll<HTMLElement>(
      'article.product-item, li.product-item, article[data-articlecode], li[data-articlecode]'
    );
    primaryNodes.forEach((el) => addCandidate(el));

    // Anchor fallback for H&M's newer React product grid
    if (cards.length === 0) {
      const links = root.querySelectorAll<HTMLAnchorElement>('a[href*="productpage."]');
      links.forEach((link) => {
        const container =
          link.closest<HTMLElement>(
            'article, li, [data-articlecode], [class*="product-card"], [class*="ProductCard"]'
          ) || link.parentElement;
        if (container) addCandidate(container, link);
      });
    }

    return cards;
  }

  async fetchComposition(card: ProductCardRef): Promise<GarmentComposition | null> {
    if (!card.url) return null;
    const html = await fetchHtmlSafe(card.url);
    if (!html) return null;
    return parseHmHtml(html, card.productId);
  }
}
