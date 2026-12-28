import Link from "next/link";
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  Globe,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShortenerWidget } from "@/components/shortener-widget";
import { FeatureMatrix } from "@/components/feature-matrix";
import { PricingSection } from "@/components/pricing-section";
import { Footer } from "@/components/footer";

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: "Fast Dynamic Redirects",
    description:
      "Reliable, instant redirects that keep every shared link responsive across desktop and mobile.",
    tint: "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
  },
  {
    icon: ChartNoAxesCombined,
    title: "100% Real Click Analytics",
    description:
      "Every visit is recorded live — activity charts, referrers, device types, operating systems, browsers, and countries.",
    tint: "bg-cyan-500/10 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300",
  },
  {
    icon: QrCode,
    title: "Instant QR Codes (PNG & SVG)",
    description:
      "Client-side QR generation right in your browser. Guests download crisp B&W codes; signed-in users unlock custom colors and logos.",
    tint: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    icon: Lock,
    title: "Access Rules & Security",
    description:
      "Expiration dates, click limits, password protection, strict link validation, and reserved route checks.",
    tint: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    icon: Smartphone,
    title: "Smart Device Routing",
    description:
      "Send iOS visitors to the App Store, Android users to Google Play, and desktop visitors to the web using a single link.",
    tint: "bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  },
  {
    icon: Globe,
    title: "Safe Preview & Social Cards",
    description:
      "Append + to inspect any link safely before redirecting, and customize social preview titles, descriptions, and images.",
    tint: "bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border bg-grid-subtle">
          <div className="pointer-events-none absolute inset-0 hero-glow" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/10 via-background/70 to-background" />
          <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="mx-auto mb-10 max-w-3xl space-y-5 text-center">
              <div className="flex justify-center">
                <Badge variant="accent" className="px-3.5 py-1 shadow-xs">
                  Short links, QR codes &amp; real analytics
                </Badge>
              </div>
              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-6xl sm:leading-[1.08]">
                Shorten long links.
                <br />
                <span className="bg-gradient-to-r from-primary via-indigo-500 to-cyan-500 bg-clip-text text-transparent">
                  Share clean.
                </span>
              </h1>
              <p className="mx-auto max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Sqrlnk is a URL shortener and QR code generator. Shorten links
                instantly without an account, or sign in for custom slugs,
                folders, access rules, and real click analytics.
              </p>
            </div>

            <ShortenerWidget />

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Zero fake data or mock metrics
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="size-3.5 text-primary" />
                Instant dynamic redirects
              </span>
              <Link
                href="/preview"
                className="inline-flex items-center gap-1 font-medium text-foreground underline decoration-primary/50 underline-offset-4 transition-colors hover:text-primary"
              >
                Try /slug+ safe preview
                <ArrowUpRight className="size-3" />
              </Link>
            </div>
          </div>
        </section>

        {/* Core Features */}
        <section className="mx-auto max-w-6xl px-4 py-18 sm:px-6">
          <div className="mb-10 max-w-2xl space-y-3">
            <Badge variant="accent">Built for speed &amp; clarity</Badge>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Everything you need to own your links.
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group space-y-3.5 rounded-2xl border border-border bg-card p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md hover:shadow-primary/5"
                >
                  <div
                    className={`flex size-11 items-center justify-center rounded-xl ${item.tint}`}
                  >
                    <Icon className="size-5" />
                  </div>
                  <h3 className="text-base font-semibold tracking-tight text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Guest vs Authenticated Feature Matrix */}
        <div className="border-t border-border bg-muted/25">
          <FeatureMatrix />
        </div>

        {/* Pricing */}
        <div className="border-t border-border">
          <PricingSection />
        </div>

        {/* Final CTA */}
        <section className="border-t border-border bg-gradient-to-r from-primary/8 via-card to-cyan-500/8">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Ready to manage every click with real data?
              </h2>
              <p className="text-sm text-muted-foreground">
                Create a free Sqrlnk account with email or Google.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Button variant="outline" render={<Link href="/qr" />}>
                QR Generator
              </Button>
              <Button size="lg" render={<Link href="/signup" />}>
                Get started free
                <ArrowUpRight className="size-4" />
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
