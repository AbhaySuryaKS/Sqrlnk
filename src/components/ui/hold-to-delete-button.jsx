"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function HoldToDeleteButton({
  onConfirm,
  durationMs = 850,
  disabled = false,
  label = "Hold to delete",
  compact = false,
  className,
}) {
  const [progress, setProgress] = React.useState(0);
  const [holding, setHolding] = React.useState(false);
  const rafRef = React.useRef(null);
  const startRef = React.useRef(0);
  const firedRef = React.useRef(false);

  const stop = React.useCallback(() => {
    setHolding(false);
    setProgress(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  React.useEffect(() => () => stop(), [stop]);

  const startHold = () => {
    if (disabled) return;
    firedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now) => {
      const pct = Math.min(100, ((now - startRef.current) / durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        if (!firedRef.current) {
          firedRef.current = true;
          stop();
          onConfirm?.();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      title={label}
      aria-label={label}
      className={cn(
        "relative inline-flex cursor-pointer items-center justify-center overflow-hidden rounded-md border border-transparent text-xs font-medium text-destructive transition-transform select-none active:scale-95 disabled:pointer-events-none disabled:opacity-50",
        compact ? "size-7" : "h-7 gap-1.5 px-2.5 border-destructive/25 bg-destructive/5",
        holding && "border-destructive/50",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-destructive/20 transition-none"
        style={{ width: `${progress}%` }}
      />
      <Trash2 className="relative z-10 size-3.5 shrink-0" />
      {!compact && <span className="relative z-10">{holding ? "Hold..." : label}</span>}
    </button>
  );
}
