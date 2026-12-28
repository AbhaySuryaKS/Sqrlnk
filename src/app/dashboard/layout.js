"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChartNoAxesCombined,
  FolderOpen,
  Link2,
  LogOut,
  Settings,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Links", icon: Link2, exact: true },
  { href: "/dashboard/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { href: "/dashboard/folders", label: "Folders", icon: FolderOpen },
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

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-border bg-sidebar p-4 md:flex">
        <div className="space-y-1">
          <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-xs shadow-primary/25"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                }`}
              >
                <Icon className="size-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </div>

        {state.user && (
          <div className="space-y-3 border-t border-sidebar-border pt-4">
            <div className="min-w-0 px-2">
              <p className="truncate text-sm font-semibold text-foreground">
                {state.user.name || state.user.email}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {state.user.email}
              </p>
              <Badge variant="outline" className="mt-2 capitalize">
                {state.user.plan || "free"} plan
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              onClick={handleSignOut}
            >
              <LogOut className="size-3.5" />
              Sign out
            </Button>
          </div>
        )}
      </aside>

      {/* Mobile Tab Navigation */}
      <nav className="flex overflow-x-auto border-b border-border bg-sidebar px-2 py-2 md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                active
                  ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="size-3.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Main Content */}
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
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
      </main>
    </div>
  );
}

export default function DashboardLayout({ children }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl items-center justify-center p-8 text-xs text-muted-foreground">
          Loading dashboard...
        </div>
      }
    >
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
