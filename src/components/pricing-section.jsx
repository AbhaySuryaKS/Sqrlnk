"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

const TIERS = [
  {
    id: "guest",
    name: "Guest",
    audience: "Casual visitors",
    monthlyUsd: 0,
    monthlyInr: 0,
    cta: "Shorten now",
    href: "/",
    features: [
      "Auto-generated slugs",
      "Standard B&W QR code (PNG / SVG)",
      "UTM campaign builder",
      "Safe /slug+ link preview",
      "10 links per day",
    ],
  },
  {
    id: "free",
    name: "Free",
    audience: "Students, hobbyists, solo creators",
    monthlyUsd: 0,
    monthlyInr: 0,
    cta: "Create free account",
    href: "/signup",
    features: [
      "50 active links/month",
      "Custom slugs",
      "Full editing + 3 folders",
      "Custom QR colors & styling",
      "7-day click analytics",
      "CSV export",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    audience: "Creators, freelancers, marketers",
    monthlyUsd: 9,
    monthlyInr: 399,
    highlighted: true,
    cta: "Start with Pro",
    href: "/signup",
    features: [
      "1,000 active links/month",
      "3 custom domains",
      "1 Bio Link page",
      "Password protection & expiry",
      "Click limits & device routing",
      "Custom social link cards",
      "QR center logo upload",
      "1-year analytics + CSV export",
      "Bulk CSV upload & health checks",
    ],
  },
  {
    id: "business",
    name: "Business",
    audience: "Startups, agencies, growth teams",
    monthlyUsd: 29,
    monthlyInr: 1499,
    cta: "Get Business",
    href: "/signup",
    features: [
      "Unlimited active links",
      "15 custom domains",
      "5 team seats",
      "A/B split testing",
      "Retargeting tags",
      "Real-time alerts",
      "Broken-link monitor",
      "Unlimited analytics history",
      "Priority support",
    ],
  },
];

export function PricingSection({ showHeading = true }) {
  const [annual, setAnnual] = useState(false);
  const [currency, setCurrency] = useState("USD");

  const formatPrice = (tier) => {
    const base = currency === "INR" ? tier.monthlyInr : tier.monthlyUsd;
    if (base === 0) return currency === "INR" ? "₹0" : "$0";
    const price = annual ? Math.round(base * 0.8) : base;
    return currency === "INR" ? `₹${price.toLocaleString("en-IN")}` : `$${price}`;
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      {showHeading && (
        <div className="mb-10 max-w-2xl space-y-3">
          <Badge variant="secondary">Pricing</Badge>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Clear, honest plans.
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Start instantly as a guest or create an account to unlock custom
            slugs, analytics, folders, and access rules.
          </p>
        </div>
      )}

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <span
            className={`text-xs font-semibold uppercase tracking-wider ${
              !annual ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            Monthly
          </span>
          <Switch checked={annual} onCheckedChange={setAnnual} aria-label="Annual billing" />
          <span
            className={`text-xs font-semibold uppercase tracking-wider ${
              annual ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            Annual
          </span>
          <Badge variant="success">Save 20%</Badge>
        </div>

        <div className="inline-flex overflow-hidden rounded-lg border border-border bg-muted/50 p-0.5">
          <button
            type="button"
            onClick={() => setCurrency("USD")}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold tracking-wider transition-all ${
              currency === "USD"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            USD ($)
          </button>
          <button
            type="button"
            onClick={() => setCurrency("INR")}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold tracking-wider transition-all ${
              currency === "INR"
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            INR (₹)
          </button>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {TIERS.map((tier) => (
          <div
            key={tier.id}
            className={`flex flex-col justify-between rounded-2xl border p-6 transition-all duration-200 hover:-translate-y-0.5 ${
              tier.highlighted
                ? "border-primary bg-gradient-to-b from-primary/8 via-card to-card shadow-lg shadow-primary/10 ring-1 ring-primary/40"
                : "border-border bg-card shadow-xs hover:border-primary/30"
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold tracking-tight">{tier.name}</h3>
                {tier.highlighted && <Badge>Popular</Badge>}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {tier.audience}
              </p>

              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-3xl font-bold tracking-tight">
                  {formatPrice(tier)}
                </span>
                <span className="text-xs text-muted-foreground">/ mo</span>
              </div>
              {annual && tier.monthlyUsd > 0 && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Billed annually (20% off)
                </p>
              )}

              <ul className="mt-6 space-y-2.5 border-t border-border/70 pt-5">
                {tier.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2 text-xs leading-relaxed">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span className="text-muted-foreground">{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <Button
                variant={tier.highlighted ? "default" : "outline"}
                className="w-full"
                render={<Link href={tier.href} />}
              >
                {tier.cta}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
