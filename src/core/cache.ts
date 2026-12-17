import { DEFAULT_FILTER_CONFIG, type FilterConfig, type GarmentComposition } from './types';

const DB_NAME = 'fabric-filter-cache';
const DB_VERSION = 1;
const STORE_NAME = 'compositions';
const CONFIG_STORAGE_KEY = 'fabric-filter:config:v1';
const DEFAULT_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

interface CacheRecord {
  key: string;
  composition: GarmentComposition;
  expiresAt: number;
}

export class CompositionCache {
  private memory = new Map<string, CacheRecord>();
  private dbPromise: Promise<IDBDatabase | null> | null = null;
  private ttlMs: number;

  constructor(ttlMs = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs;
  }

  private makeKey(storeId: string, productId: string): string {
    return `${storeId}:${productId}`;
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;
    if (typeof indexedDB === 'undefined') {
      this.dbPromise = Promise.resolve(null);
      return this.dbPromise;
    }

    this.dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  async get(storeId: string, productId: string): Promise<GarmentComposition | null> {
    const key = this.makeKey(storeId, productId);
    const now = Date.now();

    const mem = this.memory.get(key);
    if (mem) {
      if (mem.expiresAt > now) return mem.composition;
      this.memory.delete(key);
    }

    const db = await this.openDb();
    if (!db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          const rec = req.result as CacheRecord | undefined;
          if (rec && rec.expiresAt > now) {
            this.memory.set(key, rec);
            resolve(rec.composition);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async set(composition: GarmentComposition): Promise<void> {
    const key = this.makeKey(composition.storeId, composition.productId);
    const record: CacheRecord = {
      key,
      composition,
      expiresAt: Date.now() + this.ttlMs,
    };

    this.memory.set(key, record);

    const db = await this.openDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async clear(): Promise<void> {
    this.memory.clear();
    const db = await this.openDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

export function loadFilterConfig(): FilterConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FILTER_CONFIG };
    const parsed = JSON.parse(raw) as Partial<FilterConfig>;
    return {
      ...DEFAULT_FILTER_CONFIG,
      ...parsed,
      allowedCategories: {
        ...DEFAULT_FILTER_CONFIG.allowedCategories,
        ...(parsed.allowedCategories ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_FILTER_CONFIG };
  }
}

export function saveFilterConfig(config: FilterConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / private mode errors
  }
}
