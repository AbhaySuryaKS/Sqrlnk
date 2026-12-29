"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const TabsContext = React.createContext({
  value: "",
  onValueChange: () => {},
});

function Tabs({ value, defaultValue = "", onValueChange, className, children }) {
  const [internal, setInternal] = React.useState(defaultValue);
  const active = value !== undefined ? value : internal;
  const setActive = (next) => {
    setInternal(next);
    onValueChange?.(next);
  };

  return (
    <TabsContext.Provider value={{ value: active, onValueChange: setActive }}>
      <div data-slot="tabs" className={cn("flex flex-col gap-3", className)}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

function TabsList({ className, children, ...props }) {
  const ctx = React.useContext(TabsContext);
  const listRef = React.useRef(null);
  const [indicator, setIndicator] = React.useState({ left: 0, width: 0, ready: false });

  React.useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const activeTab = el.querySelector('[role="tab"][data-state="active"]');
    if (activeTab) {
      setIndicator({
        left: activeTab.offsetLeft,
        width: activeTab.offsetWidth,
        ready: true,
      });
    }
  }, [ctx.value, children]);

  return (
    <div
      ref={listRef}
      data-slot="tabs-list"
      role="tablist"
      className={cn(
        "relative inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-muted/60 p-1",
        className
      )}
      {...props}
    >
      {indicator.ready && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 rounded-md bg-background shadow-xs transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: `translateX(${indicator.left - 4}px)`,
            width: `${indicator.width}px`,
          }}
        />
      )}
      {children}
    </div>
  );
}

function TabsTrigger({ value, className, children, ...props }) {
  const ctx = React.useContext(TabsContext);
  const isActive = ctx.value === value;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      data-state={isActive ? "active" : "inactive"}
      onClick={() => ctx.onValueChange(value)}
      className={cn(
        "relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
        isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

function TabsContent({ value, className, children, ...props }) {
  const ctx = React.useContext(TabsContext);
  if (ctx.value !== value) return null;
  return (
    <div
      role="tabpanel"
      data-slot="tabs-content"
      className={cn("animate-skeleton-handoff outline-none", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
