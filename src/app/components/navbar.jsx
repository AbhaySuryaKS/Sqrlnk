"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRightLeft,
  ChartNoAxesCombined,
  FileText,
  FolderOpen,
  Globe,
  Link2,
  LogOut,
  Menu,
  QrCode,
  Settings,
  Smartphone,
  UserCircle,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

const authNavItems = [
  { href: "/dashboard", label: "Links", icon: Link2, exact: true },
  { href: "/dashboard/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { href: "/dashboard/folders", label: "Folders", icon: FolderOpen },
  { href: "/dashboard/qr", label: "QR Generator", icon: QrCode },
  { href: "/dashboard/shares", label: "Shares", icon: FileText },
  { href: "/room", label: "Drop Room", icon: ArrowRightLeft },
  { href: "/preview", label: "Link Preview", icon: Globe },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

const guestProducts = [
  { href: "/", label: "Link Shortener", icon: Link2, exact: true },
  { href: "/qr", label: "QR Generator", icon: QrCode },
  { href: "/share", label: "Public Share", icon: FileText },
  { href: "/preview", label: "Link Preview", icon: Globe },
  { href: "/smart-routing", label: "Smart Routing", icon: Smartphone },
];

const guestSolutions = [
  { href: "/signup", label: "Drop Room", icon: ArrowRightLeft },
  { href: "/signup", label: "Click Analytics", icon: ChartNoAxesCombined },
  { href: "/signup", label: "Folders & Bundles", icon: FolderOpen },
  { href: "/signup", label: "Bio Link Page", icon: UserCircle },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState(null);
  const headerRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active) setUser(data?.user || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768) {
        setMobileOpen(false);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onPointerDown = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setMobileOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const closeMobile = () => {
    setMobileOpen(false);
  };

  const handleSignOut = async () => {
    try {
      await authClient.signOut();
    } catch {
      // ignore if auth unconfigured
    }
    setUser(null);
    closeMobile();
    router.push("/");
    router.refresh();
  };

  if (pathname?.startsWith("/bio/")) {
    return null;
  }

  const initials = (user?.name || user?.email || "U")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {/* Mobile Top Navbar */}
      <header
        ref={headerRef}
        className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/85 backdrop-blur-md md:hidden"
      >
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
          <BrandLogo href={user ? "/dashboard" : "/"} onClick={closeMobile} />

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              className="flex size-9 items-center justify-center rounded-lg border border-border/70 text-foreground transition-colors hover:bg-accent"
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="animate-menu-from-button max-h-[calc(100dvh-64px)] overflow-y-auto border-t border-border/60 bg-background">
            <div className="mx-auto max-w-6xl px-4 pt-2 pb-5">
              {user ? (
                <div className="border-b border-border/60 py-3">
                  <div className="space-y-1">
                    {authNavItems.map((item) => {
                      const Icon = item.icon;
                      const active = item.exact
                        ? pathname === item.href
                        : pathname?.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={closeMobile}
                          className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : "text-foreground hover:bg-accent"
                          }`}
                        >
                          <Icon className="size-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-4 border-b border-border/60 py-3">
                  <div className="space-y-1">
                    <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Products
                    </p>
                    {guestProducts.map((item) => {
                      const Icon = item.icon;
                      const active =
                        item.href !== "/signup" &&
                        (item.exact
                          ? pathname === item.href
                          : pathname?.startsWith(item.href));
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          onClick={closeMobile}
                          className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : "text-foreground hover:bg-accent"
                          }`}
                        >
                          <Icon className="size-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                  <div className="space-y-1">
                    <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Solutions
                    </p>
                    {guestSolutions.map((item) => {
                      const Icon = item.icon;
                      const active =
                        item.href !== "/signup" &&
                        pathname?.startsWith(item.href);
                      return (
                        <Link
                          key={item.label}
                          href={item.href}
                          onClick={closeMobile}
                          className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : "text-foreground hover:bg-accent"
                          }`}
                        >
                          <Icon className="size-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {user ? (
                  <>
                    <Button
                      variant="outline"
                      className="w-full"
                      render={<Link href="/dashboard" onClick={closeMobile} />}
                    >
                      Dashboard
                    </Button>
                    <Button variant="default" className="w-full" onClick={handleSignOut}>
                      Sign out
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      className="w-full"
                      render={<Link href="/login" onClick={closeMobile} />}
                    >
                      Sign in
                    </Button>
                    <Button
                      className="w-full"
                      render={<Link href="/signup" onClick={closeMobile} />}
                    >
                      Get started
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Desktop Left Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border/80 bg-sidebar/90 p-4 backdrop-blur-sm md:sticky md:top-0 md:flex md:h-screen">
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 pb-4">
            <BrandLogo href={user ? "/dashboard" : "/"} onClick={closeMobile} />
            <ThemeToggle />
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto pr-1">
            {user ? (
              authNavItems.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? pathname === item.href
                  : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                      active
                        ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm shadow-primary/25"
                        : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    }`}
                  >
                    <Icon
                      className={`size-4 shrink-0 transition-transform duration-150 ${
                        active
                          ? ""
                          : "text-muted-foreground group-hover:scale-105 group-hover:text-sidebar-accent-foreground"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })
            ) : (
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Products
                  </p>
                  {guestProducts.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href !== "/signup" &&
                      (item.exact
                        ? pathname === item.href
                        : pathname?.startsWith(item.href));
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                          active
                            ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm shadow-primary/25"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                        }`}
                      >
                        <Icon
                          className={`size-4 shrink-0 transition-transform duration-150 ${
                            active
                              ? ""
                              : "text-muted-foreground group-hover:scale-105 group-hover:text-sidebar-accent-foreground"
                          }`}
                        />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>

                <div className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Solutions
                  </p>
                  {guestSolutions.map((item) => {
                    const Icon = item.icon;
                    const active =
                      item.href !== "/signup" &&
                      pathname?.startsWith(item.href);
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                          active
                            ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm shadow-primary/25"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                        }`}
                      >
                        <Icon
                          className={`size-4 shrink-0 transition-transform duration-150 ${
                            active
                              ? ""
                              : "text-muted-foreground group-hover:scale-105 group-hover:text-sidebar-accent-foreground"
                          }`}
                        />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </nav>
        </div>

        <div className="space-y-3 border-t border-sidebar-border/80 pt-4">
          {user ? (
            <>
              <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card/70 p-2.5 shadow-2xs">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-xs font-bold text-primary">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold leading-tight text-foreground">
                    {user.name || user.email}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {user.email}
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
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" render={<Link href="/login" />}>
                Sign in
              </Button>
              <Button size="sm" render={<Link href="/signup" />}>
                Get started
              </Button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
