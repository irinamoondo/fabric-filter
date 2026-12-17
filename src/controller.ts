import type { StoreAdapter } from './adapters/types';
import {
  CompositionCache,
  loadFilterConfig,
  saveFilterConfig,
} from './core/cache';
import { FetchQueue } from './core/fetchQueue';
import { evaluateGarment } from './core/filterEngine';
import type {
  FilterConfig,
  GarmentComposition,
  ProductCardRef,
} from './core/types';
import { FilterPanel } from './ui/FilterPanel';
import {
  applyCardEvaluation,
  ensurePageStylesInjected,
  renderCardLoading,
} from './ui/ProductOverlay';

interface TrackedCard {
  ref: ProductCardRef;
  composition: GarmentComposition | null;
  loaded: boolean;
}

export class FabricFilterController {
  private adapter: StoreAdapter;
  private cache: CompositionCache;
  private queue: FetchQueue;
  private config: FilterConfig;
  private panel: FilterPanel;

  private trackedByElement = new Map<HTMLElement, TrackedCard>();
  private intersectionObserver: IntersectionObserver | null = null;
  private mutationObserver: MutationObserver | null = null;
  private rescanTimer: number | null = null;
  private panelMounted = false;

  constructor(adapter: StoreAdapter) {
    this.adapter = adapter;
    this.cache = new CompositionCache();
    this.queue = new FetchQueue({
      concurrency: 2,
      minDelayMs: 250,
      maxDelayMs: 500,
    });
    this.config = loadFilterConfig();

    this.panel = new FilterPanel(
      this.config,
      this.adapter.displayName,
      (nextConfig) => {
        this.config = nextConfig;
        saveFilterConfig(nextConfig);
        this.reevaluateAll();
      },
      async () => {
        await this.cache.clear();
        this.trackedByElement.clear();
        this.scanDom();
      }
    );
  }

  start(): void {
    ensurePageStylesInjected();

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const tracked = this.trackedByElement.get(entry.target as HTMLElement);
          if (tracked && !tracked.loaded) {
            void this.loadCardComposition(tracked, 10);
          }
        }
      },
      { rootMargin: '400px 0px 600px 0px' }
    );

    this.mutationObserver = new MutationObserver(() => {
      this.scheduleRescan();
    });
    this.mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Keyboard shortcut: Alt+F toggles panel collapse
    window.addEventListener('keydown', (e) => {
      if (e.altKey && e.key.toLowerCase() === 'f' && this.panelMounted) {
        e.preventDefault();
        this.panel.toggleCollapse();
      }
    });

    this.installSpaHooks();
    this.scanDom();
  }

  private scheduleRescan(): void {
    if (this.rescanTimer !== null) return;
    this.rescanTimer = window.setTimeout(() => {
      this.rescanTimer = null;
      this.scanDom();
    }, 250);
  }

  private installSpaHooks(): void {
    const onUrlChange = () => this.scheduleRescan();
    window.addEventListener('popstate', onUrlChange);

    const origPushState = history.pushState.bind(history);
    history.pushState = (...args) => {
      origPushState(...args);
      onUrlChange();
    };

    const origReplaceState = history.replaceState.bind(history);
    history.replaceState = (...args) => {
      origReplaceState(...args);
      onUrlChange();
    };
  }

  private scanDom(): void {
    // Prune detached elements from previous SPA pages
    for (const [el] of this.trackedByElement) {
      if (!document.contains(el)) {
        this.intersectionObserver?.unobserve(el);
        this.trackedByElement.delete(el);
      }
    }

    const cards = this.adapter.findProductCards(document);
    for (const card of cards) {
      if (this.trackedByElement.has(card.element)) continue;

      const tracked: TrackedCard = {
        ref: card,
        composition: null,
        loaded: false,
      };
      this.trackedByElement.set(card.element, tracked);
      renderCardLoading(card, this.config);
      this.intersectionObserver?.observe(card.element);
    }

    // Only show the floating panel on pages that actually have a product grid
    const hasGrid = this.trackedByElement.size > 0;
    if (hasGrid && !this.panelMounted) {
      this.panel.mount();
      this.panelMounted = true;
    } else if (!hasGrid && this.panelMounted) {
      this.panel.unmount();
      this.panelMounted = false;
    }

    this.updateStats();
  }

  private async loadCardComposition(
    tracked: TrackedCard,
    priority: number
  ): Promise<void> {
    const { productId } = tracked.ref;

    // 1. Check local IndexedDB cache first (instant!)
    const cached = await this.cache.get(this.adapter.id, productId);
    if (cached) {
      tracked.composition = cached;
      tracked.loaded = true;
      this.evaluateSingle(tracked);
      this.updateStats();
      return;
    }

    // 2. Fetch via rate-limited, viewport-prioritized queue
    try {
      const fetchPromise = this.queue.enqueue(
        `${this.adapter.id}:${productId}`,
        () => this.adapter.fetchComposition(tracked.ref),
        priority
      );
      this.updateStats();
      const composition = await fetchPromise;

      tracked.composition = composition;
      tracked.loaded = true;

      if (composition && composition.sections.length > 0) {
        await this.cache.set(composition);
      }

      this.evaluateSingle(tracked);
    } catch {
      tracked.loaded = true;
      tracked.composition = null;
      this.evaluateSingle(tracked);
    } finally {
      this.updateStats();
    }
  }

  private evaluateSingle(tracked: TrackedCard): void {
    const result = evaluateGarment(tracked.composition, this.config);
    applyCardEvaluation(tracked.ref, tracked.composition, result, this.config);
  }

  private reevaluateAll(): void {
    for (const tracked of this.trackedByElement.values()) {
      if (!tracked.loaded) continue;
      this.evaluateSingle(tracked);
    }
    this.updateStats();
  }

  private updateStats(): void {
    let checked = 0;
    let matched = 0;
    let rejected = 0;

    for (const tracked of this.trackedByElement.values()) {
      if (!tracked.loaded) continue;
      checked += 1;
      const res = evaluateGarment(tracked.composition, this.config);
      if (res.matches) matched += 1;
      else rejected += 1;
    }

    this.panel.updateStats({
      checked,
      matched,
      rejected,
      inFlight: this.queue.getQueueDepth(),
    });
  }
}
