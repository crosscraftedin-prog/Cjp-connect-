interface RateEntry {
  timestamps: number[];
}

export class SlidingWindowRateLimiter {
  private readonly store = new Map<string, RateEntry>();

  check(key: string, maxRequests: number, windowMs: number, now = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterSec: number;
  } {
    const cutoff = now - windowMs;
    const entry = this.store.get(key) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

    if (entry.timestamps.length >= maxRequests) {
      const oldest = entry.timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.store.set(key, entry);
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    entry.timestamps.push(now);
    this.store.set(key, entry);

    // Opportunistic memory cleanup
    if (this.store.size > 5000) {
      for (const [k, v] of this.store.entries()) {
        if (v.timestamps.every((t) => t <= cutoff)) {
          this.store.delete(k);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - entry.timestamps.length),
      retryAfterSec: 0,
    };
  }

  reset(): void {
    this.store.clear();
  }
}

export const otpRateLimiter = new SlidingWindowRateLimiter();
export const submitRateLimiter = new SlidingWindowRateLimiter();
export const trackRateLimiter = new SlidingWindowRateLimiter();
