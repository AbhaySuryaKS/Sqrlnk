"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Link2,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  WandSparkles,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QrCodeDisplay } from "@/components/qr-studio";
import { UtmBuilderPanel } from "@/components/utm-builder-panel";
import { validateSafeHttpUrl } from "@/lib/validators";

export function ShortenerWidget({ isAuthenticated: initialAuth = false }) {
  const [isAuthenticated, setIsAuthenticated] = useState(initialAuth);
  const [activeTab, setActiveTab] = useState("shorten");
  const [url, setUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [showQr, setShowQr] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [rateInfo, setRateInfo] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const preset =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("url")
        : null;
    if (preset) {
      queueMicrotask(() => {
        if (!active) return;
        setUrl(preset);
        setActiveTab("shorten");
      });
    }
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.user) setIsAuthenticated(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleShorten = async (e) => {
    e?.preventDefault();
    setError("");
    setResult(null);

    const check = validateSafeHttpUrl(url);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        destination_url: check.url,
      };
      if (isAuthenticated && customSlug.trim()) {
        payload.slug = customSlug.trim();
      }

      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.rateLimit) {
        setRateInfo(data.rateLimit);
      }

      if (!res.ok) {
        setError(data.error || "Could not shorten this URL.");
        return;
      }

      setResult(data.link);
      setUrl("");
      setCustomSlug("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.short_url) return;
    await navigator.clipboard.writeText(result.short_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleUseUtm = (builtUrl) => {
    setUrl(builtUrl);
    setActiveTab("shorten");
  };

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-border/90 bg-card/95 shadow-xl shadow-primary/5 backdrop-blur-sm">
      <div className="border-b border-border/80 px-5 pt-4 pb-4 sm:px-6 sm:pt-5 sm:pb-5">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="shorten">
                <Link2 className="size-3.5" />
                Shorten URL
              </TabsTrigger>
              <TabsTrigger value="utm">
                <WandSparkles className="size-3.5" />
                UTM Builder
              </TabsTrigger>
            </TabsList>

            <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
              {rateInfo ? (
                <Badge variant="outline">
                  {rateInfo.remaining}/{rateInfo.limit} left today
                </Badge>
              ) : (
                <span>
                  {isAuthenticated
                    ? "Signed-in limits active"
                    : "Guest: 10 links/day"}
                </span>
              )}
            </div>
          </div>

          <TabsContent value="shorten" className="pt-4">
            <form onSubmit={handleShorten} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="hero-url">Destination URL</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="hero-url"
                    type="url"
                    placeholder="https://example.com/very/long/campaign/link?ref=launch"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    required
                    className="h-12 text-sm sm:text-base"
                  />
                  <Button
                    type="submit"
                    size="lg"
                    disabled={loading}
                    className="h-12 shrink-0 px-7"
                  >
                    {loading ? "Shortening..." : "Shorten"}
                    {!loading && <ArrowRight className="size-4" />}
                  </Button>
                </div>
              </div>

              {isAuthenticated ? (
                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="hero-slug">Custom Slug (optional)</Label>
                    <Input
                      id="hero-slug"
                      placeholder="my-launch"
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value)}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="default"
                      className="w-full"
                      render={<Link href="/dashboard" />}
                    >
                      <SlidersHorizontal className="size-3.5" />
                      Expiry, Password & Routing
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5" />
                    Only http:// and https:// links accepted.
                  </span>
                  <Link
                    href="/signup"
                    className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                  >
                    Sign in for custom slugs, expiry & analytics
                  </Link>
                </div>
              )}
            </form>
          </TabsContent>

          <TabsContent value="utm" className="pt-4">
            <UtmBuilderPanel compact onUseUrl={handleUseUtm} />
          </TabsContent>
        </Tabs>
      </div>

      {error && (
        <div className="border-t border-border p-5 sm:px-6">
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertTitle>Unable to shorten link</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      )}

      {result && (
        <div className="border-t border-emerald-500/20 bg-emerald-500/5 p-5 sm:p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">Link ready</Badge>
                <span className="text-xs text-muted-foreground">
                  Ready to share
                </span>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="block truncate rounded-lg border border-border bg-background px-3.5 py-2.5 font-mono text-sm font-semibold text-primary sm:flex-1">
                  {result.short_url}
                </code>
                <div className="flex shrink-0 gap-2">
                  <Button type="button" onClick={handleCopy}>
                    {copied ? (
                      <Check className="size-3.5" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setShowQr((v) => !v)}
                    aria-label="Toggle QR code"
                  >
                    <QrCode className="size-4" />
                  </Button>
                </div>
              </div>

              <p className="truncate text-xs text-muted-foreground">
                Destination: <span className="text-foreground">{result.destination_url}</span>
              </p>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <Link
                  href={`/preview/${result.slug}`}
                  className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                >
                  Safe preview (/{result.slug}+)
                  <ExternalLink className="size-3" />
                </Link>
                {isAuthenticated && result.id ? (
                  <Link
                    href={`/dashboard/links/${result.id}`}
                    className="inline-flex items-center gap-1 font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  >
                    View analytics
                  </Link>
                ) : (
                  <span className="text-muted-foreground">
                    Guest links are permanent and cannot be edited or deleted.
                  </span>
                )}
              </div>
            </div>

            {showQr && (
              <div className="shrink-0 self-center md:self-start">
                <QrCodeDisplay
                  value={result.short_url}
                  size={140}
                  fgColor={result.qr_fg_color || "#000000"}
                  bgColor={result.qr_bg_color || "#ffffff"}
                  filename={`sqrlnk-${result.slug}`}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
