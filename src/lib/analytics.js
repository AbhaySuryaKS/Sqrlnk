import { UAParser } from "ua-parser-js";

export function parseClickMetadata(request) {
  const userAgent = request.headers.get("user-agent") || "";
  const parser = new UAParser(userAgent);
  const result = parser.getResult();

  const rawDevice = (result.device?.type || "").toLowerCase();
  const isBot =
    /bot|crawler|spider|preview|facebookexternalhit|twitterbot|slackbot|discordbot|whatsapp|telegrambot|linkedinbot|curl|wget/i.test(
      userAgent
    );

  let deviceType = "desktop";
  if (isBot) {
    deviceType = "bot";
  } else if (rawDevice === "mobile") {
    deviceType = "mobile";
  } else if (rawDevice === "tablet") {
    deviceType = "tablet";
  }

  const os = result.os?.name || "Unknown";
  const browser = result.browser?.name || "Unknown";

  const rawReferrer = request.headers.get("referer") || "";
  let referrer = "Direct";
  if (rawReferrer) {
    try {
      const refUrl = new URL(rawReferrer);
      referrer = refUrl.hostname.replace(/^www\./, "") || "Direct";
    } catch {
      referrer = "Direct";
    }
  }

  const country = (
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    request.headers.get("x-country-code") ||
    ""
  )
    .toUpperCase()
    .slice(0, 2);

  return {
    userAgent: userAgent.slice(0, 500),
    deviceType,
    os: os.slice(0, 50),
    browser: browser.slice(0, 50),
    referrer: referrer.slice(0, 255),
    country: country && country !== "XX" ? country : null,
    isBot,
    isIOS: /iOS|iPhone|iPad|iPod/i.test(os) || /iPhone|iPad|iPod/i.test(userAgent),
    isAndroid: /Android/i.test(os) || /Android/i.test(userAgent),
  };
}

export function isLinkPreviewCrawler(userAgent = "") {
  return /facebookexternalhit|twitterbot|slackbot|discordbot|whatsapp|telegrambot|linkedinbot|pinterest|applebot|embedly/i.test(
    userAgent
  );
}

export function resolveDestinationUrl(link, meta) {
  // 1. Geo-targeting (exact country code match)
  if (link.geo_targets && typeof link.geo_targets === "object" && meta?.country) {
    const geoTarget = link.geo_targets[meta.country];
    if (geoTarget && (geoTarget.startsWith("http://") || geoTarget.startsWith("https://"))) {
      return geoTarget;
    }
  }

  // 2. Smart device routing (iOS / Android)
  if (meta?.isIOS && link.ios_url) {
    return link.ios_url;
  }
  if (meta?.isAndroid && link.android_url) {
    return link.android_url;
  }

  // 3. A/B Split Testing
  if (link.ab_test_url && link.ab_split_percent) {
    const pct = Number(link.ab_split_percent);
    if (Number.isFinite(pct) && pct > 0 && pct < 100) {
      if (Math.random() * 100 < pct) {
        return link.ab_test_url;
      }
    }
  }

  return link.destination_url;
}

export function getRangeStartDate(range) {
  const now = new Date();
  switch (range) {
    case "24h":
      return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    case "7d":
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case "30d":
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case "90d":
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    case "all":
    default:
      return null;
  }
}

export function escapeCsvCell(value) {
  const str = value == null ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
