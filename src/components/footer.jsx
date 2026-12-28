import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

const columns = [
  {
    title: "Product",
    links: [
      { label: "URL Shortener", href: "/" },
      { label: "QR Generator", href: "/qr" },
      { label: "Link Preview", href: "/preview" },
      { label: "UTM Builder", href: "/utm-builder" },
    ],
  },
  {
    title: "Workspace",
    links: [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Analytics", href: "/dashboard/analytics" },
      { label: "Folders", href: "/dashboard/folders" },
      { label: "Smart Routing", href: "/smart-routing" },
    ],
  },
  {
    title: "Explore",
    links: [
      { label: "Pricing", href: "/pricing" },
      { label: "Reference", href: "/docs" },
      { label: "Settings", href: "/dashboard/settings" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign in", href: "/login" },
      { label: "Create account", href: "/signup" },
      { label: "Reset password", href: "/forgot-password" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border/80 bg-sidebar/60">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-6">
          <div className="space-y-3 md:col-span-2">
            <BrandLogo size="sm" />
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Shorten long links. Share clean. Create custom URLs, QR codes, and
              review real click activity in one quiet, fast workspace.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title} className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-foreground/85">
                {col.title}
              </p>
              <ul className="space-y-2">
                {col.links.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-primary"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>© 2026 Sqrlnk. All rights reserved.</p>
          <p>Safe link validation · Privacy-friendly analytics</p>
        </div>
      </div>
    </footer>
  );
}
