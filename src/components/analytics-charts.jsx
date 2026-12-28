"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNumber } from "@/lib/validators";

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      <p className="font-mono text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold">
        {formatNumber(payload[0].value)} click{payload[0].value === 1 ? "" : "s"}
      </p>
    </div>
  );
}

export function ClicksTimeSeriesChart({ data = [] }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 w-full flex-col items-center justify-center rounded-xl border border-dashed border-border p-6 text-center">
        <p className="text-sm font-medium text-foreground">No click events yet</p>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          Share your short links to begin recording real visits. Every redirect
          will plot live in this chart.
        </p>
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="sqrlnkClicksFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.28} />
              <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="bucket"
            tickLine={false}
            axisLine={false}
            fontSize={11}
            stroke="var(--muted-foreground)"
            tickFormatter={(v) => (String(v).length > 10 ? String(v).slice(5, 16) : String(v).slice(5))}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            fontSize={11}
            stroke="var(--muted-foreground)"
          />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="clicks"
            stroke="var(--chart-1)"
            strokeWidth={2}
            fill="url(#sqrlnkClicksFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakdownList({ title, rows = [], emptyText = "No recorded data yet.", accentIndex = 0 }) {
  const total = rows.reduce((sum, r) => sum + (Number(r.clicks) || 0), 0);
  const barColors = [
    "bg-indigo-500 dark:bg-indigo-400",
    "bg-cyan-500 dark:bg-cyan-400",
    "bg-emerald-500 dark:bg-emerald-400",
    "bg-amber-500 dark:bg-amber-400",
    "bg-rose-500 dark:bg-rose-400",
  ];
  const barColor = barColors[accentIndex % barColors.length];

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-foreground">
          {title}
        </h3>
        <span className="font-mono text-[11px] text-muted-foreground">
          {formatNumber(total)} total
        </span>
      </div>

      {rows.length === 0 || total === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => {
            const count = Number(row.clicks) || 0;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={row.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-foreground">
                    {row.name}
                  </span>
                  <span className="shrink-0 font-mono text-muted-foreground">
                    {formatNumber(count)} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${barColor} transition-all`}
                    style={{ width: `${Math.max(pct, 3)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
