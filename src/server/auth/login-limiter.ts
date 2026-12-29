const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;

/** Counts attempts before the password check, so parallel requests cannot slip through. */
export function createLoginLimiter(now: () => number) {
  const attempts = new Map<string, { count: number; expiresAt: number }>();

  return {
    /** Returns the seconds to wait, or 0 when the attempt may go ahead. */
    begin(address: string): number {
      for (const [key, entry] of attempts) {
        if (entry.expiresAt <= now()) attempts.delete(key);
      }

      const entry = attempts.get(address) ?? { count: 0, expiresAt: 0 };
      if (entry.count >= MAX_FAILURES) return Math.ceil((entry.expiresAt - now()) / 1000);

      attempts.set(address, { count: entry.count + 1, expiresAt: now() + WINDOW_MS });
      return 0;
    },
    succeed(address: string) {
      attempts.delete(address);
    },
  };
}
