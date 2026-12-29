import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ExternalLink, FolderOpen } from "lucide-react";
import { isDatabaseConfigured, query, queryOne } from "@/db";
import { BrandLogo } from "@/components/brand-logo";

async function BundleContent({ slugPromise }) {
  const { slug } = await slugPromise;
  const cleanSlug = decodeURIComponent(slug || "").trim().toLowerCase();

  if (!isDatabaseConfigured()) {
    return (
      <div className="border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        Database is not configured.
      </div>
    );
  }

  const folder = await queryOne(
    `SELECT id, name, color, bundle_slug
     FROM folders
     WHERE bundle_slug = $1 AND is_public = TRUE`,
    [cleanSlug]
  );

  if (!folder) {
    notFound();
  }

  const links = await query(
    `SELECT id, slug, title, destination_url
     FROM links
     WHERE folder_id = $1
       AND is_active = TRUE
       AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
     ORDER BY created_at DESC`,
    [folder.id]
  );

  return (
    <div className="mx-auto w-full max-w-xl space-y-6 py-12">
      <div className="flex items-center gap-3">
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-white"
          style={{ backgroundColor: folder.color || "#18181b" }}
        >
          <FolderOpen className="size-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-foreground">{folder.name}</h1>
          <p className="text-xs text-muted-foreground">
            {links.length} {links.length === 1 ? "link" : "links"} in this bundle
          </p>
        </div>
      </div>

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {links.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No active links in this bundle yet.
          </div>
        ) : (
          links.map((item) => (
            <a
              key={item.id}
              href={`/${encodeURIComponent(item.slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/40"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {item.title || `/${item.slug}`}
                </p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {item.destination_url}
                </p>
              </div>
              <ExternalLink className="size-4 shrink-0 text-muted-foreground" />
            </a>
          ))
        )}
      </div>

      <div className="flex justify-center pt-4">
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

export default function PublicBundlePage({ params }) {
  return (
    <main className="min-h-[calc(100vh-4rem)] px-4">
      <Suspense
        fallback={
          <div className="mx-auto max-w-xl py-16 text-center text-sm text-muted-foreground">
            Loading bundle...
          </div>
        }
      >
        <BundleContent slugPromise={params} />
      </Suspense>
    </main>
  );
}
