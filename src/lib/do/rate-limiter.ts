import { DurableObject } from "cloudflare:workers";
import type { Duration } from "@/lib/duration";
import { ms } from "@/lib/duration";

interface BucketState {
  tokens: number;
  lastRefill: number;
}

interface DailyBudgetState {
  day: string;
  used: number;
  requests: number;
}

export type RateLimitOptions = {
  capacity: number;
  interval: Duration;
  cost?: number;
};

export type DailyBudgetOptions = {
  limit: number;
  cost: number;
  maxRequests: number;
};

export type DailyBudgetResult = {
  allowed: boolean;
  usedNeurons: number;
  remainingNeurons: number;
  requests: number;
  remainingRequests: number;
  resetAt: string;
  retryAfterMs: number;
  reason?: "DAILY_NEURON_BUDGET_EXCEEDED" | "DAILY_REQUEST_LIMIT_EXCEEDED" | "COST_EXCEEDS_DAILY_BUDGET";
};

const DAY_MS = 24 * 60 * 60 * 1000;

export class RateLimiter extends DurableObject {
  private state: BucketState;
  private dailyBudget: DailyBudgetState;
  private CLEANUP_INTERVAL = ms("7d");

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.state = {
      tokens: 0,
      lastRefill: 0,
    };
    this.dailyBudget = {
      day: "",
      used: 0,
      requests: 0,
    };

    ctx.blockConcurrencyWhile(async () => {
      const [storedBucket, storedDailyBudget] = await Promise.all([
        ctx.storage.get<BucketState>("bucket"),
        ctx.storage.get<DailyBudgetState>("daily-budget"),
      ]);
      if (storedBucket) {
        this.state = storedBucket;
      }
      if (storedDailyBudget) {
        this.dailyBudget = storedDailyBudget;
      }
    });
  }

  checkLimit({ capacity, interval, cost = 1 }: RateLimitOptions): {
    allowed: boolean;
    remaining: number;
    retryAfterMs: number;
  } {
    if (cost > capacity) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: -1,
      };
    }

    const now = Date.now();
    const intervalMs = ms(interval);
    const rate = capacity / intervalMs;

    // 初始化
    if (this.state.lastRefill === 0) {
      this.state.lastRefill = now;
      this.state.tokens = capacity;
    }

    // 计算新令牌数（不立即更新状态）
    const timeSinceLastRefill = now - this.state.lastRefill;
    const tokensToAdd = timeSinceLastRefill * rate;
    const currentTokens = Math.min(capacity, this.state.tokens + tokensToAdd);

    // 检查是否有足够令牌
    if (currentTokens < cost) {
      return {
        allowed: false,
        remaining: Math.floor(currentTokens),
        retryAfterMs: Math.ceil((cost - currentTokens) / rate),
      };
    }

    // 允许请求，更新状态
    this.state.tokens = currentTokens - cost;
    this.state.lastRefill = now;
    this.ctx.waitUntil(
      Promise.all([
        this.ctx.storage.put("bucket", this.state),
        this.ctx.storage.setAlarm(now + this.CLEANUP_INTERVAL),
      ]),
    );

    return {
      allowed: true,
      remaining: Math.floor(this.state.tokens),
      retryAfterMs: 0,
    };
  }

  /**
   * Atomically reserve an estimated amount from a fixed UTC-day budget.
   * This is deliberately separate from the token bucket used by request throttles.
   * The caller must reserve before making a paid/limited upstream inference call.
   */
  checkDailyBudget({
    limit,
    cost,
    maxRequests,
  }: DailyBudgetOptions): DailyBudgetResult {
    if (
      !Number.isSafeInteger(limit) ||
      !Number.isSafeInteger(cost) ||
      !Number.isSafeInteger(maxRequests) ||
      limit <= 0 ||
      cost <= 0 ||
      maxRequests <= 0
    ) {
      throw new Error("Invalid daily budget configuration");
    }

    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    const resetAtMs = Date.parse(`${day}T00:00:00.000Z`) + DAY_MS;
    const resetAt = new Date(resetAtMs).toISOString();
    const retryAfterMs = Math.max(0, resetAtMs - now);

    // Cloudflare Workers AI's free allocation resets at 00:00 UTC.
    if (this.dailyBudget.day !== day) {
      this.dailyBudget = { day, used: 0, requests: 0 };
    }

    const base = {
      usedNeurons: this.dailyBudget.used,
      remainingNeurons: Math.max(0, limit - this.dailyBudget.used),
      requests: this.dailyBudget.requests,
      remainingRequests: Math.max(0, maxRequests - this.dailyBudget.requests),
      resetAt,
      retryAfterMs,
    };

    if (cost > limit) {
      return {
        ...base,
        allowed: false,
        reason: "COST_EXCEEDS_DAILY_BUDGET",
      };
    }

    if (this.dailyBudget.requests >= maxRequests) {
      return {
        ...base,
        allowed: false,
        reason: "DAILY_REQUEST_LIMIT_EXCEEDED",
      };
    }

    if (this.dailyBudget.used + cost > limit) {
      return {
        ...base,
        allowed: false,
        reason: "DAILY_NEURON_BUDGET_EXCEEDED",
      };
    }

    // Update in-memory state before yielding so concurrent RPC calls serialize
    // against the same reservation rather than oversubscribing the daily budget.
    this.dailyBudget.used += cost;
    this.dailyBudget.requests += 1;
    this.ctx.waitUntil(
      this.ctx.storage.put("daily-budget", { ...this.dailyBudget }),
    );

    return {
      allowed: true,
      usedNeurons: this.dailyBudget.used,
      remainingNeurons: Math.max(0, limit - this.dailyBudget.used),
      requests: this.dailyBudget.requests,
      remainingRequests: Math.max(0, maxRequests - this.dailyBudget.requests),
      resetAt,
      retryAfterMs: 0,
    };
  }

  // 清理不活跃的数据
  async alarm() {
    const now = Date.now();
    if (now - this.state.lastRefill > this.CLEANUP_INTERVAL) {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    } else {
      await this.ctx.storage.setAlarm(now + this.CLEANUP_INTERVAL);
    }
  }
}
