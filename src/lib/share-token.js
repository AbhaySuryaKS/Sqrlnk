import crypto from "crypto";

function getSecret() {
  return (
    process.env.NEON_AUTH_COOKIE_SECRET ||
    process.env.IP_HASH_SALT ||
    "sqrlnk-share-token-fallback"
  );
}

export function signShareAccessToken(shareId, ttlSeconds = 1800) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${shareId}.${exp}`;
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyShareAccessToken(token, shareId) {
  if (!token || !shareId) return false;
  const parts = String(token).split(".");
  if (parts.length !== 3) return false;
  const [tid, expStr, sig] = parts;
  if (tid !== String(shareId)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;

  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(`${tid}.${expStr}`)
    .digest("hex");
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}
