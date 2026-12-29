"use client";

import { Suspense, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QrCodeDisplay } from "@/components/qr-studio";
import { Footer } from "@/components/footer";
import { useToast } from "@/components/ui/toast";

const emptySubscribe = () => () => {};

function ShareReadyContent() {
  const searchParams = useSearchParams();
  const toast = useToast();
  const slug = searchParams.get("slug") || "";
  const [copied, setCopied] = useState(false);

  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ""
  );
  const hash = useSyncExternalStore(
    emptySubscribe,
    () => window.location.hash || "",
    () => ""
  );

  if (!slug) {
    return (
      <main className="w-full flex-1 px-4 py-12 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-lg space-y-4 rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-xl font-bold text-foreground">No share specified</h1>
          <p className="text-sm text-muted-foreground">
            Create a new public text or file share to get a link.
          </p>
          <Button render={<Link href="/share" />}>Create a share</Button>
        </div>
      </main>
    );
  }

  const relativeUrl = `/share/${encodeURIComponent(slug)}${hash}`;
  const fullUrl = origin ? `${origin}${relativeUrl}` : relativeUrl;
  const isEncrypted = hash.includes("key=");

  const copyShareUrl = async () => {
    await navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    toast.success("Share link copied to clipboard.");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <main className="w-full flex-1 px-4 py-8 sm:px-8 lg:px-12">
      <div className="grid gap-8 py-4 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
              Your public share is ready
            </h1>
            <p className="text-sm text-muted-foreground">
              {isEncrypted
                ? "Encrypted in your browser (AES-256-GCM). Keep the full URL including #key= to decrypt."
                : "Anyone with this link can view the note or download the files."}
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href={relativeUrl}
              className="truncate font-mono text-sm font-semibold text-primary hover:underline"
            >
              {fullUrl}
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={copyShareUrl}>
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? "Copied" : "Copy Link"}
              </Button>
              <Button size="sm" render={<Link href={relativeUrl} />}>
                Open Share
              </Button>
            </div>
          </div>

          <Button variant="ghost" size="sm" render={<Link href="/share" />}>
            Create another share
          </Button>
        </div>

        <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card p-5">
          <p className="mb-3 text-xs font-medium text-muted-foreground">
            Scan QR to open on phone
          </p>
          <QrCodeDisplay
            value={fullUrl}
            size={165}
            filename={`sqrlnk-share-${slug}`}
          />
        </div>
      </div>
    </main>
  );
}

export default function ShareViewReadyPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <Suspense
        fallback={
          <main className="w-full flex-1 px-4 py-8 sm:px-8 lg:px-12">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="mt-4 h-32 w-full rounded-xl" />
          </main>
        }
      >
        <ShareReadyContent />
      </Suspense>
      <Footer />
    </div>
  );
}
