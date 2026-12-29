"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Award, Copy, Download, ExternalLink, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/components/ui/toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BreakdownList,
  ClicksTimeSeriesChart,
} from "@/components/analytics-charts";
import { formatNumber } from "@/lib/validators";

const RANGES = ["24h", "7d", "30d", "90d", "all"];

export default function LinkAnalyticsDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      }
    >
      <LinkAnalyticsDetailContent />
    </Suspense>
  );
}

function LinkAnalyticsDetailContent() {
  const params = useParams();
  const id = String(params?.id || "");
  const toast = useToast();
  const [range, setRange] = useState("30d");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/links/${id}/analytics?range=${range}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load link analytics.");
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, range]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetch(`/api/links/${id}/analytics?range=${range}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Could not load link analytics.");
        return json;
      })
      .then((json) => {
        if (active) {
          setData(json);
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
  }, [id, range]);

  const exportJson = () => {
    if (!data?.recent) return;
    const blob = new Blob([JSON.stringify(data.recent, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sqrlnk-${data.link?.slug || "link"}-events.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    if (!data?.recent?.length) return;
    const headers = ["clicked_at", "referrer", "device_type", "os", "browser", "country"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = data.recent.map((row) =>
      headers.map((h) => esc(row[h])).join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sqrlnk-${data.link?.slug || "link"}-events.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const MILESTONES = [10000, 5000, 1000, 500, 100, 50, 10];
  const allTimeClicks = Number(data?.summary?.all_time_clicks) || 0;
  const reachedMilestone = MILESTONES.find((m) => allTimeClicks >= m) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" render={<Link href="/dashboard" />}>
          <ArrowLeft className="size-3.5" />
          Back to links
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-lg border border-border bg-card p-0.5 shadow-2xs">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all ${
                  range === r
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data?.recent?.length}>
            <Download className="size-3.5" />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportJson} disabled={!data?.recent?.length}>
            <Download className="size-3.5" />
            JSON
          </Button>
          <Button variant="outline" size="icon-sm" onClick={load}>
            <RefreshCw className="size-3.5" />
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading && !data ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : data ? (
        <>
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 shadow-xs sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-xl font-bold">
                  /{data.link.slug}
                </h1>
                <Badge variant={data.link.is_active ? "success" : "warning"}>
                  {data.link.is_active ? "Active" : "Paused"}
                </Badge>
              </div>
              {data.link.title && (
                <p className="text-sm font-medium">{data.link.title}</p>
              )}
              <p className="truncate text-xs text-muted-foreground">
                {data.link.destination_url}
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              render={
                <a
                  href={`/preview/${data.link.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
            >
              Safe Preview
              <ExternalLink className="size-3.5" />
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Clicks ({range})
              </p>
              <p className="mt-2 text-2xl font-bold">
                {formatNumber(data.summary?.clicks)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                Unique ({range})
              </p>
              <p className="mt-2 text-2xl font-bold">
                {formatNumber(data.summary?.unique_visitors)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                All-Time
              </p>
              <p className="mt-2 text-2xl font-bold">
                {formatNumber(data.summary?.all_time_clicks)}
              </p>
            </div>
          </div>

          {reachedMilestone && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 p-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Award className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Milestone reached: {formatNumber(reachedMilestone)}+ clicks
                  </p>
                  <p className="text-xs text-muted-foreground">
                    /{data.link.slug} has crossed {formatNumber(reachedMilestone)} total clicks ({formatNumber(allTimeClicks)} all-time).
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={async () => {
                  const text = `Our link ${data.link.short_url} just passed ${formatNumber(reachedMilestone)} clicks on Sqrlnk!`;
                  await navigator.clipboard.writeText(text);
                  toast.success("Milestone text copied to clipboard.");
                }}
              >
                <Copy className="size-3.5" />
                Copy share text
              </Button>
            </div>
          )}

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest">
              Click Timeline
            </h2>
            <ClicksTimeSeriesChart data={data.timeseries || []} />
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <BreakdownList title="Referrers" rows={data.referrers || []} accentIndex={0} />
            <BreakdownList title="Devices" rows={data.devices || []} accentIndex={1} />
            <BreakdownList title="OS" rows={data.os || []} accentIndex={2} />
            <BreakdownList title="Browsers" rows={data.browsers || []} accentIndex={3} />
            <BreakdownList title="Countries" rows={data.countries || []} accentIndex={4} />
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
            <div className="border-b border-border px-5 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-widest">
                Recent Real Click Events (Latest 50)
              </h2>
            </div>
            {(data.recent || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No click events recorded in this period.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Time</TableHead>
                    <TableHead>Referrer</TableHead>
                    <TableHead>Device</TableHead>
                    <TableHead>OS</TableHead>
                    <TableHead>Browser</TableHead>
                    <TableHead>Country</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recent.map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell className="font-mono text-xs whitespace-nowrap">
                        {new Date(ev.clicked_at).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs">{ev.referrer || "Direct"}</TableCell>
                      <TableCell className="text-xs capitalize">{ev.device_type || "—"}</TableCell>
                      <TableCell className="text-xs">{ev.os || "—"}</TableCell>
                      <TableCell className="text-xs">{ev.browser || "—"}</TableCell>
                      <TableCell className="font-mono text-xs">{ev.country || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
