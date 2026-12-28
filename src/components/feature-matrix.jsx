import { Check, Minus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const FEATURES = [
  { name: "Shorten a URL (auto-generated slug)", guest: "Yes (10/day)", auth: "Yes (higher limit)" },
  { name: "Fast Dynamic Redirects", guest: true, auth: true },
  { name: "Instant QR Code (PNG / SVG)", guest: "Standard B&W", auth: "Custom colors & logo" },
  { name: "Safe Link Preview (/slug+)", guest: true, auth: true },
  { name: "UTM Campaign Builder", guest: true, auth: true },
  { name: "Custom Slugs (/my-name)", guest: false, auth: true },
  { name: "Dashboard & Link History", guest: false, auth: true },
  { name: "Edit Destination, Slug & Title", guest: false, auth: true },
  { name: "Pause & Resume Links", guest: false, auth: true },
  { name: "Delete Links Anytime", guest: false, auth: true },
  { name: "Color-coded Folders & Search", guest: false, auth: true },
  { name: "Expiration Dates", guest: false, auth: true },
  { name: "Click Limits", guest: false, auth: true },
  { name: "Password-Protected Links", guest: false, auth: true },
  { name: "Smart Device Routing (iOS / Android)", guest: false, auth: true },
  { name: "Click Count", guest: "Via /slug+ preview", auth: "Live in dashboard" },
  { name: "Analytics (charts, referrers, devices, OS)", guest: false, auth: true },
  { name: "Custom Social Previews", guest: false, auth: true },
  { name: "Bulk CSV Upload & Export", guest: false, auth: true },
  { name: "Bio Link Page", guest: false, auth: true },
];

function CellValue({ value }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
        <Check className="size-3.5" />
        Yes
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Minus className="size-3.5" />
        No
      </span>
    );
  }
  return <span className="text-xs font-medium text-foreground">{value}</span>;
}

export function FeatureMatrix() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="mb-8 max-w-2xl space-y-3">
        <Badge variant="secondary">Comparison</Badge>
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Simple for guests. Full control when signed in.
        </h2>
        <p className="text-sm text-muted-foreground sm:text-base">
          Shorten right away without an account, or sign in to organize links,
          protect destinations, and follow real click activity.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead className="w-[50%]">Feature</TableHead>
              <TableHead>Guest</TableHead>
              <TableHead>Signed In</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {FEATURES.map((f) => (
              <TableRow key={f.name}>
                <TableCell className="text-sm font-medium text-foreground">
                  {f.name}
                </TableCell>
                <TableCell>
                  <CellValue value={f.guest} />
                </TableCell>
                <TableCell>
                  <CellValue value={f.auth} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
