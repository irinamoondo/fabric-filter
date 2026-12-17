import type { GarmentComposition, ProductCardRef } from '../core/types';

export interface StoreAdapter {
  /** Unique store identifier, e.g. "zara", "cos", "mango" */
  readonly id: string;
  /** Human-readable name displayed in the UI */
  readonly displayName: string;
  /** Return true if this adapter handles the current page URL */
  matches(url: URL): boolean;
  /** Discover all product cards currently rendered in the DOM */
  findProductCards(root: Document | HTMLElement): ProductCardRef[];
  /** Fetch and parse composition data for a single product card */
  fetchComposition(card: ProductCardRef): Promise<GarmentComposition | null>;
}
