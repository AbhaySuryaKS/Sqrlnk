import { Redis as UpstashRedis } from "@upstash/redis";

let upstashClient = null;
let ioRedisClient = null;
let ioRedisLoading = false;

export function getRedisMode() {
  if (
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    return "upstash";
  }
  if (process.env.REDIS_URL) {
    return "ioredis";
  }
  return "none";
}

export function isRedisConfigured() {
  return getRedisMode() !== "none";
}

async function getClient() {
  const mode = getRedisMode();
  if (mode === "upstash") {
    if (!upstashClient) {
      upstashClient = new UpstashRedis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      });
    }
    return { mode: "upstash", client: upstashClient };
  }

  if (mode === "ioredis") {
    if (!ioRedisClient && !ioRedisLoading) {
      ioRedisLoading = true;
      try {
        const mod = await import("ioredis");
        const IORedis = mod.default || mod.Redis;
        const globalForRedis = globalThis;
        if (!globalForRedis.__sqrlnkIoRedis) {
          globalForRedis.__sqrlnkIoRedis = new IORedis(process.env.REDIS_URL, {
            maxRetriesPerRequest: 2,
            lazyConnect: true,
            enableOfflineQueue: false,
          });
          globalForRedis.__sqrlnkIoRedis.on("error", () => {
            // Suppress unhandled error events; callers gracefully degrade to DB
          });
        }
        ioRedisClient = globalForRedis.__sqrlnkIoRedis;
        if (ioRedisClient.status === "wait") {
          await ioRedisClient.connect().catch(() => {});
        }
      } finally {
        ioRedisLoading = false;
      }
    }
    if (ioRedisClient && ioRedisClient.status === "ready") {
      return { mode: "ioredis", client: ioRedisClient };
    }
  }

  return { mode: "none", client: null };
}

export async function cacheGet(key) {
  try {
    const { mode, client } = await getClient();
    if (!client) return null;
    if (mode === "upstash") {
      const val = await client.get(key);
      if (val === null || val === undefined) return null;
      return typeof val === "string" ? JSON.parse(val) : val;
    }
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key, value, ttlSeconds = 300) {
  try {
    const { mode, client } = await getClient();
    if (!client) return false;
    const serialized = JSON.stringify(value);
    if (mode === "upstash") {
      await client.set(key, serialized, { ex: ttlSeconds });
    } else {
      await client.set(key, serialized, "EX", ttlSeconds);
    }
    return true;
  } catch {
    return false;
  }
}

export async function cacheDel(...keys) {
  const flat = keys.filter(Boolean);
  if (flat.length === 0) return false;
  try {
    const { mode, client } = await getClient();
    if (!client) return false;
    if (mode === "upstash") {
      await client.del(...flat);
    } else {
      await client.del(...flat);
    }
    return true;
  } catch {
    return false;
  }
}

export async function pingRedis() {
  try {
    const { mode, client } = await getClient();
    if (!client) return { ok: false, mode: "none" };
    const res = await client.ping();
    return { ok: res === "PONG" || Boolean(res), mode };
  } catch (err) {
    return { ok: false, mode: getRedisMode(), error: err?.message || "Failed" };
  }
}

// Link cache helpers
export const LINK_CACHE_TTL = 60 * 5; // 5 minutes
export const ANALYTICS_CACHE_TTL = 30; // 30 seconds

export function linkCacheKey(slug) {
  return `sqrlnk:link:${slug.toLowerCase()}`;
}

export function analyticsCacheKey(scope, range) {
  return `sqrlnk:analytics:${scope}:${range}`;
}

export async function invalidateLinkCache(slug, oldSlug = null, userId = null) {
  const keys = [linkCacheKey(slug)];
  if (oldSlug && oldSlug !== slug) {
    keys.push(linkCacheKey(oldSlug));
  }
  if (userId) {
    for (const r of ["7d", "30d", "90d", "all"]) {
      keys.push(analyticsCacheKey(`user:${userId}`, r));
    }
  }
  await cacheDel(...keys);
}

// Fallback in-memory fixed window counter when Redis is not configured
const memoryRateStore = new Map();

/**
 * Atomic Redis rate limiter (fixed window).
 * Falls back cleanly to in-memory map if Redis env vars are not configured.
 */
export async function checkRateLimit(identifier, limit, windowSeconds) {
  const nowSec = Math.floor(Date.now() / 1000);
  const bucket = Math.floor(nowSec / windowSeconds);
  const key = `sqrlnk:rl:${identifier}:${bucket}`;
  const resetAt = (bucket + 1) * windowSeconds;

  try {
    const { mode, client } = await getClient();
    if (client) {
      let count;
      if (mode === "upstash") {
        count = await client.incr(key);
        if (count === 1) {
          await client.expire(key, windowSeconds + 5);
        }
      } else {
        count = await client.incr(key);
        if (count === 1) {
          await client.expire(key, windowSeconds + 5);
        }
      }
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        limit,
        resetAt,
        source: mode,
      };
    }
  } catch {
    // Fall through to memory fallback
  }

  // In-memory fallback (single instance only)
  const entry = memoryRateStore.get(key) || 0;
  const next = entry + 1;
  memoryRateStore.set(key, next);
  if (memoryRateStore.size > 5000) {
    // Prune oldest keys
    const keys = Array.from(memoryRateStore.keys()).slice(0, 1000);
    for (const k of keys) memoryRateStore.delete(k);
  }
  return {
    allowed: next <= limit,
    remaining: Math.max(0, limit - next),
    limit,
    resetAt,
    source: "memory",
  };
}
