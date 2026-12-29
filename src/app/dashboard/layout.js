"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";

function DashboardShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState({ checked: false, user: null });

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (!data?.user) {
          setState({ checked: true, user: null });
          router.replace("/login");
          return;
        }
        setState({
          checked: true,
          user: data.user,
        });
      })
      .catch(() => {
        if (!active) return;
        setState({ checked: true, user: null });
        router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  return (
    <main className="min-h-[calc(100vh-4rem)] w-full bg-muted/20 p-4 sm:p-6 lg:p-8 md:min-h-screen">
      <div className="mx-auto w-full max-w-7xl">
        {state.checked && !state.user ? null : children}
      </div>
    </main>
  );
}

export default function DashboardLayout({ children }) {
  return (
    <Suspense
      fallback={
        <main className="min-h-[calc(100vh-4rem)] w-full bg-muted/20 p-4 sm:p-6 lg:p-8 md:min-h-screen">
          <div className="mx-auto w-full max-w-7xl space-y-4">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </main>
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
