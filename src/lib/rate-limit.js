// In-memory fixed-window rate limiter (single instance)
const memoryRateStore = new Map();

export async function checkRateLimit(identifier, limit, windowSeconds) {
  const nowSec = Math.floor(Date.now() / 1000);
  const bucket = Math.floor(nowSec / windowSeconds);
  const key = `sqrlnk:rl:${identifier}:${bucket}`;
  const resetAt = (bucket + 1) * windowSeconds;

  const entry = memoryRateStore.get(key) || 0;
  const next = entry + 1;
  memoryRateStore.set(key, next);

  if (memoryRateStore.size > 5000) {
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
