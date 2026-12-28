import Link from "next/link";
import { ArrowRight, Globe, Smartphone, Split } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Footer } from "@/components/footer";

const rules = [
  {
    icon: Smartphone,
    title: "iOS & Android Device Routing",
    description:
      "Send iOS visitors to the App Store, Android visitors to Google Play, and desktop visitors to your web destination using one Sqrlnk URL.",
  },
  {
    icon: Globe,
    title: "Geo-Targeting by Country",
    description:
      "Route clicks using real edge country headers (ISO 3166-1 alpha-2 codes) to localized landing pages without slowing down redirects.",
  },
  {
    icon: Split,
    title: "A/B Split Testing",
    description:
      "Split traffic between a primary destination and a variant URL with configurable percentage weighting, while recording real click events.",
  },
];

export default function SmartRoutingPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
        <div className="max-w-2xl space-y-3">
          <Badge variant="outline">Smart Routing</Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            One link. The right destination for every visitor.
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Sqrlnk evaluates device OS, country headers, and A/B split weights
            on the server before issuing a dynamic HTTP 302 redirect.
          </p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {rules.map((rule) => {
            const Icon = rule.icon;
            return (
              <div key={rule.title} className="space-y-3 rounded-2xl border border-border bg-card p-6 shadow-xs transition-all hover:border-primary/35">
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
                <h2 className="text-base font-semibold">{rule.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {rule.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-gradient-to-r from-primary/6 via-card to-cyan-500/6 p-6 shadow-xs">
          <div className="flex-1 space-y-1">
            <p className="text-sm font-semibold">Ready to configure routing rules?</p>
            <p className="text-xs text-muted-foreground">
              Open your dashboard and edit any link to add iOS, Android, or A/B split URLs.
            </p>
          </div>
          <Button render={<Link href="/dashboard" />}>
            Open Dashboard
            <ArrowRight className="size-3.5" />
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
