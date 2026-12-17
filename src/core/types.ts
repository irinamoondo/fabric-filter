export type FiberCategory = 'natural' | 'semi_synthetic' | 'synthetic' | 'unknown';

export type GarmentPartRole =
  | 'outer'
  | 'lining'
  | 'filling'
  | 'secondary'
  | 'trim'
  | 'unknown';

export interface FiberComponent {
  /** Canonical English fiber key, e.g. "cotton", "polyester", "viscose" */
  fiber: string;
  /** Human-friendly display name, e.g. "Cotton", "Polyester" */
  displayName: string;
  /** Original matched label from the site */
  rawName: string;
  category: FiberCategory;
  /** Percentage from 0 to 100 */
  percent: number;
}

export interface GarmentSection {
  rawLabel: string;
  role: GarmentPartRole;
  fibers: FiberComponent[];
}

export interface GarmentComposition {
  storeId: string;
  productId: string;
  sections: GarmentSection[];
  rawText?: string;
  fetchedAt: number;
}

export type FilterDisplayMode = 'dim' | 'hide';
export type SupportedLanguage = 'en' | 'es' | 'fr' | 'pt';
export type LanguagePreference = 'auto' | SupportedLanguage;

export interface FilterConfig {
  enabled: boolean;
  language: LanguagePreference;
  allowedCategories: {
    natural: boolean;
    semi_synthetic: boolean;
    synthetic: boolean;
  };
  /** Minimum total percentage of allowed fibers required (0–100) */
  minAllowedPercent: number;
  /** Allow up to this % of elastane/spandex even if synthetic is unchecked */
  maxElastanePercent: number;
  /** If true, evaluate outer shell only and ignore lining/filling/trim */
  outerShellOnly: boolean;
  /** If non-empty, evaluated sections must contain at least one of these canonical fibers */
  includeFibers: string[];
  /** Evaluated sections must not contain any of these canonical fibers */
  excludeFibers: string[];
  displayMode: FilterDisplayMode;
  /** Keep products visible when composition could not be parsed */
  showUnknown: boolean;
}

export interface FilterResult {
  matches: boolean;
  status: 'match' | 'rejected' | 'unknown';
  /** Short badge label, e.g. "100% Linen" or "70% Wool · 30% Poly" */
  summary: string;
  /** Optional secondary note, e.g. "Polyester lining" */
  liningNote?: string;
  dominantCategory: FiberCategory;
  reason: string;
}

export type ProductGender = 'women' | 'men' | 'kids' | 'unisex';

export interface ProductCardMetadata {
  title?: string;
  price?: number;
  currency?: string;
  imageUrl?: string;
  category?: string;
  gender?: ProductGender;
  color?: string;
}

export interface ProductCardRef {
  productId: string;
  url: string;
  element: HTMLElement;
  /** Optional element inside card where the badge should be attached */
  badgeAnchor?: HTMLElement | null;
  /** Lightweight metadata scraped directly from the product grid card */
  metadata?: ProductCardMetadata;
}

export const DEFAULT_FILTER_CONFIG: FilterConfig = {
  enabled: true,
  language: 'auto',
  allowedCategories: {
    natural: true,
    semi_synthetic: true,
    synthetic: false,
  },
  minAllowedPercent: 100,
  maxElastanePercent: 5,
  outerShellOnly: true,
  includeFibers: [],
  excludeFibers: [],
  displayMode: 'dim',
  showUnknown: true,
};
