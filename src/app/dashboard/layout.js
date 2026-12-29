"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChartNoAxesCombined,
  FileText,
  FolderOpen,
  Link2,
  LogOut,
  QrCode,
  Settings,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Links", icon: Link2, exact: true },
  { href: "/dashboard/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { href: "/dashboard/folders", label: "Folders", icon: FolderOpen },
  { href: "/dashboard/qr", label: "QR Generator", icon: QrCode },
  { href: "/dashboard/shares", label: "Shares", icon: FileText },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function DashboardShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState({ loading: true, user: null });

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((r) => r.json())
      .then((data) => {
        if (active) {
          setState({
            loading: false,
            user: data?.user || null,
          });
        }
      })
      .catch(() => {
        if (active) setState({ loading: false, user: null });
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
    } catch {
      // ignore
    }
    router.push("/");
    router.refresh();
  };

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname?.startsWith(item.href);

  const initials = (state.user?.name || state.user?.email || "U")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-[calc(100vh-4rem)] w-full flex-col md:flex-row">
      {/* Desktop Sidebar — pinned to the left edge */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border/80 bg-sidebar/90 p-4 backdrop-blur-sm md:sticky md:top-16 md:flex md:h-[calc(100vh-4rem)]">
        <div className="space-y-1.5">
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/80">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm shadow-primary/25"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                }`}
              >
                <Icon
                  className={`size-4 shrink-0 transition-transform duration-150 ${
                    active ? "" : "text-muted-foreground group-hover:scale-105 group-hover:text-sidebar-accent-foreground"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {state.loading ? (
          <div className="space-y-3 border-t border-sidebar-border/80 pt-4">
            <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card/70 p-2.5">
              <Skeleton className="size-9 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          </div>
        ) : state.user ? (
          <div className="space-y-3 border-t border-sidebar-border/80 pt-4">
            <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card/70 p-2.5 shadow-2xs">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-xs font-bold text-primary">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold leading-tight text-foreground">
                  {state.user.name || state.user.email}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {state.user.email}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-full justify-start gap-2 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={handleSignOut}
            >
              <LogOut className="size-3.5" />
              Sign out
            </Button>
          </div>
        ) : null}
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 bg-muted/20 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto w-full max-w-7xl">
          {!state.loading && !state.user ? (
            <div className="mx-auto max-w-lg space-y-4 rounded-2xl border border-border bg-card p-8 text-center shadow-xs">
              <h1 className="text-xl font-bold tracking-tight">
                Sign in required
              </h1>
              <p className="text-sm text-muted-foreground">
                Sign in to manage your saved links, folders, custom QR styles, and
                real click analytics.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button render={<Link href="/login" />}>Sign in</Button>
                <Button variant="outline" render={<Link href="/signup" />}>
                  Create account
                </Button>
              </div>
            </div>
          ) : (
            children
          )}
        </div>
      </main>
    </div>
  );
}

export default function DashboardLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100vh-4rem)] w-full flex-col md:flex-row">
          <aside className="hidden w-64 shrink-0 border-r border-border/80 bg-sidebar/90 p-4 md:block">
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          </aside>
          <main className="min-w-0 flex-1 bg-muted/20 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto w-full max-w-7xl space-y-4">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
          </main>
        </div>
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
