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
import { parseZaraExtraDetailPayload } from './zara';

/**
 * Extract market/language path prefix from Massimo Dutti URLs, e.g. "/us/en", "/es/es", "/us"
 */
export function extractMassimoDuttiLocalePrefix(pathname: string): string {
  const twoSeg = /^\/([a-z]{2})\/([a-z]{2})(?:\/|$)/i.exec(pathname);
  if (twoSeg) {
    return `/${twoSeg[1].toLowerCase()}/${twoSeg[2].toLowerCase()}`;
  }
  const oneSeg = /^\/([a-z]{2})(?:\/|$)/i.exec(pathname);
  if (oneSeg) {
    return `/${oneSeg[1].toLowerCase()}`;
  }
  return '/us';
}

/**
 * Extract numeric product ID from a Massimo Dutti card or product URL:
 * - data-productid / data-product-id
 * - ?pelement=12345678
 * - -l01234567 or -p12345678.html
 */
export function extractMassimoDuttiProductId(
  element: HTMLElement,
  productUrl: string
): string | null {
  const attrId =
    element.getAttribute('data-productid') ||
    element.getAttribute('data-product-id') ||
    element.dataset.productid ||
    element.dataset.productId;
  if (attrId && /^\d+$/.test(attrId.trim())) {
    return attrId.trim();
  }

  try {
    const parsed = new URL(productUrl, 'https://www.massimodutti.com');
    const pelement = parsed.searchParams.get('pelement') || parsed.searchParams.get('v1');
    if (pelement && /^\d+$/.test(pelement)) return pelement;
  } catch {
    // Ignore malformed URLs
  }

  const pMatch = /-p(\d+)\.html/i.exec(productUrl);
  if (pMatch) return pMatch[1];

  const lMatch = /-l(\d{6,12})(?:[/?#.]|$)/i.exec(productUrl);
  if (lMatch) return lMatch[1];

  return null;
}

/**
 * Discover Inditex storeId / catalogId from inline page scripts or window state if available.
 */
function detectInditexStoreContext(): { storeId?: string; catalogId?: string; languageId?: string } {
  const win = window as unknown as Record<string, Record<string, unknown> | undefined>;
  const inditex = win.inditex;
  if (inditex) {
    return {
      storeId: inditex.iStoreId ? String(inditex.iStoreId) : undefined,
      catalogId: inditex.iCatalogId ? String(inditex.iCatalogId) : undefined,
      languageId: inditex.iLangId ? String(inditex.iLangId) : '-1',
    };
  }

  // Fallback: inspect inline scripts for /itxrest/2/catalog/store/<storeId>/<catalogId>
  const scripts = document.querySelectorAll('script:not([src])');
  for (const s of scripts) {
    const text = s.textContent || '';
    const match = /\/itxrest\/\d+\/catalog\/store\/(\d+)\/(\d+)/.exec(text);
    if (match) {
      return { storeId: match[1], catalogId: match[2], languageId: '-1' };
    }
    const storeMatch = /["']?iStoreId["']?\s*[:=]\s*["']?(\d+)/.exec(text);
    const catMatch = /["']?iCatalogId["']?\s*[:=]\s*["']?(\d+)/.exec(text);
    if (storeMatch) {
      return {
        storeId: storeMatch[1],
        catalogId: catMatch?.[1],
        languageId: '-1',
      };
    }
  }
  return {};
}

/**
 * Parse Massimo Dutti / Inditex product detail JSON payloads into GarmentComposition.
 */
export function parseMassimoDuttiPayload(
  payload: unknown,
  productId: string
): GarmentComposition | null {
  // Inditex shares Zara's extra-detail & detailedComposition structures
  const zaraFormat = parseZaraExtraDetailPayload(payload, productId);
  if (zaraFormat) {
    return { ...zaraFormat, storeId: 'massimo-dutti' };
  }

  const generic = extractSectionsFromGenericJson(payload);
  return buildCompositionFromRawSections(generic, 'massimo-dutti', productId);
}

export class MassimoDuttiAdapter implements StoreAdapter {
  readonly id = 'massimo-dutti';
  readonly displayName = 'Massimo Dutti';

  matches(url: URL): boolean {
    return /(^|\.)massimodutti\.com$/i.test(url.hostname);
  }

  findProductCards(root: Document | HTMLElement): ProductCardRef[] {
    const cards: ProductCardRef[] = [];
    const seen = new Set<HTMLElement>();

    const primaryNodes = root.querySelectorAll<HTMLElement>(
      'li.product-grid-product, [data-productid], product-view, li.grid-product, article[class*="product"]'
    );

    const addCandidate = (el: HTMLElement, linkEl?: HTMLAnchorElement | null) => {
      if (seen.has(el) || !isLikelyProductCardElement(el)) return;
      const link =
        linkEl ??
        el.querySelector<HTMLAnchorElement>(
          'a[href*="-l"], a[href*="-p"], a[href*="pelement="], a[href]'
        );
      const url = link?.href || '';
      const productId = extractMassimoDuttiProductId(el, url);
      if (!productId) return;

      seen.add(el);
      const badgeAnchor =
        el.querySelector<HTMLElement>(
          '.card9-info, .product-grid-product-info, [class*="product-info"], [class*="card-info"]'
        ) || el;

      cards.push({ productId, url, element: el, badgeAnchor });
    };

    primaryNodes.forEach((el) => addCandidate(el));

    // Anchor-based discovery fallback for Angular/custom web-component layouts
    if (cards.length === 0) {
      const links = root.querySelectorAll<HTMLAnchorElement>(
        'a[href*="-l0"], a[href*="-l1"], a[href*="pelement="], a[href*="-p"]'
      );
      links.forEach((link) => {
        const container =
          link.closest<HTMLElement>(
            'li, article, [class*="product-card"], [class*="grid-item"], [class*="card9"]'
          ) || link.parentElement;
        if (container) addCandidate(container, link);
      });
    }

    return cards;
  }

  async fetchComposition(card: ProductCardRef): Promise<GarmentComposition | null> {
    const origin = window.location.origin;
    const localePrefix = extractMassimoDuttiLocalePrefix(window.location.pathname);

    // Strategy 1: Inditex `itxrest` catalog detail endpoint when store context is detected
    const ctx = detectInditexStoreContext();
    if (ctx.storeId) {
      const catalogSegment = ctx.catalogId ? `/${ctx.catalogId}` : '';
      const itxUrl = `${origin}/itxrest/2/catalog/store/${ctx.storeId}${catalogSegment}/category/0/product/${card.productId}/detail?languageId=${ctx.languageId ?? '-1'}&appId=1`;
      const itxJson = await fetchJsonSafe(itxUrl);
      if (itxJson) {
        const parsed = parseMassimoDuttiPayload(itxJson, card.productId);
        if (parsed) return parsed;
      }
    }

    // Strategy 2: Inditex localized extra-detail?ajax=true endpoint
    const extraUrl = `${origin}${localePrefix}/product/${card.productId}/extra-detail?ajax=true`;
    const extraJson = await fetchJsonSafe(extraUrl);
    if (extraJson) {
      const parsed = parseMassimoDuttiPayload(extraJson, card.productId);
      if (parsed) return parsed;
    }

    // Strategy 3: Product URL with ?ajax=true or full HTML fallback
    if (card.url) {
      const ajaxUrl = `${card.url}${card.url.includes('?') ? '&' : '?'}ajax=true`;
      const ajaxJson = await fetchJsonSafe(ajaxUrl);
      if (ajaxJson) {
        const parsed = parseMassimoDuttiPayload(ajaxJson, card.productId);
        if (parsed) return parsed;
      }

      const html = await fetchHtmlSafe(card.url);
      if (html) {
        const nextData = extractNextDataFromHtml(html);
        if (nextData) {
          const parsed = parseMassimoDuttiPayload(nextData, card.productId);
          if (parsed) return parsed;
        }
        const fromHtml = parseCompositionFromHtml(html, this.id, card.productId, [
          '[class*="composition"]',
          '[data-testid*="composition"]',
          '.product-detail-extra-detail',
          '[class*="materials"]',
        ]);
        if (fromHtml) return fromHtml;
      }
    }

    return null;
  }
}
