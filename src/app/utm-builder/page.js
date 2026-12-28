"use client";

import { useRouter } from "next/navigation";
import { UtmBuilderPanel } from "@/components/utm-builder-panel";
import { Footer } from "@/components/footer";
import { Badge } from "@/components/ui/badge";

export default function UtmBuilderPage() {
  const router = useRouter();

  const handleShorten = async (builtUrl) => {
    const encoded = encodeURIComponent(builtUrl);
    router.push(`/?url=${encoded}`);
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-8 space-y-2">
          <Badge variant="outline">Campaign Tool</Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            UTM Parameter Builder
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Append clean, trackable UTM parameters to any http:// or https://
            destination URL right in your browser, then shorten it with Sqrlnk.
          </p>
        </div>

        <UtmBuilderPanel onUseUrl={handleShorten} />
      </main>
      <Footer />
    </div>
  );
}
