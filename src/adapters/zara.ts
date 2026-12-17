import { RateLimitError } from '../core/fetchQueue';
import {
  parseCompositionSections,
  parseCompositionText,
  type RawSectionInput,
} from '../core/parser';
import type { GarmentComposition, ProductCardRef } from '../core/types';
import type { StoreAdapter } from './types';

/**
 * Extract Zara's two-segment market/language prefix from a pathname, e.g.:
 *   "/us/en/woman-shirts-l1217.html" -> "/us/en"
 *   "/es/es/hombre-camisas-l737.html" -> "/es/es"
 */
export function extractZaraLocalePrefix(pathname: string): string {
  const match = /^\/([a-z]{2})\/([a-z]{2})(?:\/|$)/i.exec(pathname);
  if (match) {
    return `/${match[1].toLowerCase()}/${match[2].toLowerCase()}`;
  }
  return '/us/en';
}

/**
 * Extract a numeric product ID from a Zara card element or its product URL.
 */
export function extractZaraProductId(element: HTMLElement, productUrl: string): string | null {
  const attrId =
    element.getAttribute('data-productid') ||
    element.getAttribute('data-product-id') ||
    element.dataset.productid ||
    element.dataset.productId;
  if (attrId && /^\d+$/.test(attrId.trim())) {
    return attrId.trim();
  }

  // Zara product links often include ?v1=<productId>
  try {
    const parsed = new URL(productUrl, 'https://www.zara.com');
    const v1 = parsed.searchParams.get('v1');
    if (v1 && /^\d+$/.test(v1)) return v1;
  } catch {
    // Ignore malformed URLs
  }

  // Fallback to -p<digits>.html in URL path
  const pathMatch = /-p(\d+)\.html/i.exec(productUrl);
  if (pathMatch) return pathMatch[1];

  return null;
}

/**
 * Parse any of Zara's known JSON payload shapes for product composition:
 * 1. extra-detail?ajax=true array of sections:
 *    [{ sectionType: "materials", components: [{ datatype: "subtitle", text: { value: "OUTER SHELL" } }, { datatype: "paragraph", text: { value: "100% cotton" } }] }]
 * 2. Object containing `detailedComposition` ({ parts: [...] } or array of { part, lines })
 * 3. Object containing `parts` array with `{ description, components: [{ material, percentage }] }`
 */
export function parseZaraExtraDetailPayload(
  payload: unknown,
  productId: string
): GarmentComposition | null {
  const rawSections: RawSectionInput[] = [];

  // Shape 1: Array of extra-detail blocks
  if (Array.isArray(payload)) {
    for (const block of payload) {
      if (!block || typeof block !== 'object') continue;
      const record = block as Record<string, unknown>;
      const sectionType = String(record.sectionType ?? '').toLowerCase();
      if (sectionType && sectionType !== 'materials' && sectionType !== 'composition') {
        continue;
      }

      const components = Array.isArray(record.components) ? record.components : [];
      let currentLabel = 'OUTER SHELL';
      let currentLines: string[] = [];

      const flush = () => {
        if (currentLines.length > 0) {
          rawSections.push({ label: currentLabel, lines: currentLines });
          currentLines = [];
        }
      };

      for (const comp of components) {
        if (!comp || typeof comp !== 'object') continue;
        const c = comp as Record<string, unknown>;
        const datatype = String(c.datatype ?? '').toLowerCase();
        const textObj = c.text as Record<string, unknown> | string | undefined;
        const textVal =
          typeof textObj === 'string'
            ? textObj
            : typeof textObj?.value === 'string'
              ? textObj.value
              : '';

        if (!textVal.trim()) continue;

        if (datatype === 'subtitle' || datatype === 'title' || datatype === 'heading') {
          // Ignore top-level "COMPOSITION" heading if it has no fabric data
          const upper = textVal.trim().toUpperCase();
          if (upper === 'COMPOSITION' || upper === 'MATERIALS' || upper === 'COMPOSICIÓN') {
            continue;
          }
          flush();
          currentLabel = textVal.trim();
        } else if (/\d+\s*%/.test(textVal)) {
          currentLines.push(textVal.trim());
        }
      }
      flush();
    }
  }

  // Shape 2 & 3: Deep search for `detailedComposition` or structured `parts`
  if (rawSections.length === 0 && payload && typeof payload === 'object') {
    const foundSections = extractStructuredSectionsRecursive(payload, 0);
    rawSections.push(...foundSections);
  }

  if (rawSections.length === 0) {
    return null;
  }

  const parsed = parseCompositionSections(rawSections, 'zara', productId);
  return parsed.sections.length > 0 ? parsed : null;
}

function extractStructuredSectionsRecursive(
  node: unknown,
  depth: number
): RawSectionInput[] {
  if (depth > 8 || !node || typeof node !== 'object') return [];

  if (Array.isArray(node)) {
    const results: RawSectionInput[] = [];
    for (const item of node) {
      results.push(...extractStructuredSectionsRecursive(item, depth + 1));
    }
    return results;
  }

  const obj = node as Record<string, unknown>;
  const results: RawSectionInput[] = [];

  // Format A: { part: "OUTER SHELL", lines: ["100% cotton"] }
  if (typeof obj.part === 'string' && Array.isArray(obj.lines)) {
    const lines = obj.lines.filter((l): l is string => typeof l === 'string');
    if (lines.length > 0) {
      results.push({ label: obj.part, lines });
    }
  }

  // Format B: { description: "OUTER SHELL", components: [{ material: "cotton", percentage: "100%" }] }
  if (typeof obj.description === 'string' && Array.isArray(obj.components)) {
    const lines: string[] = [];
    for (const comp of obj.components) {
      if (!comp || typeof comp !== 'object') continue;
      const c = comp as Record<string, unknown>;
      if (typeof c.material === 'string' && c.percentage !== undefined) {
        const pct = String(c.percentage).includes('%')
          ? String(c.percentage)
          : `${c.percentage}%`;
        lines.push(`${pct} ${c.material}`);
      }
    }
    if (lines.length > 0) {
      results.push({ label: obj.description, lines });
    }
  }

  if (results.length > 0) return results;

  // Prioritize known composition keys first
  const priorityKeys = [
    'detailedComposition',
    'parts',
    'materials',
    'extra-detail',
    'detail',
    'product',
    'bundleProductSummaries',
  ];

  for (const key of priorityKeys) {
    if (key in obj) {
      const sub = extractStructuredSectionsRecursive(obj[key], depth + 1);
      if (sub.length > 0) return sub;
    }
  }

  return [];
}

/**
 * Fallback parser for a raw product HTML page if AJAX JSON endpoints are unavailable.
 */
export function parseZaraHtmlFallback(
  html: string,
  productId: string
): GarmentComposition | null {
  // 1. Look for embedded JSON snippet containing "detailedComposition"
  const jsonMatch = /"detailedComposition"\s*:\s*(\{[\s\S]{0,4000}?\}|\[[\s\S]{0,4000}?\])/.exec(
    html
  );
  if (jsonMatch) {
    try {
      const parsedJson = JSON.parse(jsonMatch[1]);
      const fromJson = parseZaraExtraDetailPayload({ detailedComposition: parsedJson }, productId);
      if (fromJson) return fromJson;
    } catch {
      // Fall through to plain-text extraction
    }
  }

  // 2. Parse HTML DOM and look for Zara's composition container text
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const container =
      doc.querySelector('.product-detail-extra-detail') ||
      doc.querySelector('[class*="composition"]') ||
      doc.querySelector('[data-qa-qualifier="product-detail-composition"]');

    const text = container?.textContent?.trim();
    if (text) {
      const parsed = parseCompositionText(text, 'zara', productId);
      if (parsed.sections.length > 0) return parsed;
    }
  }

  return null;
}

export class ZaraAdapter implements StoreAdapter {
  readonly id = 'zara';
  readonly displayName = 'Zara';

  matches(url: URL): boolean {
    return /(^|\.)zara\.com$/i.test(url.hostname);
  }

  findProductCards(root: Document | HTMLElement): ProductCardRef[] {
    const candidates = root.querySelectorAll<HTMLElement>(
      'li.product-grid-product, [data-productid].product-grid-product, article[data-productid]'
    );

    const cards: ProductCardRef[] = [];
    const seen = new Set<HTMLElement>();

    candidates.forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);

      const link = el.querySelector<HTMLAnchorElement>(
        'a.product-link, a.product-grid-product-info__name, a[href*="-p"], a[href*=".html"], a[href]'
      );
      const url = link?.href || '';
      const productId = extractZaraProductId(el, url);
      if (!productId) return;

      const badgeAnchor =
        el.querySelector<HTMLElement>('.product-grid-product-info__main-info') ||
        el.querySelector<HTMLElement>('.product-grid-product-info') ||
        el.querySelector<HTMLElement>('.product-grid-product__data') ||
        el;

      cards.push({
        productId,
        url,
        element: el,
        badgeAnchor,
      });
    });

    return cards;
  }

  async fetchComposition(card: ProductCardRef): Promise<GarmentComposition | null> {
    const localePrefix = extractZaraLocalePrefix(window.location.pathname);
    const origin = window.location.origin;

    // Strategy 1: Lightweight Zara extra-detail JSON endpoint
    const extraDetailUrl = `${origin}${localePrefix}/product/${card.productId}/extra-detail?ajax=true`;
    const fromExtraDetail = await this.tryFetchJson(extraDetailUrl, card.productId);
    if (fromExtraDetail) return fromExtraDetail;

    // Strategy 2: Product URL with ?ajax=true
    if (card.url) {
      const ajaxUrl = `${card.url}${card.url.includes('?') ? '&' : '?'}ajax=true`;
      const fromProductAjax = await this.tryFetchJson(ajaxUrl, card.productId);
      if (fromProductAjax) return fromProductAjax;

      // Strategy 3: HTML fallback
      const fromHtml = await this.tryFetchHtml(card.url, card.productId);
      if (fromHtml) return fromHtml;
    }

    return null;
  }

  private async tryFetchJson(
    url: string,
    productId: string
  ): Promise<GarmentComposition | null> {
    const res = await fetch(url, {
      credentials: 'include',
      headers: {
        Accept: 'application/json, text/plain, */*',
        'X-Requested-With': 'XMLHttpRequest',
      },
    });

    if (res.status === 429 || res.status === 403) {
      throw new RateLimitError(res.status, `Zara returned HTTP ${res.status}`);
    }
    if (!res.ok) return null;

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json')) {
      // Sometimes Zara returns JSON with text/plain or HTML fallback
      const text = await res.text();
      if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
        try {
          return parseZaraExtraDetailPayload(JSON.parse(text), productId);
        } catch {
          return null;
        }
      }
      return null;
    }

    try {
      const json = await res.json();
      return parseZaraExtraDetailPayload(json, productId);
    } catch {
      return null;
    }
  }

  private async tryFetchHtml(
    url: string,
    productId: string
  ): Promise<GarmentComposition | null> {
    const res = await fetch(url, { credentials: 'include' });
    if (res.status === 429 || res.status === 403) {
      throw new RateLimitError(res.status, `Zara returned HTTP ${res.status}`);
    }
    if (!res.ok) return null;

    const html = await res.text();
    return parseZaraHtmlFallback(html, productId);
  }
}
