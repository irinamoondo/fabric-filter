export class RateLimitError extends Error {
  status: number;
  constructor(status: number, message = `Rate limited (${status})`) {
    super(message);
    this.name = 'RateLimitError';
    this.status = status;
  }
}

export interface FetchQueueOptions {
  concurrency?: number;
  minDelayMs?: number;
  maxDelayMs?: number;
  maxBackoffMs?: number;
}

interface QueueItem<T> {
  key: string;
  task: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
  priority: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Viewport-prioritized, rate-limited async queue.
 * - Deduplicates concurrent requests for the same product key
 * - Adds polite jitter between requests to avoid anti-bot rate limits
 * - Automatically backs off on HTTP 429/403 (RateLimitError)
 */
export class FetchQueue {
  private concurrency: number;
  private minDelayMs: number;
  private maxDelayMs: number;
  private maxBackoffMs: number;

  private pending: Array<QueueItem<unknown>> = [];
  private inFlight = new Map<string, Promise<unknown>>();
  private activeCount = 0;
  private backoffMs = 0;
  private cooldownUntil = 0;

  constructor(options: FetchQueueOptions = {}) {
    this.concurrency = options.concurrency ?? 2;
    this.minDelayMs = options.minDelayMs ?? 220;
    this.maxDelayMs = options.maxDelayMs ?? 450;
    this.maxBackoffMs = options.maxBackoffMs ?? 15000;
  }

  enqueue<T>(key: string, task: () => Promise<T>, priority = 0): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) {
      // Promote priority if still queued
      const queued = this.pending.find((item) => item.key === key);
      if (queued && priority > queued.priority) {
        queued.priority = priority;
        this.sortPending();
      }
      return existing as Promise<T>;
    }

    const promise = new Promise<T>((resolve, reject) => {
      this.pending.push({
        key,
        task,
        resolve: resolve as (v: unknown) => void,
        reject,
        priority,
      });
      this.sortPending();
      this.pump();
    });

    this.inFlight.set(key, promise);
    return promise;
  }

  getQueueDepth(): number {
    return this.pending.length + this.activeCount;
  }

  private sortPending(): void {
    this.pending.sort((a, b) => b.priority - a.priority);
  }

  private nextDelayMs(): number {
    const spread = Math.max(0, this.maxDelayMs - this.minDelayMs);
    return this.minDelayMs + Math.floor(Math.random() * (spread + 1));
  }

  private pump(): void {
    while (this.activeCount < this.concurrency && this.pending.length > 0) {
      const next = this.pending.shift()!;
      this.activeCount += 1;
      void this.runItem(next);
    }
  }

  private async runItem(item: QueueItem<unknown>): Promise<void> {
    try {
      const now = Date.now();
      if (this.cooldownUntil > now) {
        await sleep(this.cooldownUntil - now);
      }

      const result = await item.task();
      this.backoffMs = 0; // Reset backoff after a successful call
      item.resolve(result);
    } catch (err) {
      if (err instanceof RateLimitError) {
        this.backoffMs =
          this.backoffMs === 0
            ? 2500
            : Math.min(this.maxBackoffMs, this.backoffMs * 2);
        this.cooldownUntil = Date.now() + this.backoffMs;
      }
      item.reject(err);
    } finally {
      await sleep(this.nextDelayMs());
      this.inFlight.delete(item.key);
      this.activeCount -= 1;
      this.pump();
    }
  }
}
