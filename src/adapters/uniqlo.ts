import { parseCompositionText } from '../core/parser';
import type { GarmentComposition, ProductCardRef } from '../core/types';
import {
  buildCompositionFromRawSections,
  extractNextDataFromHtml,
  extractSectionsFromGenericJson,
  fetchHtmlSafe,
  fetchJsonSafe,
  isLikelyProductCardElement,
  parseCompositionFromHtml,
} from './shared';
import type { StoreAdapter } from './types';

export interface UniqloMarket {
  country: string;
  lang: string;
}

export interface UniqloProductRef {
  productId: string;
  priceGroup: string;
}

/**
 * Extract Uniqlo country and language from pathname, e.g.:
 *   "/us/en/women/tops" -> { country: "us", lang: "en" }
 *   "/es/es/products/E470067-000/00" -> { country: "es", lang: "es" }
 */
export function extractUniqloMarket(pathname: string): UniqloMarket {
  const match = /^\/([a-z]{2})\/([a-z]{2})(?:\/|$)/i.exec(pathname);
  if (match) {
    return {
      country: match[1].toLowerCase(),
      lang: match[2].toLowerCase(),
    };
  }
  return { country: 'us', lang: 'en' };
}

/**
 * Extract Uniqlo productId + priceGroup from URLs like:
 *   https://www.uniqlo.com/us/en/products/E470067-000/00?colorDisplayCode=09
 *   https://www.uniqlo.com/uk/en/product/supima-cotton-t-shirt-465185.html
 */
export function extractUniqloProductRef(productUrl: string): UniqloProductRef | null {
  const v5Match = /\/products\/(E\d+-\d+)(?:\/(\d{2}))?/i.exec(productUrl);
  if (v5Match) {
    return {
      productId: v5Match[1].toUpperCase(),
      priceGroup: v5Match[2] || '00',
    };
  }

  // Fallback for older regional URLs containing a 6-digit style code
  const legacyMatch = /-(\d{6})(?:\.html|[/?#]|$)/.exec(productUrl);
  if (legacyMatch) {
    return {
      productId: `E${legacyMatch[1]}-000`,
      priceGroup: '00',
    };
  }

  return null;
}

/**
 * Parse Uniqlo v5 Commerce API details payload into GarmentComposition.
 * Handles both `result.composition` (inline string like "Body: 100% Cotton/ Rib: 73% Cotton, 27% Polyester")
 * and `result.materialComposition` (structured array).
 */
export function parseUniqloApiPayload(
  payload: unknown,
  productId: string
): GarmentComposition | null {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const result = (root.result ?? root) as Record<string, unknown>;

  // Handle list-style response `{ result: { items: [...] } }`
  const target =
    Array.isArray(result.items) && result.items.length > 0
      ? (result.items[0] as Record<string, unknown>)
      : result;

  // Prefer structured `materialComposition` array if present
  if (Array.isArray(target.materialComposition) && target.materialComposition.length > 0) {
    const sections = extractSectionsFromGenericJson(target.materialComposition);
    const parsed = buildCompositionFromRawSections(sections, 'uniqlo', productId);
    if (parsed) return parsed;
  }

  // Primary v5 string field: `result.composition`
  if (typeof target.composition === 'string' && /\d+\s*%/.test(target.composition)) {
    const parsed = parseCompositionText(target.composition, 'uniqlo', productId);
    if (parsed.sections.length > 0) return parsed;
  }

  // Deep generic fallback
  const generic = extractSectionsFromGenericJson(payload);
  return buildCompositionFromRawSections(generic, 'uniqlo', productId);
}

export class UniqloAdapter implements StoreAdapter {
  readonly id = 'uniqlo';
  readonly displayName = 'Uniqlo';

  matches(url: URL): boolean {
    return /(^|\.)uniqlo\.com$/i.test(url.hostname);
  }

  findProductCards(root: Document | HTMLElement): ProductCardRef[] {
    const cards: ProductCardRef[] = [];
    const seen = new Set<HTMLElement>();

    const addCandidate = (el: HTMLElement, linkEl?: HTMLAnchorElement | null) => {
      if (seen.has(el) || !isLikelyProductCardElement(el)) return;
      const link =
        linkEl ??
        el.querySelector<HTMLAnchorElement>(
          'a[href*="/products/"], a[href*="/product/"], a[href]'
        );
      const url = link?.href || '';
      const ref = extractUniqloProductRef(url);
      if (!ref || !url) return;

      seen.add(el);
      const badgeAnchor =
        el.querySelector<HTMLElement>(
          '[class*="product-tile__info"], [class*="ProductCardInfo"], [data-test="product-card-description"], [class*="info"]'
        ) || el;

      cards.push({
        productId: `${ref.productId}/${ref.priceGroup}`,
        url,
        element: el,
        badgeAnchor,
      });
    };

    const primaryNodes = root.querySelectorAll<HTMLElement>(
      '[data-component="product-card"], .product-tile, article[class*="product"], div[class*="ProductCard"]'
    );
    primaryNodes.forEach((el) => addCandidate(el));

    // Anchor fallback (Uniqlo frequently hashes CSS class names via CSS-in-JS)
    if (cards.length === 0) {
      const links = root.querySelectorAll<HTMLAnchorElement>(
        'a[href*="/products/E"], a[href*="/product/"]'
      );
      links.forEach((link) => {
        const container =
          link.closest<HTMLElement>(
            'article, li, [class*="product-tile"], [class*="ProductCard"], [class*="fr-ec-product-tile"]'
          ) || link.parentElement;
        if (container) addCandidate(container, link);
      });
    }

    return cards;
  }

  async fetchComposition(card: ProductCardRef): Promise<GarmentComposition | null> {
    const origin = window.location.origin;
    const { country, lang } = extractUniqloMarket(window.location.pathname);
    const [productId, priceGroup = '00'] = card.productId.split('/');

    // Strategy 1: Uniqlo v5 Commerce API product details endpoint (fast JSON!)
    const detailsUrl = `${origin}/${country}/api/commerce/v5/${lang}/products/${productId}/price-groups/${priceGroup}/details?includeModelSize=false`;
    const detailsJson = await fetchJsonSafe(detailsUrl);
    if (detailsJson) {
      const parsed = parseUniqloApiPayload(detailsJson, card.productId);
      if (parsed) return parsed;
    }

    // Strategy 2: Uniqlo v5 products query fallback
    const queryUrl = `${origin}/${country}/api/commerce/v5/${lang}/products?productIds=${encodeURIComponent(productId)}`;
    const queryJson = await fetchJsonSafe(queryUrl);
    if (queryJson) {
      const parsed = parseUniqloApiPayload(queryJson, card.productId);
      if (parsed) return parsed;
    }

    // Strategy 3: Product HTML fallback
    if (card.url) {
      const html = await fetchHtmlSafe(card.url);
      if (html) {
        const nextData = extractNextDataFromHtml(html);
        if (nextData) {
          const parsed = parseUniqloApiPayload(nextData, card.productId);
          if (parsed) return parsed;
        }
        const fromHtml = parseCompositionFromHtml(html, this.id, card.productId, [
          '[data-test*="materials"]',
          '[class*="composition"]',
          '[class*="material"]',
        ]);
        if (fromHtml) return fromHtml;
      }
    }

    return null;
  }
}
