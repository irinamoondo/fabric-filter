import type { GarmentComposition, ProductCardRef } from '../core/types';
import { parseHmHtml } from './hm';
import {
  buildCompositionFromRawSections,
  extractCardMetadata,
  extractNextDataFromHtml,
  extractSectionsFromGenericJson,
  fetchHtmlSafe,
  isLikelyProductCardElement,
  parseCompositionFromHtml,
} from './shared';
import type { StoreAdapter } from './types';

/**
 * Extract COS 10-digit article code from URLs like:
 *   https://www.cos.com/en_usd/women/womenswear/shirts/product.relaxed-linen-shirt-white.1234567001.html
 */
export function extractCosProductId(
  element: HTMLElement,
  productUrl: string
): string | null {
  const attr =
    element.getAttribute('data-articlecode') ||
    element.getAttribute('data-product-id') ||
    element.dataset.articlecode ||
    element.dataset.productId;
  if (attr && /^\d{7,12}$/.test(attr.trim())) {
    return attr.trim();
  }

  const dotMatch = /\.(\d{7,12})\.html/i.exec(productUrl);
  if (dotMatch) return dotMatch[1];

  const tailMatch = /[-_/](\d{7,12})(?:[/?#.]|$)/.exec(productUrl);
  if (tailMatch) return tailMatch[1];

  return null;
}

/**
 * Parse COS product HTML (H&M Group platform: __NEXT_DATA__, JSON-LD description, or DOM).
 */
export function parseCosHtml(
  html: string,
  productId: string
): GarmentComposition | null {
  // 1. COS shares H&M Group's __NEXT_DATA__ & compositions structures
  const hmParsed = parseHmHtml(html, productId);
  if (hmParsed) {
    return { ...hmParsed, storeId: 'cos' };
  }

  // 2. Generic __NEXT_DATA__ scan
  const nextData = extractNextDataFromHtml(html);
  if (nextData) {
    const sections = extractSectionsFromGenericJson(nextData);
    const parsed = buildCompositionFromRawSections(sections, 'cos', productId);
    if (parsed) return parsed;
  }

  // 3. JSON-LD description + COS DOM selectors
  return parseCompositionFromHtml(html, 'cos', productId, [
    '[data-testid="product-details"]',
    '[class*="composition"]',
    '[class*="product-description"]',
    '[id*="materials"]',
  ]);
}

export class CosAdapter implements StoreAdapter {
  readonly id = 'cos';
  readonly displayName = 'COS';

  matches(url: URL): boolean {
    return /(^|\.)cos\.com$/i.test(url.hostname);
  }

  findProductCards(root: Document | HTMLElement): ProductCardRef[] {
    const cards: ProductCardRef[] = [];
    const seen = new Set<HTMLElement>();

    const addCandidate = (el: HTMLElement, linkEl?: HTMLAnchorElement | null) => {
      if (seen.has(el) || !isLikelyProductCardElement(el)) return;
      const link =
        linkEl ??
        el.querySelector<HTMLAnchorElement>(
          'a[href*="/product."], a.product-card-link, a[href$=".html"], a[href]'
        );
      const url = link?.href || '';
      const productId = extractCosProductId(el, url);
      if (!productId || !url) return;

      seen.add(el);
      const badgeAnchor =
        el.querySelector<HTMLElement>(
          '[class*="product-info"], [class*="description"], [data-testid*="product-info"]'
        ) || el;

      cards.push({
        productId,
        url,
        element: el,
        badgeAnchor,
        metadata: extractCardMetadata(el, url),
      });
    };

    const primaryNodes = root.querySelectorAll<HTMLElement>(
      'article.product-card, div[data-testid="product-card"], div.o-product, article[data-articlecode]'
    );
    primaryNodes.forEach((el) => addCandidate(el));

    if (cards.length === 0) {
      const links = root.querySelectorAll<HTMLAnchorElement>('a[href*="/product."]');
      links.forEach((link) => {
        const container =
          link.closest<HTMLElement>(
            'article, li, [data-testid*="product"], [class*="product-card"], [class*="o-product"]'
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
    return parseCosHtml(html, card.productId);
  }
}
