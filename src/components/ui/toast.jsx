"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = React.createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = React.useState([]);

  const dismiss = React.useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = React.useCallback(
    (type, message) => {
      if (!message) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { id, type, message }]);
      setTimeout(() => {
        dismiss(id);
      }, 4000);
    },
    [dismiss]
  );

  const api = React.useMemo(
    () => ({
      success: (msg) => push("success", msg),
      error: (msg) => push("error", msg),
      info: (msg) => push("info", msg),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-20 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => {
          const isError = t.type === "error";
          const isSuccess = t.type === "success";
          const Icon = isError
            ? AlertTriangle
            : isSuccess
            ? CheckCircle2
            : Info;
          const borderClass = isError
            ? "border-destructive/40 bg-card text-foreground"
            : isSuccess
            ? "border-emerald-500/40 bg-card text-foreground"
            : "border-border bg-card text-foreground";
          const iconClass = isError
            ? "text-destructive"
            : isSuccess
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-primary";

          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur-md transition-all animate-in fade-in slide-in-from-top-2 ${borderClass}`}
            >
              <Icon className={`mt-0.5 size-4 shrink-0 ${iconClass}`} />
              <p className="flex-1 text-xs font-medium leading-relaxed">
                {t.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

const NOOP_TOAST = {
  success: () => {},
  error: () => {},
  info: () => {},
};

export function useToast() {
  const ctx = React.useContext(ToastContext);
  return ctx || NOOP_TOAST;
}
