import { classifyFiber, classifySectionRole } from './taxonomy';
import type { FiberComponent, GarmentComposition, GarmentSection } from './types';

export interface RawSectionInput {
  label?: string;
  lines: string[];
}

/**
 * Clean boilerplate disclaimers that sometimes appear inside fiber lines.
 */
function sanitizeLine(line: string): string {
  return line
    .replace(/\(excluding[^)]*\)/gi, '')
    .replace(/\bexclusive of decoration\b/gi, '')
    .replace(/\bexcepto adornos\b/gi, '')
    .replace(/[•·|]/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extract (percent, rawFiberName) pairs from a single composition string such as:
 *   "70% cotton, 30% linen"
 *   "100% RCS certified recycled polyester"
 *   "cotton 80% / polyamide 20%"
 */
export function parseFibersFromLine(line: string): FiberComponent[] {
  const cleaned = sanitizeLine(line);
  if (!cleaned) return [];

  const components: FiberComponent[] = [];

  // Pattern A (most common on Zara & European sites): "70% cotton", "98.5 % organic cotton"
  const pctFirstRegex = /(\d{1,3}(?:[.,]\d+)?)\s*%\s*([^,;\n\r\d%]+)/g;
  let match: RegExpExecArray | null;
  while ((match = pctFirstRegex.exec(cleaned)) !== null) {
    const percent = parseFloat(match[1].replace(',', '.'));
    const rawName = match[2].replace(/^[-:/\s]+|[-:/\s]+$/g, '').trim();
    if (!Number.isFinite(percent) || percent <= 0 || percent > 100 || !rawName) {
      continue;
    }
    const classified = classifyFiber(rawName);
    components.push({
      fiber: classified.fiber,
      displayName: classified.displayName,
      rawName,
      category: classified.category,
      percent,
    });
  }

  // Pattern B fallback: "Cotton 70%, Linen 30%"
  if (components.length === 0) {
    const nameFirstRegex = /([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s-]{1,40}?)\s+(\d{1,3}(?:[.,]\d+)?)\s*%/g;
    while ((match = nameFirstRegex.exec(cleaned)) !== null) {
      const rawName = match[1].replace(/^[-:/\s]+|[-:/\s]+$/g, '').trim();
      const percent = parseFloat(match[2].replace(',', '.'));
      if (!Number.isFinite(percent) || percent <= 0 || percent > 100 || !rawName) {
        continue;
      }
      const classified = classifyFiber(rawName);
      components.push({
        fiber: classified.fiber,
        displayName: classified.displayName,
        rawName,
        category: classified.category,
        percent,
      });
    }
  }

  return components;
}

/**
 * Merge duplicate canonical fibers inside the same section (e.g. 60% cotton + 40% recycled cotton -> 100% cotton)
 * and sort descending by percentage.
 */
function mergeSectionFibers(fibers: FiberComponent[]): FiberComponent[] {
  const byKey = new Map<string, FiberComponent>();
  for (const item of fibers) {
    const existing = byKey.get(item.fiber);
    if (existing) {
      existing.percent = Math.min(100, Math.round((existing.percent + item.percent) * 10) / 10);
    } else {
      byKey.set(item.fiber, { ...item });
    }
  }
  return Array.from(byKey.values()).sort((a, b) => b.percent - a.percent);
}

/**
 * Parse structured sections (e.g. from Zara's extra-detail JSON) into a normalized GarmentComposition.
 */
export function parseCompositionSections(
  rawSections: RawSectionInput[],
  storeId: string,
  productId: string,
  rawText?: string
): GarmentComposition {
  const sections: GarmentSection[] = [];

  for (const raw of rawSections) {
    const label = (raw.label ?? '').trim() || 'OUTER SHELL';
    const parsedFibers: FiberComponent[] = [];

    for (const line of raw.lines) {
      parsedFibers.push(...parseFibersFromLine(line));
    }

    const merged = mergeSectionFibers(parsedFibers);
    if (merged.length > 0) {
      sections.push({
        rawLabel: label,
        role: classifySectionRole(label),
        fibers: merged,
      });
    }
  }

  return {
    storeId,
    productId,
    sections,
    rawText,
    fetchedAt: Date.now(),
  };
}

const SECTION_KEYWORDS =
  '(?:outer\\s*shell|outer|shell|exterior|ext[eé]rieur|main\\s*fabric|tejido\\s*principal|tissu\\s*principal|tecido\\s*principal|oberstoff|pocket\\s*lining|sleeve\\s*lining|body\\s*lining|forro\\s+de\\s+bolsillos?|forro\\s+dos\\s+bolsos?|doublure\\s+poches?|lining|forro|doublure|futter|fodera|filling|relleno|padding|wadding|garnissage|rembourrage|enchimento|secondary\\s*fabric|tejido\\s*secundario|tissu\\s*secondaire|tecido\\s*secund[aá]rio|details?|detalles?|detalhes?|trim|trimmings?|embroidery|bordado|broderie|ribbing|rib|bord[-\\s]?c[oô]te|body|cuerpo|corps|corpo|upper|sole|suela|semelle|sola|insole|plantilla|palmilha|coating|base\\s*fabric|composition|composici[oó]n|composi[cç][aã]o)';

const SECTION_HEADER_LINE_REGEX = new RegExp(
  `^(${SECTION_KEYWORDS})\\s*:?\\s*(.*)$`,
  'i'
);

/**
 * Split inline multi-section strings like Uniqlo's:
 *   "Shell: 100% Nylon/ Filling: 90% Down, 10% Feathers/ Lining: 100% Nylon"
 * or Mango's:
 *   "Composition: 100% cotton. Lining: 100% viscose."
 * into separate lines so each section is classified accurately.
 */
function expandInlineSections(rawText: string): string {
  const inlineBoundary = new RegExp(
    `(?:\\s*[/;•|]\\s*|\\.\\s+)(?=${SECTION_KEYWORDS}\\s*:)`,
    'gi'
  );
  return rawText.replace(inlineBoundary, '\n');
}

/**
 * Parse a flat multi-line text block (e.g. scraped from HTML fallback or Uniqlo's
 * inline composition string) into structured sections.
 */
export function parseCompositionText(
  rawText: string,
  storeId: string,
  productId: string
): GarmentComposition {
  const expanded = expandInlineSections(rawText);
  const lines = expanded
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const grouped: RawSectionInput[] = [];
  let current: RawSectionInput = { label: 'OUTER SHELL', lines: [] };

  for (const line of lines) {
    const headerMatch = SECTION_HEADER_LINE_REGEX.exec(line);
    if (headerMatch) {
      if (current.lines.length > 0) {
        grouped.push(current);
      }
      current = {
        label: headerMatch[1].trim(),
        lines: headerMatch[2].trim() ? [headerMatch[2].trim()] : [],
      };
    } else if (/\d+\s*%/.test(line)) {
      current.lines.push(line);
    }
  }

  if (current.lines.length > 0) {
    grouped.push(current);
  }

  return parseCompositionSections(grouped, storeId, productId, rawText);
}
