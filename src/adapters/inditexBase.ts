import type { GarmentComposition, ProductCardRef } from '../core/types';
import {
  buildCompositionFromRawSections,
  extractCardMetadata,
  extractNextDataFromHtml,
  extractSectionsFromGenericJson,
  fetchHtmlSafe,
  fetchJsonSafe,
  isLikelyProductCardElement,
  parseCompositionFromHtml,
} from './shared';
import type { StoreAdapter } from './types';
import { parseZaraExtraDetailPayload } from './zara';

export interface InditexBrandConfig {
  id: string;
  displayName: string;
  hostnameRegex: RegExp;
}

export function extractInditexLocalePrefix(pathname: string): string {
  const twoSeg = /^\/([a-z]{2})\/([a-z]{2})(?:\/|$)/i.exec(pathname);
  if (twoSeg) {
    return `/${twoSeg[1].toLowerCase()}/${twoSeg[2].toLowerCase()}`;
  }
  const oneSeg = /^\/([a-z]{2})(?:\/|$)/i.exec(pathname);
  if (oneSeg) {
    return `/${oneSeg[1].toLowerCase()}`;
  }
  return '/us/en';
}

export function extractInditexProductId(
  element: HTMLElement,
  productUrl: string
): string | null {
  const attrId =
    element.getAttribute('data-productid') ||
    element.getAttribute('data-product-id') ||
    element.getAttribute('data-id') ||
    element.dataset.productid ||
    element.dataset.productId;
  if (attrId && /^\d{6,14}$/.test(attrId.trim())) {
    return attrId.trim();
  }

  try {
    const parsed = new URL(productUrl, 'https://example.com');
    const qId = parsed.searchParams.get('pelement') || parsed.searchParams.get('v1');
    if (qId && /^\d{6,14}$/.test(qId)) return qId;
  } catch {
    // Ignore malformed URLs
  }

  // Matches -l01234567, -p12345678.html, -c0p12345678.html, /p12345678
  const pMatch = /(?:[-/]p|c\d+p)(\d{6,14})(?:\.html|[/?#]|$)/i.exec(productUrl);
  if (pMatch) return pMatch[1];

  const lMatch = /-l(\d{6,14})(?:\.html|[/?#]|$)/i.exec(productUrl);
  if (lMatch) return lMatch[1];

  return null;
}

function detectInditexContext(): { storeId?: string; catalogId?: string; languageId?: string } {
  const win = window as unknown as Record<string, Record<string, unknown> | undefined>;
  const inditex = win.inditex;
  if (inditex) {
    return {
      storeId: inditex.iStoreId ? String(inditex.iStoreId) : undefined,
      catalogId: inditex.iCatalogId ? String(inditex.iCatalogId) : undefined,
      languageId: inditex.iLangId ? String(inditex.iLangId) : '-1',
    };
  }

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
      return { storeId: storeMatch[1], catalogId: catMatch?.[1], languageId: '-1' };
    }
  }
  return {};
}

export function parseInditexDetailPayload(
  payload: unknown,
  storeId: string,
  productId: string
): GarmentComposition | null {
  const zaraFormat = parseZaraExtraDetailPayload(payload, productId);
  if (zaraFormat) {
    return { ...zaraFormat, storeId };
  }

  const generic = extractSectionsFromGenericJson(payload);
  return buildCompositionFromRawSections(generic, storeId, productId);
}

/**
 * Reusable StoreAdapter base for Inditex Group brands (Pull&Bear, Bershka, Stradivarius, Massimo Dutti).
 */
export class InditexBrandAdapter implements StoreAdapter {
  readonly id: string;
  readonly displayName: string;
  private hostnameRegex: RegExp;

  constructor(config: InditexBrandConfig) {
    this.id = config.id;
    this.displayName = config.displayName;
    this.hostnameRegex = config.hostnameRegex;
  }

  matches(url: URL): boolean {
    return this.hostnameRegex.test(url.hostname);
  }

  findProductCards(root: Document | HTMLElement): ProductCardRef[] {
    const cards: ProductCardRef[] = [];
    const seen = new Set<HTMLElement>();

    const addCandidate = (el: HTMLElement, linkEl?: HTMLAnchorElement | null) => {
      if (seen.has(el) || !isLikelyProductCardElement(el)) return;
      const link =
        linkEl ??
        el.querySelector<HTMLAnchorElement>(
          'a[href*="-l"], a[href*="-p"], a[href*="c0p"], a[href*="pelement="], a[href]'
        );
      const url = link?.href || '';
      const productId = extractInditexProductId(el, url);
      if (!productId) return;

      seen.add(el);
      const badgeAnchor =
        el.querySelector<HTMLElement>(
          '.product-grid-product-info, [class*="product-info"], [class*="card-info"], [class*="product-detail"]'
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
      'li.product-grid-product, [data-productid], [data-product-id], article[class*="product"], li[class*="grid-product"], div[class*="grid-card"]'
    );
    primaryNodes.forEach((el) => addCandidate(el));

    if (cards.length === 0) {
      const links = root.querySelectorAll<HTMLAnchorElement>(
        'a[href*="-l0"], a[href*="-c0p"], a[href*="-p"], a[href*="pelement="]'
      );
      links.forEach((link) => {
        const container =
          link.closest<HTMLElement>(
            'li, article, [class*="product-card"], [class*="grid-card"], [class*="grid-item"]'
          ) || link.parentElement;
        if (container) addCandidate(container, link);
      });
    }

    return cards;
  }

  async fetchComposition(card: ProductCardRef): Promise<GarmentComposition | null> {
    const origin = window.location.origin;
    const localePrefix = extractInditexLocalePrefix(window.location.pathname);

    // Strategy 1: Inditex `itxrest` catalog detail JSON when storeId is present
    const ctx = detectInditexContext();
    if (ctx.storeId) {
      const catSeg = ctx.catalogId ? `/${ctx.catalogId}` : '';
      const itxUrl = `${origin}/itxrest/2/catalog/store/${ctx.storeId}${catSeg}/category/0/product/${card.productId}/detail?languageId=${ctx.languageId ?? '-1'}&appId=1`;
      const itxJson = await fetchJsonSafe(itxUrl);
      if (itxJson) {
        const parsed = parseInditexDetailPayload(itxJson, this.id, card.productId);
        if (parsed) return parsed;
      }
    }

    // Strategy 2: Inditex extra-detail?ajax=true
    const extraUrl = `${origin}${localePrefix}/product/${card.productId}/extra-detail?ajax=true`;
    const extraJson = await fetchJsonSafe(extraUrl);
    if (extraJson) {
      const parsed = parseInditexDetailPayload(extraJson, this.id, card.productId);
      if (parsed) return parsed;
    }

    // Strategy 3: Product URL ?ajax=true or HTML fallback
    if (card.url) {
      const ajaxUrl = `${card.url}${card.url.includes('?') ? '&' : '?'}ajax=true`;
      const ajaxJson = await fetchJsonSafe(ajaxUrl);
      if (ajaxJson) {
        const parsed = parseInditexDetailPayload(ajaxJson, this.id, card.productId);
        if (parsed) return parsed;
      }

      const html = await fetchHtmlSafe(card.url);
      if (html) {
        const nextData = extractNextDataFromHtml(html);
        if (nextData) {
          const parsed = parseInditexDetailPayload(nextData, this.id, card.productId);
          if (parsed) return parsed;
        }
        const fromHtml = parseCompositionFromHtml(html, this.id, card.productId, [
          '[class*="composition"]',
          '[data-testid*="composition"]',
          '[class*="materials"]',
          '.product-detail-extra-detail',
        ]);
        if (fromHtml) return fromHtml;
      }
    }

    return null;
  }
}
