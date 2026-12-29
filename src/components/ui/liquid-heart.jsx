"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function LiquidHeart({ initialCount = 0, label = "Appreciate", className }) {
  const [liked, setLiked] = React.useState(false);
  const [count, setCount] = React.useState(initialCount);
  const [popping, setPopping] = React.useState(false);

  const toggle = () => {
    const next = !liked;
    setLiked(next);
    setCount((c) => (next ? c + 1 : Math.max(0, c - 1)));
    setPopping(true);
    setTimeout(() => setPopping(false), 380);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      className={cn(
        "inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium transition-all select-none hover:border-rose-500/40 active:scale-95",
        liked && "border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400",
        className
      )}
    >
      <span className={cn("relative inline-flex size-4 items-center justify-center", popping && "animate-heart-pop")}>
        <svg viewBox="0 0 24 24" className="size-4 overflow-visible" aria-hidden="true">
          <defs>
            <clipPath id="liquid-heart-clip">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </clipPath>
          </defs>
          <g clipPath="url(#liquid-heart-clip)">
            <rect
              x="0"
              y={liked ? "0" : "24"}
              width="24"
              height="24"
              fill="#f43f5e"
              style={{ transition: "y 350ms cubic-bezier(0.22, 1, 0.36, 1)" }}
            />
          </g>
          <path
            d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
            fill="none"
            stroke={liked ? "#f43f5e" : "currentColor"}
            strokeWidth="1.8"
          />
        </svg>
      </span>
      <span>{label}</span>
      {count > 0 && <span className="font-mono text-[11px]">{count}</span>}
    </button>
  );
}
