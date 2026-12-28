"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QrStudio } from "@/components/qr-studio";
import { Footer } from "@/components/footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function QrPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) setIsAuthenticated(true);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <Badge variant="outline">QR Studio</Badge>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Dynamic QR Code Generator
            </h1>
            <p className="max-w-xl text-sm text-muted-foreground">
              Generate crisp client-side QR codes as PNG or SVG. Sign in to
              customize foreground/background colors, add a center brand logo,
              and frame with a CTA label.
            </p>
          </div>
          {!isAuthenticated && (
            <Button variant="outline" render={<Link href="/login" />}>
              Sign in for custom styling
            </Button>
          )}
        </div>

        <QrStudio isAuthenticated={isAuthenticated} />
      </main>
      <Footer />
    </div>
  );
}
