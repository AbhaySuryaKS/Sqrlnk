"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Link2,
  QrCode,
  ChartNoAxesCombined,
  Smartphone,
  Tag,
  Menu,
  X,
  ChevronDown,
  FileText,
  FolderOpen,
  Globe,
  LayoutDashboard,
  LogOut,
  Settings,
} from "lucide-react";

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

const products = [
  {
    title: "URL Shortener",
    description: "Turn long URLs into clean, shareable links.",
    href: "/",
    icon: Link2,
  },
  {
    title: "QR Generator",
    description: "Create customizable PNG & SVG QR codes.",
    href: "/qr",
    icon: QrCode,
  },
  {
    title: "Link Preview",
    description: "Inspect destinations before redirecting (/slug+).",
    href: "/preview",
    icon: Globe,
  },
  {
    title: "Public Share",
    description: "Share text (50k chars) & files (up to 15 MB zip).",
    href: "/share",
    icon: FileText,
  },
];

const solutions = [
  {
    title: "Link Analytics",
    description: "Real clicks, referrers, devices, and OS.",
    href: "/dashboard/analytics",
    icon: ChartNoAxesCombined,
  },
  {
    title: "UTM Builder",
    description: "Build trackable campaign URLs.",
    href: "/utm-builder",
    icon: Tag,
  },
  {
    title: "Smart Routing",
    description: "Route visitors based on device or region.",
    href: "/smart-routing",
    icon: Smartphone,
  },
];

const workspaceItems = [
  { href: "/dashboard", label: "Links", icon: Link2, exact: true },
  { href: "/dashboard/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { href: "/dashboard/folders", label: "Folders", icon: FolderOpen },
  { href: "/dashboard/qr", label: "QR Generator", icon: QrCode },
  { href: "/dashboard/shares", label: "Shares", icon: FileText },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

function MenuList({ items }) {
  return (
    <ul className="w-[320px] space-y-1 p-2">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.title}>
            <NavigationMenuLink
              render={<Link href={item.href} />}
              className="group flex items-start gap-3 rounded-lg p-2.5 transition-colors hover:bg-accent"
            >
              <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground transition-colors group-hover:border-primary/35 group-hover:bg-primary/10 group-hover:text-primary">
                <Icon size={17} strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium leading-none text-foreground">
                  {item.title}
                </p>
                <p className="mt-1.5 text-xs leading-snug text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </NavigationMenuLink>
          </li>
        );
      })}
    </ul>
  );
}

function MobileSection({ title, items, open, onToggle, onNavigate }) {
  return (
    <div className="border-b border-border/60">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-3.5 text-sm font-medium text-foreground"
      >
        {title}
        <ChevronDown
          size={16}
          className={`text-muted-foreground transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      <div
        className={`grid transition-all duration-200 ease-out ${
          open ? "grid-rows-[1fr] pb-2 opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.href}
                onClick={onNavigate}
                className="flex items-center gap-3 px-2 py-2.5 transition-colors hover:bg-accent"
              >
                <Icon size={16} className="shrink-0 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {item.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("");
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
        setActiveSection("");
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
        setActiveSection("");
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setActiveSection("");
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
    setActiveSection("");
  };

  const toggleSection = (section) => {
    setActiveSection((current) => (current === section ? "" : section));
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

  // Hide global marketing navbar on bio pages for a clean profile look
  if (pathname?.startsWith("/bio/")) {
    return null;
  }

  const isFullWidth =
    pathname?.startsWith("/dashboard") || pathname?.startsWith("/share");

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/85 backdrop-blur-md"
    >
      <div
        className={`flex h-16 items-center justify-between px-4 sm:px-6 ${
          isFullWidth ? "w-full" : "mx-auto max-w-6xl"
        }`}
      >
        <BrandLogo href={user ? "/dashboard" : "/"} onClick={closeMobile} />

        <NavigationMenu className="hidden md:flex">
          <NavigationMenuList className="gap-0.5">
            <NavigationMenuItem>
              <NavigationMenuTrigger className="h-9 bg-transparent px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                Products
              </NavigationMenuTrigger>
              <NavigationMenuContent>
                <MenuList items={products} />
              </NavigationMenuContent>
            </NavigationMenuItem>

            <NavigationMenuItem>
              <NavigationMenuTrigger className="h-9 bg-transparent px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground">
                Solutions
              </NavigationMenuTrigger>
              <NavigationMenuContent>
                <MenuList items={solutions} />
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />

          {user ? (
            <>
              <Button variant="outline" size="sm" render={<Link href="/dashboard" />}>
                <LayoutDashboard className="size-3.5" />
                Dashboard
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="size-4" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" render={<Link href="/login" />}>
                Sign in
              </Button>
              <Button size="sm" render={<Link href="/signup" />}>
                Get started
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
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
        <div className="max-h-[calc(100dvh-64px)] overflow-y-auto border-t border-border/60 bg-background md:hidden">
          <div className="mx-auto max-w-6xl px-4 pt-2 pb-5">
            {user && (
              <div className="border-b border-border/60 py-3">
                <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Workspace
                </p>
                <div className="space-y-1">
                  {workspaceItems.map((item) => {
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
            )}

            <MobileSection
              title="Products"
              items={products}
              open={activeSection === "Products"}
              onToggle={() => toggleSection("Products")}
              onNavigate={closeMobile}
            />
            <MobileSection
              title="Solutions"
              items={solutions}
              open={activeSection === "Solutions"}
              onToggle={() => toggleSection("Solutions")}
              onNavigate={closeMobile}
            />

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
  );
}
