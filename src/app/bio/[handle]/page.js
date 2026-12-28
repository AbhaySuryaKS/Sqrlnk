import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { isDatabaseConfigured, queryOne } from "@/db";
import { BrandLogo } from "@/components/brand-logo";

async function BioContent({ handlePromise }) {
  const { handle } = await handlePromise;
  const cleanHandle = String(handle || "").replace(/^@/, "").toLowerCase();

  if (!isDatabaseConfigured()) {
    return (
      <div className="border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          Database is not configured yet.
        </p>
      </div>
    );
  }

  const page = await queryOne(
    `SELECT handle, display_name, bio, avatar_url, theme, links
     FROM bio_pages
     WHERE handle = $1`,
    [cleanHandle]
  );

  if (!page) {
    notFound();
  }

  const items = Array.isArray(page.links) ? page.links : [];

  return (
    <div className="mx-auto w-full max-w-md space-y-6 py-12">
      <div className="space-y-3 text-center">
        {page.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={page.avatar_url}
            alt={page.display_name || page.handle}
            className="mx-auto size-20 rounded-full border border-border object-cover"
          />
        ) : (
          <div className="mx-auto flex size-20 items-center justify-center rounded-full border border-border bg-muted text-2xl font-bold uppercase">
            {(page.display_name || page.handle).slice(0, 1)}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {page.display_name || `@${page.handle}`}
          </h1>
          <p className="font-mono text-xs text-muted-foreground">@{page.handle}</p>
        </div>
        {page.bio && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {page.bio}
          </p>
        )}
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            No links published yet.
          </div>
        ) : (
          items.map((item, idx) => (
            <a
              key={`${item.url}-${idx}`}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between border border-border bg-card px-5 py-4 text-sm font-medium transition-colors hover:bg-accent"
            >
              <span className="truncate">{item.label || item.url}</span>
              <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
            </a>
          ))
        )}
      </div>

      <div className="flex justify-center pt-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
        >
          <span>Powered by</span>
          <BrandLogo href="" size="sm" />
        </Link>
      </div>
    </div>
  );
}

export default function BioPage({ params }) {
  return (
    <main className="min-h-[calc(100vh-4rem)] px-4">
      <Suspense
        fallback={
          <div className="mx-auto max-w-md py-16 text-center text-sm text-muted-foreground">
            Loading profile...
          </div>
        }
      >
        <BioContent handlePromise={params} />
      </Suspense>
    </main>
  );
}
