"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Lock,
  MousePointerClick,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { QrCodeDisplay } from "@/components/qr-studio";
import { Footer } from "@/components/footer";
import { formatNumber } from "@/lib/validators";

export default function PreviewSlugPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 text-xs text-muted-foreground">
          Loading preview...
        </div>
      }
    >
      <PreviewSlugContent />
    </Suspense>
  );
}

function PreviewSlugContent() {
  const params = useParams();
  const slug = String(params?.slug || "").replace(/\+$/, "");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [shortUrl, setShortUrl] = useState("");

  useEffect(() => {
    if (!slug) return;
    let active = true;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    fetch(`/api/preview/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Link not found.");
        return json.preview;
      })
      .then((preview) => {
        if (active) {
          setShortUrl(origin ? `${origin}/${slug}` : `/${slug}`);
          setData(preview);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const statusBadge = () => {
    if (!data) return null;
    if (!data.is_active) return <Badge variant="warning">Paused</Badge>;
    if (data.is_expired) return <Badge variant="destructive">Expired</Badge>;
    if (data.is_limit_reached) return <Badge variant="destructive">Limit Reached</Badge>;
    return <Badge variant="success">Active</Badge>;
  };

  const canFollow =
    data && data.is_active && !data.is_expired && !data.is_limit_reached;

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-6">
          <Button variant="ghost" size="sm" render={<Link href="/preview" />}>
            <ArrowLeft className="size-3.5" />
            Preview another link
          </Button>
        </div>

        {loading ? (
          <div className="space-y-4 border border-border bg-card p-8">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertTitle>Preview unavailable</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8 md:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">Safe Preview</Badge>
                {statusBadge()}
                {data.is_password_protected && (
                  <Badge variant="outline">
                    <Lock className="size-3" />
                    Protected
                  </Badge>
                )}
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl font-bold tracking-tight break-words">
                  {data.title || `/${data.slug}`}
                </h1>
                <p className="font-mono text-xs text-muted-foreground">
                  {shortUrl || `/${data.slug}`}
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Destination
                </p>
                {data.is_password_protected ? (
                  <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Lock className="size-4" />
                    Hidden until unlocked with password
                  </p>
                ) : (
                  <p className="font-mono text-sm break-all text-foreground">
                    {data.destination_url}
                  </p>
                )}
              </div>

              {data.og_description && (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {data.og_description}
                </p>
              )}

              <div className="grid grid-cols-2 gap-4 border-t border-border pt-5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Total Clicks
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold">
                    <MousePointerClick className="size-4 text-muted-foreground" />
                    {formatNumber(data.click_count)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Created
                  </p>
                  <p className="mt-1 text-sm font-medium text-foreground">
                    {new Date(data.created_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {canFollow ? (
                  <Button
                    render={
                      <a
                        href={`/${encodeURIComponent(data.slug)}?continue=1`}
                        rel="noopener noreferrer"
                      />
                    }
                  >
                    {data.is_password_protected
                      ? "Unlock & Continue"
                      : "Continue to destination"}
                    <ExternalLink className="size-3.5" />
                  </Button>
                ) : (
                  <Button disabled>Link Unavailable</Button>
                )}
                <Button variant="outline" render={<Link href="/" />}>
                  Back to Sqrlnk
                </Button>
              </div>

              <div className="flex items-start gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" />
                <p>
                  Only proceed if you recognize and trust{" "}
                  <strong className="text-foreground">
                    {data.destination_domain || "this destination"}
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card p-6 shadow-xs">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                Share QR
              </p>
              {shortUrl && (
                <QrCodeDisplay
                  value={shortUrl}
                  size={170}
                  fgColor={data.qr_fg_color}
                  bgColor={data.qr_bg_color}
                  filename={`sqrlnk-${data.slug}`}
                />
              )}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
