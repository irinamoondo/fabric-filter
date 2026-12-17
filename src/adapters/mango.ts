import { parseCompositionText } from '../core/parser';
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
 * Extract Mango product ID from URLs like:
 *   https://shop.mango.com/us/en/p/women/shirts/100-linen-shirt_77094032
 *   https://shop.mango.com/es/es/p/mujer/camisas/camisa-lino_67015921?c=01
 */
export function extractMangoProductId(
  element: HTMLElement,
  productUrl: string
): string | null {
  const attrId =
    element.getAttribute('data-product-id') ||
    element.getAttribute('data-garment-id') ||
    element.dataset.productId ||
    element.dataset.garmentId;
  if (attrId && /^[a-z0-9_-]{4,24}$/i.test(attrId.trim())) {
    return attrId.trim();
  }

  // Modern Mango URLs end with _<8-digit-id> before query string or .html
  const underscoreMatch = /_(\d{6,10})(?:\.html|[/?#]|$)/i.exec(productUrl);
  if (underscoreMatch) return underscoreMatch[1];

  // Legacy Mango URLs: /id_12345678 or /12345678.html
  const legacyMatch = /\/(\d{6,10})\.html/i.exec(productUrl);
  if (legacyMatch) return legacyMatch[1];

  return null;
}

/**
 * Parse Mango composition from product JSON (__NEXT_DATA__ or API payload) or RSC/HTML text.
 */
export function parseMangoHtmlOrJson(
  html: string,
  productId: string
): GarmentComposition | null {
  // 1. Next.js Pages Router __NEXT_DATA__
  const nextData = extractNextDataFromHtml(html);
  if (nextData) {
    const sections = extractSectionsFromGenericJson(nextData);
    const parsed = buildCompositionFromRawSections(sections, 'mango', productId);
    if (parsed) return parsed;
  }

  // 2. Next.js App Router RSC payload (self.__next_f.push)
  const rscText = extractNextRscText(html);
  if (rscText) {
    // Look for Mango's serialized composition JSON objects or strings
    const compJsonMatch =
      /"composition"\s*:\s*(\[[\s\S]{0,2500}?\]|\{[\s\S]{0,2500}?\}|"[^"]{4,600}")/i.exec(
        rscText
      );
    if (compJsonMatch) {
      try {
        const val = JSON.parse(compJsonMatch[1]);
        if (typeof val === 'string' && /\d+\s*%/.test(val)) {
          const parsed = parseCompositionText(val, 'mango', productId);
          if (parsed.sections.length > 0) return parsed;
        } else {
          const sections = extractSectionsFromGenericJson({ composition: val });
          const parsed = buildCompositionFromRawSections(sections, 'mango', productId);
          if (parsed) return parsed;
        }
      } catch {
        // Fall through to text regex
      }
    }

    // Fallback: look for plain composition sentence inside RSC text, e.g. "Composition: 100% linen. Lining: 100% cotton."
    const inlineMatch =
      /(?:Composition|Composici[oó]n|Outer shell|Exterior)\s*:\s*[^"\n]{4,300}%\s*[A-Za-zÀ-ÿ\s,.;:%-]{2,200}/i.exec(
        rscText
      );
    if (inlineMatch) {
      const parsed = parseCompositionText(inlineMatch[0], 'mango', productId);
      if (parsed.sections.length > 0) return parsed;
    }
  }

  // 3. DOM / JSON-LD fallback
  return parseCompositionFromHtml(html, 'mango', productId, [
    '[data-testid*="composition"]',
    '[class*="Composition"]',
    '[class*="composition"]',
    '[class*="materials"]',
    '[class*="garment-details"]',
  ]);
}

export class MangoAdapter implements StoreAdapter {
  readonly id = 'mango';
  readonly displayName = 'Mango';

  matches(url: URL): boolean {
    return /(^|\.)mango\.com$/i.test(url.hostname);
  }

  findProductCards(root: Document | HTMLElement): ProductCardRef[] {
    const cards: ProductCardRef[] = [];
    const seen = new Set<HTMLElement>();

    const addCandidate = (el: HTMLElement, linkEl?: HTMLAnchorElement | null) => {
      if (seen.has(el) || !isLikelyProductCardElement(el)) return;
      const link =
        linkEl ??
        el.querySelector<HTMLAnchorElement>(
          'a[href*="/p/"], a[href*="_"][href$=".html"], a[href]'
        );
      const url = link?.href || '';
      const productId = extractMangoProductId(el, url);
      if (!productId || !url) return;

      seen.add(el);
      const badgeAnchor =
        el.querySelector<HTMLElement>(
          '[class*="ProductInfo"], [class*="product-info"], [class*="productInfo"], [data-testid*="product-info"]'
        ) || el;

      cards.push({ productId, url, element: el, badgeAnchor });
    };

    const primaryNodes = root.querySelectorAll<HTMLElement>(
      '[data-testid="product-card"], [data-testid*="plp-product"], li[class*="ProductItem"], article[class*="product"]'
    );
    primaryNodes.forEach((el) => addCandidate(el));

    // Anchor fallback (very resilient to CSS module class name hashing on shop.mango.com)
    if (cards.length === 0) {
      const links = root.querySelectorAll<HTMLAnchorElement>('a[href*="/p/"]');
      links.forEach((link) => {
        const container =
          link.closest<HTMLElement>(
            'li, article, [data-testid*="product"], [class*="Product"], [class*="product"]'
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
    return parseMangoHtmlOrJson(html, card.productId);
  }
}
