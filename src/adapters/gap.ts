import { parseCompositionText } from '../core/parser';
import type { GarmentComposition, ProductCardRef } from '../core/types';
import {
  buildCompositionFromRawSections,
  extractCardMetadata,
  extractNextDataFromHtml,
  extractNextRscText,
  extractSectionsFromGenericJson,
  fetchHtmlSafe,
  isLikelyProductCardElement,
  parseCompositionFromHtml,
} from './shared';
import type { StoreAdapter } from './types';

/**
 * Extract Gap / Banana Republic PID from URLs like:
 *   https://www.gap.com/browse/product.do?pid=555123002
 *   https://bananarepublic.gap.com/browse/product.do?pid=812345001
 */
export function extractGapPid(
  element: HTMLElement,
  productUrl: string
): string | null {
  const attr =
    element.getAttribute('data-pid') ||
    element.getAttribute('data-style-id') ||
    element.dataset.pid ||
    element.dataset.styleId;
  if (attr && /^\d{5,12}$/.test(attr.trim())) {
    return attr.trim();
  }

  try {
    const parsed = new URL(productUrl, 'https://www.gap.com');
    const pid = parsed.searchParams.get('pid');
    if (pid && /^\d{5,12}$/.test(pid)) return pid;
  } catch {
    // Ignore malformed URLs
  }

  const fallback = /pid=(\d{5,12})/i.exec(productUrl);
  if (fallback) return fallback[1];

  return null;
}

/**
 * Parse Gap / Banana Republic product page HTML (embedded state, fabricComposition JSON, JSON-LD, or DOM).
 */
export function parseGapHtml(
  html: string,
  storeId: string,
  pid: string
): GarmentComposition | null {
  // 1. Check __NEXT_DATA__ if present
  const nextData = extractNextDataFromHtml(html);
  if (nextData) {
    const sections = extractSectionsFromGenericJson(nextData);
    const parsed = buildCompositionFromRawSections(sections, storeId, pid);
    if (parsed) return parsed;
  }

  // 2. Look for Gap Inc.'s inline JSON fields (`fabricComposition`, `fabricContent`, `fabricAndCare`)
  const rsc = extractNextRscText(html);
  const searchSpace = rsc ? `${rsc}\n${html}` : html;
  const fieldMatch =
    /"(?:fabricComposition|fabricContent|composition|fabric)"\s*:\s*"([^"]{4,400}%\s*[^"]{2,200})"/i.exec(
      searchSpace
    );
  if (fieldMatch) {
    try {
      const decoded = JSON.parse(`"${fieldMatch[1]}"`);
      const parsed = parseCompositionText(decoded, storeId, pid);
      if (parsed.sections.length > 0) return parsed;
    } catch {
      const parsed = parseCompositionText(fieldMatch[1], storeId, pid);
      if (parsed.sections.length > 0) return parsed;
    }
  }

  // 3. Look for Gap's bulleted fabric & care list arrays in inline JSON: ["100% Cotton.", "Machine wash."]
  const bulletMatch = /"fabricAndCare"\s*:\s*(\[[\s\S]{0,1200}?\])/i.exec(searchSpace);
  if (bulletMatch) {
    try {
      const bullets = JSON.parse(bulletMatch[1]) as unknown[];
      const text = bullets.filter((b): b is string => typeof b === 'string').join('\n');
      if (/\d+\s*%/.test(text)) {
        const parsed = parseCompositionText(text, storeId, pid);
        if (parsed.sections.length > 0) return parsed;
      }
    } catch {
      // Fall through to DOM
    }
  }

  // 4. JSON-LD description & DOM fallback
  return parseCompositionFromHtml(html, storeId, pid, [
    '[data-testid*="fabric"]',
    '[class*="fabric"]',
    '[class*="product-details"]',
    '[id*="fabric"]',
    '.product-information-item__list',
  ]);
}

class GapIncBaseAdapter implements StoreAdapter {
  readonly id: string;
  readonly displayName: string;
  private hostMatcher: (hostname: string) => boolean;

  constructor(
    id: string,
    displayName: string,
    hostMatcher: (hostname: string) => boolean
  ) {
    this.id = id;
    this.displayName = displayName;
    this.hostMatcher = hostMatcher;
  }

  matches(url: URL): boolean {
    return this.hostMatcher(url.hostname.toLowerCase());
  }

  findProductCards(root: Document | HTMLElement): ProductCardRef[] {
    const cards: ProductCardRef[] = [];
    const seen = new Set<HTMLElement>();

    const addCandidate = (el: HTMLElement, linkEl?: HTMLAnchorElement | null) => {
      if (seen.has(el) || !isLikelyProductCardElement(el)) return;
      const link =
        linkEl ??
        el.querySelector<HTMLAnchorElement>(
          'a[href*="product.do?pid="], a[href*="pid="], a[href]'
        );
      const url = link?.href || '';
      const productId = extractGapPid(el, url);
      if (!productId || !url) return;

      seen.add(el);
      const badgeAnchor =
        el.querySelector<HTMLElement>(
          '.product-card__info, .cat_product-details, [class*="product-card-info"], [class*="product-info"]'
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
      '.product-card, [data-testid="product-card"], div.cat_product-card, article[data-pid]'
    );
    primaryNodes.forEach((el) => addCandidate(el));

    if (cards.length === 0) {
      const links = root.querySelectorAll<HTMLAnchorElement>('a[href*="pid="]');
      links.forEach((link) => {
        const container =
          link.closest<HTMLElement>(
            'article, li, [class*="product-card"], [class*="cat_product"]'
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
    return parseGapHtml(html, this.id, card.productId);
  }
}

export class BananaRepublicAdapter extends GapIncBaseAdapter {
  constructor() {
    super(
      'banana-republic',
      'Banana Republic',
      (host) => /(^|\.)bananarepublic\.gap\.com$/i.test(host) || /(^|\.)bananarepublic\./i.test(host)
    );
  }
}

export class GapAdapter extends GapIncBaseAdapter {
  constructor() {
    super(
      'gap',
      'Gap',
      (host) =>
        /(^|\.)gap\.(com|eu|co\.uk)$/i.test(host) &&
        !host.includes('bananarepublic') &&
        !host.includes('oldnavy') &&
        !host.includes('athleta')
    );
  }
}
