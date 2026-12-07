/**
 * Fixed-window counters kept in memory. Enough for one server process; if the API ever runs as
 * several copies, move these into the database (PottySpotty's lib/rateLimit.ts does that).
 */
export class RateLimiter {
  #windows = new Map<string, { count: number; resetAt: number }>();

  /** Counts one attempt and says whether it's within `limit` for the current window. */
  hit(key: string, limit: number, windowSeconds: number, now = Date.now()): boolean {
    let window = this.#windows.get(key);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + windowSeconds * 1000 };
      this.#windows.set(key, window);
    }
    window.count++;
    if (this.#windows.size > 10_000) this.#prune(now);
    return window.count <= limit;
  }

  #prune(now: number) {
    for (const [key, window] of this.#windows) if (window.resetAt <= now) this.#windows.delete(key);
  }
}
