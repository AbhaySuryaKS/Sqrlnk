import * as React from "react";
import { cn } from "@/lib/utils";

function NativeSelect({ className, children, ...props }) {
  return (
    <select
      data-slot="select"
      className={cn(
        "flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground shadow-2xs transition-all outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/25",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export { NativeSelect };
