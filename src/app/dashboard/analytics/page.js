"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, BarChart3, MousePointerClick, RefreshCw, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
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

const RANGES = [
  { id: "24h", label: "24h" },
  { id: "7d", label: "7d" },
  { id: "30d", label: "30d" },
  { id: "90d", label: "90d" },
  { id: "all", label: "All" },
];

export default function WorkspaceAnalyticsPage() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/analytics?range=${range}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load analytics.");
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    let active = true;
    fetch(`/api/analytics?range=${range}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load analytics.");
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
  }, [range]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Analytics
          </h1>
          <p className="text-sm text-muted-foreground">
            Click activity across your shared links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex overflow-hidden rounded-lg border border-border bg-card p-0.5 shadow-2xs">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all ${
                  range === r.id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="icon-sm" className="elastic-pull" onClick={load} title="Refresh">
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
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-indigo-500/40 hover:shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Clicks ({range})
                </p>
                <span className="flex size-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <MousePointerClick className="size-3.5" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight">
                {formatNumber(data.summary?.range_clicks)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-cyan-500/40 hover:shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  Unique Visitors ({range})
                </p>
                <span className="flex size-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-400">
                  <Users className="size-3.5" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight">
                {formatNumber(data.summary?.unique_visitors)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-emerald-500/40 hover:shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  All-Time Clicks
                </p>
                <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <BarChart3 className="size-3.5" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight">
                {formatNumber(data.summary?.all_time_clicks)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-amber-500/40 hover:shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Active Links
                </p>
                <span className="flex size-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400">
                  <Activity className="size-3.5" />
                </span>
              </div>
              <p className="mt-2.5 text-2xl font-bold tracking-tight">
                {formatNumber(data.summary?.active_links)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground">
                Click Activity Over Time
              </h2>
              <span className="font-mono text-[11px] text-muted-foreground">
                {range === "24h" ? "Hourly" : "Daily"} buckets
              </span>
            </div>
            <ClicksTimeSeriesChart data={data.timeseries || []} />
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <BreakdownList title="Top Referrers" rows={data.referrers || []} accentIndex={0} />
            <BreakdownList title="Devices" rows={data.devices || []} accentIndex={1} />
            <BreakdownList title="Operating Systems" rows={data.os || []} accentIndex={2} />
            <BreakdownList title="Browsers" rows={data.browsers || []} accentIndex={3} />
            <BreakdownList title="Countries" rows={data.countries || []} accentIndex={4} />
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
            <div className="border-b border-border px-5 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground">
                Top Performing Links
              </h2>
            </div>
            {(data.topLinks || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No links created yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Short Link</TableHead>
                    <TableHead>Destination</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Clicks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topLinks.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell>
                        <Link
                          href={`/dashboard/links/${l.id}`}
                          className="font-mono text-xs font-semibold hover:underline"
                        >
                          /{l.slug}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                        {l.destination_url}
                      </TableCell>
                      <TableCell>
                        <Badge variant={l.is_active ? "success" : "warning"}>
                          {l.is_active ? "Active" : "Paused"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold">
                        {formatNumber(l.click_count)}
                      </TableCell>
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
