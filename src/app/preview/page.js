"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Footer } from "@/components/footer";

export default function PreviewLookupPage() {
  const [slug, setSlug] = useState("");
  const router = useRouter();

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = slug
      .trim()
      .replace(/^https?:\/\/[^/]+\//i, "")
      .replace(/^\//, "")
      .replace(/\+$/, "")
      .toLowerCase();
    if (!cleaned) return;
    router.push(`/preview/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <div className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <div className="space-y-2">
            <Badge variant="outline">Safe Preview Mode</Badge>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Inspect a link before you click
            </h1>
            <p className="text-sm text-muted-foreground">
              Append <code className="font-mono text-foreground">+</code> to any
              Sqrlnk short URL (like{" "}
              <code className="font-mono text-foreground">/my-slug+</code>) or
              enter the slug below to see its real destination, status, and live
              click count.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <Label htmlFor="preview-slug">Short link or slug</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="preview-slug"
                placeholder="my-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="font-mono"
                required
              />
              <Button type="submit" className="shrink-0">
                <Search className="size-3.5" />
                Inspect
              </Button>
            </div>
          </form>

          <div className="flex items-start gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-foreground" />
            <p>
              Preview lookups never log a click event and never redirect you
              automatically.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
