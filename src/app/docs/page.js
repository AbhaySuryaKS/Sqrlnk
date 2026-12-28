import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Footer } from "@/components/footer";

const ENDPOINTS = [
  { method: "GET", path: "/:slug", auth: "Public", desc: "Checks link rules, records the visit, and redirects to the destination." },
  { method: "GET", path: "/:slug+", auth: "Public", desc: "Displays safe destination preview details and click count." },
  { method: "POST", path: "/api/links", auth: "Optional", desc: "Creates a new short link for guests or signed-in accounts." },
  { method: "GET", path: "/api/links", auth: "Signed in", desc: "Lists your saved links with search, folder, and status filters." },
  { method: "GET", path: "/api/links/:id", auth: "Signed in", desc: "Returns details for a single link you own." },
  { method: "PATCH", path: "/api/links/:id", auth: "Signed in", desc: "Updates destination, slug, title, folder, rules, or active state." },
  { method: "DELETE", path: "/api/links/:id", auth: "Signed in", desc: "Permanently removes a link you own." },
  { method: "GET", path: "/api/links/:id/analytics", auth: "Signed in", desc: "Returns real click timeline, referrers, devices, OS, browsers, and countries." },
  { method: "POST", path: "/api/links/:id/health", auth: "Signed in", desc: "Checks whether the destination URL is reachable." },
  { method: "POST", path: "/api/links/bulk", auth: "Signed in", desc: "Creates multiple links at once from uploaded CSV data." },
  { method: "GET", path: "/api/links/export", auth: "Signed in", desc: "Downloads all your links as a CSV file." },
  { method: "GET", path: "/api/folders", auth: "Signed in", desc: "Lists your folders and link counts." },
  { method: "POST", path: "/api/folders", auth: "Signed in", desc: "Creates a new color-coded folder." },
  { method: "GET", path: "/api/analytics", auth: "Signed in", desc: "Workspace-wide click analytics across your links." },
];

export const metadata = {
  title: "Reference — Sqrlnk",
  description: "Overview of Sqrlnk links, previews, and endpoints.",
};

export default function DocsPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-10 px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2.5">
            <Badge variant="secondary">Reference</Badge>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Link &amp; Route Reference
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Overview of public link routes and signed-in actions available in
              your Sqrlnk workspace.
            </p>
          </div>
          <Button variant="outline" render={<Link href="/dashboard" />}>
            Open Dashboard
          </Button>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Method</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Access</TableHead>
                <TableHead>Description</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ENDPOINTS.map((ep) => (
                <TableRow key={`${ep.method}-${ep.path}`}>
                  <TableCell>
                    <Badge
                      variant={
                        ep.method === "DELETE"
                          ? "destructive"
                          : ep.method === "POST"
                          ? "default"
                          : ep.method === "PATCH"
                          ? "warning"
                          : "secondary"
                      }
                    >
                      {ep.method}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs font-medium whitespace-nowrap">
                    {ep.path}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {ep.auth}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {ep.desc}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </main>
      <Footer />
    </div>
  );
}
