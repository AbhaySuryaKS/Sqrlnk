"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

function Switch({
  checked = false,
  onCheckedChange,
  disabled = false,
  id,
  className,
  ...props
}) {
  const [squashed, setSquashed] = React.useState(false);

  const handleToggle = () => {
    setSquashed(true);
    onCheckedChange?.(!checked);
    setTimeout(() => setSquashed(false), 180);
  };

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={handleToggle}
      data-slot="switch"
      data-state={checked ? "checked" : "unchecked"}
      className={cn(
        "peer group inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-all duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-primary" : "bg-muted-foreground/25",
        className
      )}
      {...props}
    >
      <span
        className={cn(
          "pointer-events-none block h-4 rounded-full bg-white shadow-sm transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
          squashed ? "w-5" : "w-4",
          checked
            ? squashed
              ? "translate-x-[16px]"
              : "translate-x-[20px]"
            : "translate-x-[3px]"
        )}
      />
    </button>
  );
}

export { Switch };
