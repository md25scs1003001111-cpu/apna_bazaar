/**
 * DoS-safe rate limiting & distributed multi-IP risk evaluation helpers.
 *
 * Design (Rev 3.1):
 * - Primary throttling is strictly IP-scoped (`(ip_hash, customer_code)` and
 *   global `ip_hash`) so attackers cannot indefinitely lock out legitimate
 *   customers by guessing their predictable Customer ID.
 * - Multi-IP failures trigger a risk signal / unknown-IP step-up friction —
 *   NEVER a blind account-wide hard lock.
 */

export const PAIR_FAILURE_WINDOW_MS = 60 * 60 * 1000; // 1 hour sliding lookback

export const PAIR_THROTTLE_TIERS = [
  { threshold: 20, cooldownMs: 60 * 60 * 1000, tier: 3 },
  { threshold: 10, cooldownMs: 15 * 60 * 1000, tier: 2 },
  { threshold: 5, cooldownMs: 5 * 60 * 1000, tier: 1 },
] as const;

export const IP_ACTION_LIMITS = {
  login: { maxAttempts: 20, windowMs: 15 * 60 * 1000 },
  forgot_pin: { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
  register: { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
} as const;

export const DISTRIBUTED_ATTACK_WINDOW_MS = 60 * 60 * 1000; // 1 hour
export const DISTRIBUTED_ATTACK_MIN_FAILURES = 15;
export const DISTRIBUTED_ATTACK_MIN_DISTINCT_IPS = 3;
export const SECURITY_ALERT_EMAIL_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours

export type RateLimitedAction = keyof typeof IP_ACTION_LIMITS;

export interface PairThrottleResult {
  throttled: boolean;
  retryAfterSeconds: number;
  tier: 0 | 1 | 2 | 3;
  failureCountInWindow: number;
}

/**
 * Evaluates IP-scoped exponential cooldown for `(ip_hash, customer_code)`.
 * Only affects the caller's IP — never locks out the legitimate customer on another network.
 */
export function evaluatePairThrottle(
  recentFailureTimestamps: Date[],
  now: Date = new Date()
): PairThrottleResult {
  const nowMs = now.getTime();
  const cutoffMs = nowMs - PAIR_FAILURE_WINDOW_MS;
  const inWindow = recentFailureTimestamps
    .map((d) => d.getTime())
    .filter((ts) => ts >= cutoffMs && ts <= nowMs)
    .sort((a, b) => b - a);

  const count = inWindow.length;
  for (const rule of PAIR_THROTTLE_TIERS) {
    if (count >= rule.threshold) {
      const mostRecentMs = inWindow[0];
      const expiresAtMs = mostRecentMs + rule.cooldownMs;
      if (nowMs < expiresAtMs) {
        return {
          throttled: true,
          retryAfterSeconds: Math.max(1, Math.ceil((expiresAtMs - nowMs) / 1000)),
          tier: rule.tier,
          failureCountInWindow: count,
        };
      }
      return {
        throttled: false,
        retryAfterSeconds: 0,
        tier: rule.tier,
        failureCountInWindow: count,
      };
    }
  }

  return {
    throttled: false,
    retryAfterSeconds: 0,
    tier: 0,
    failureCountInWindow: count,
  };
}

export interface IpActionLimitResult {
  throttled: boolean;
  retryAfterSeconds: number;
  count: number;
  limit: number;
}

/**
 * Evaluates global per-IP request limits across login, forgot_pin, and register.
 */
export function evaluateIpActionLimit(
  action: RateLimitedAction,
  attemptTimestamps: Date[],
  now: Date = new Date()
): IpActionLimitResult {
  const { maxAttempts, windowMs } = IP_ACTION_LIMITS[action];
  const nowMs = now.getTime();
  const cutoffMs = nowMs - windowMs;

  const inWindow = attemptTimestamps
    .map((d) => d.getTime())
    .filter((ts) => ts >= cutoffMs && ts <= nowMs)
    .sort((a, b) => a - b);

  if (inWindow.length < maxAttempts) {
    return {
      throttled: false,
      retryAfterSeconds: 0,
      count: inWindow.length,
      limit: maxAttempts,
    };
  }

  // Oldest attempt that still counts against the current window
  const releasingAttemptMs = inWindow[inWindow.length - maxAttempts];
  const retryAfterMs = Math.max(0, releasingAttemptMs + windowMs - nowMs);
  return {
    throttled: retryAfterMs > 0,
    retryAfterSeconds: retryAfterMs > 0 ? Math.ceil(retryAfterMs / 1000) : 0,
    count: inWindow.length,
    limit: maxAttempts,
  };
}

export interface DistributedRiskResult {
  isDistributedAttack: boolean;
  failureCount: number;
  distinctIpCount: number;
  requireUnknownIpStepUp: boolean;
}

/**
 * Detects multi-IP credential stuffing / guessing against a single Customer ID.
 * Returns a risk signal that triggers step-up friction for UNKNOWN IPs only,
 * preserving access for known legitimate IPs and active sessions.
 */
export function evaluateDistributedRiskSignal(
  failures: ReadonlyArray<{ ipHash: string; createdAt: Date }>,
  options?: {
    hasKnownSuccessfulLoginFromIp?: boolean;
    now?: Date;
  }
): DistributedRiskResult {
  const nowMs = (options?.now ?? new Date()).getTime();
  const cutoffMs = nowMs - DISTRIBUTED_ATTACK_WINDOW_MS;

  const distinctIps = new Set<string>();
  let failureCount = 0;

  for (const item of failures) {
    const ts = item.createdAt.getTime();
    if (ts >= cutoffMs && ts <= nowMs) {
      failureCount++;
      distinctIps.add(item.ipHash);
    }
  }

  const isDistributedAttack =
    failureCount >= DISTRIBUTED_ATTACK_MIN_FAILURES &&
    distinctIps.size >= DISTRIBUTED_ATTACK_MIN_DISTINCT_IPS;

  return {
    isDistributedAttack,
    failureCount,
    distinctIpCount: distinctIps.size,
    requireUnknownIpStepUp:
      isDistributedAttack && !options?.hasKnownSuccessfulLoginFromIp,
  };
}

export function canSendSecurityAlertEmail(
  lastAlertSentAt: Date | null,
  now: Date = new Date()
): boolean {
  if (!lastAlertSentAt) return true;
  return now.getTime() - lastAlertSentAt.getTime() >= SECURITY_ALERT_EMAIL_COOLDOWN_MS;
}
