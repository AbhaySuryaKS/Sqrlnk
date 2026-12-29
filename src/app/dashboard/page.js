"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Papa from "papaparse";
import {
  Activity,
  BarChart3,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  Link2,
  Lock,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LinkEditorDialog } from "@/components/link-editor-dialog";
import { QrCodeDisplay } from "@/components/qr-studio";
import { useToast } from "@/components/ui/toast";
import { formatNumber, formatRelativeDate } from "@/lib/validators";

export default function DashboardPage() {
  const toast = useToast();
  const [links, setLinks] = useState([]);
  const [folders, setFolders] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [folderFilter, setFolderFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [copiedId, setCopiedId] = useState(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingLink, setEditingLink] = useState(null);
  const [qrLink, setQrLink] = useState(null);
  const [linkToDelete, setLinkToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [healthLoadingId, setHealthLoadingId] = useState(null);
  const [bulkHealthLoading, setBulkHealthLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [qrZipLoading, setQrZipLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (folderFilter) qs.set("folder_id", folderFilter);
      if (statusFilter !== "all") qs.set("status", statusFilter);

      const [linksRes, foldersRes, analyticsRes] = await Promise.all([
        fetch(`/api/links?${qs.toString()}`),
        fetch("/api/folders"),
        fetch("/api/analytics?range=30d"),
      ]);

      if (linksRes.ok) {
        const lJson = await linksRes.json();
        setLinks(lJson.links || []);
      } else {
        const err = await linksRes.json().catch(() => ({}));
        toast.error(err.error || "Could not load links.");
      }

      if (foldersRes.ok) {
        const fJson = await foldersRes.json();
        setFolders(fJson.folders || []);
      }

      if (analyticsRes.ok) {
        const aJson = await analyticsRes.json();
        setSummary(aJson.summary || null);
      }
    } catch {
      toast.error("Network error while loading dashboard.");
    } finally {
      setLoading(false);
    }
  }, [search, folderFilter, statusFilter, toast]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const copyShortUrl = async (link) => {
    await navigator.clipboard.writeText(link.short_url);
    setCopiedId(link.id);
    toast.success(`Copied /${link.slug} to clipboard.`);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const toggleActive = async (link) => {
    const res = await fetch(`/api/links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !link.is_active }),
    });
    if (res.ok) {
      toast.success(link.is_active ? `Paused /${link.slug}.` : `Activated /${link.slug}.`);
      loadData();
    } else {
      toast.error("Could not update link status.");
    }
  };

  const deleteLink = (link) => {
    setLinkToDelete(link);
  };

  const confirmDeleteLink = async () => {
    if (!linkToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/links/${linkToDelete.id}`, { method: "DELETE" });
      if (res.ok) {
        toast.success(`Deleted /${linkToDelete.slug}.`);
        setLinkToDelete(null);
        loadData();
      } else {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Could not delete link.");
      }
    } catch {
      toast.error("Network error while deleting link.");
    } finally {
      setDeleting(false);
    }
  };

  const checkHealth = async (link) => {
    setHealthLoadingId(link.id);
    try {
      const res = await fetch(`/api/links/${link.id}/health`, { method: "POST" });
      if (res.ok) loadData();
    } finally {
      setHealthLoadingId(null);
    }
  };

  const handleBulkCsv = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkStatus(null);
    setBulkLoading(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const rows = (results.data || []).map((r) => ({
            destination_url: r.destination_url || r.url || r.URL || "",
            slug: r.slug || r.Slug || "",
            title: r.title || r.Title || "",
          }));
          const res = await fetch("/api/links/bulk", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ links: rows }),
          });
          const data = await res.json();
          if (!res.ok) {
            setBulkStatus({ error: data.error || "Bulk upload failed." });
          } else {
            setBulkStatus({
              createdCount: data.created?.length || 0,
              errors: data.errors || [],
            });
            loadData();
          }
        } catch {
          setBulkStatus({ error: "Network error during bulk upload." });
        } finally {
          setBulkLoading(false);
        }
      },
      error: () => {
        setBulkStatus({ error: "Could not parse CSV file." });
        setBulkLoading(false);
      },
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === displayedLinks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(displayedLinks.map((l) => l.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const downloadQrZip = async () => {
    if (selectedIds.length === 0) return;
    setQrZipLoading(true);
    try {
      const res = await fetch("/api/links/qr-zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        toast.error(j.error || "Could not export QR ZIP.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sqrlnk-qrs.zip";
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${selectedIds.length} QR codes.`);
    } catch {
      toast.error("Failed to download QR ZIP.");
    } finally {
      setQrZipLoading(false);
    }
  };

  const runBulkHealthCheck = async () => {
    setBulkHealthLoading(true);
    try {
      const res = await fetch("/api/links/health-bulk", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Bulk health check failed.");
        return;
      }
      toast.success(
        `Checked ${json.checked} link${json.checked === 1 ? "" : "s"}${
          json.broken > 0 ? ` (${json.broken} broken)` : " — all healthy"
        }.`
      );
      loadData();
    } catch {
      toast.error("Network error during health check.");
    } finally {
      setBulkHealthLoading(false);
    }
  };

  const displayedLinks =
    statusFilter === "broken"
      ? links.filter(
          (l) =>
            l.last_health_status != null &&
            (l.last_health_status === 0 || l.last_health_status >= 400)
        )
      : links;

  const getStatusBadge = (link) => {
    const expired = link.expires_at && new Date(link.expires_at) <= new Date();
    const limited =
      link.max_clicks != null && Number(link.click_count) >= Number(link.max_clicks);
    if (!link.is_active) return <Badge variant="warning">Paused</Badge>;
    if (expired) return <Badge variant="destructive">Expired</Badge>;
    if (limited) return <Badge variant="destructive">Limit Hit</Badge>;
    return <Badge variant="success">Active</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Links</h1>
          <p className="text-sm text-muted-foreground">
            Short URLs, routing rules, and click totals.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {selectedIds.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={downloadQrZip}
              loading={qrZipLoading}
            >
              <FileArchive className="size-3.5" />
              QRs ({selectedIds.length})
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={runBulkHealthCheck}
            loading={bulkHealthLoading}
          >
            <Activity className="size-3.5" />
            Check Health
          </Button>
          <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)}>
            <Upload className="size-3.5" />
            Bulk CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<a href="/api/links/export" download />}
          >
            <Download className="size-3.5" />
            Export
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            className="elastic-pull"
            onClick={() => {
              setLoading(true);
              loadData();
            }}
            title="Refresh"
            aria-label="Refresh links"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingLink(null);
              setEditorOpen(true);
            }}
          >
            <Plus className="size-3.5" />
            New Link
          </Button>
        </div>
      </div>

      {/* Real KPI Summary */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-indigo-500/40 hover:shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Total Links
            </p>
            <span className="flex size-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Link2 className="size-3.5" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight">
            {loading && !summary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              formatNumber(summary?.total_links ?? 0)
            )}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-emerald-500/40 hover:shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Active Links
            </p>
            <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Activity className="size-3.5" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight">
            {loading && !summary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              formatNumber(summary?.active_links ?? 0)
            )}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-cyan-500/40 hover:shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              All-Time Clicks
            </p>
            <span className="flex size-7 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-400">
              <BarChart3 className="size-3.5" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight">
            {loading && !summary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              formatNumber(summary?.all_time_clicks ?? 0)
            )}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-amber-500/40 hover:shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Clicks (Last 24h)
            </p>
            <span className="flex size-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <Clock className="size-3.5" />
            </span>
          </div>
          <div className="mt-2.5 text-2xl font-bold tracking-tight">
            {loading && !summary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              formatNumber(summary?.clicks_24h ?? 0)
            )}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full transition-all duration-300 ease-out sm:w-56 sm:focus-within:w-80">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input
            placeholder="Search slug, title, URL..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <NativeSelect
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            aria-label="Filter by folder"
          >
            <option value="">All folders</option>
            <option value="none">Unfiled</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.link_count})
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="expired">Expired</option>
            <option value="broken">Broken (4xx/5xx)</option>
          </NativeSelect>
        </div>
      </div>

      {/* Links Table */}
      <div className="animate-skeleton-handoff overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        {loading ? (
          <div className="space-y-3 p-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : links.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <p className="text-sm font-semibold text-foreground">No links yet</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Create your first short link with a custom slug, QR style, or
              access rule. Real clicks will appear here immediately.
            </p>
            <Button
              size="sm"
              className="mt-4"
              onClick={() => {
                setEditingLink(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="size-3.5" />
              Create your first link
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    checked={
                      displayedLinks.length > 0 &&
                      selectedIds.length === displayedLinks.length
                    }
                    onChange={toggleSelectAll}
                    aria-label="Select all links"
                    className="cursor-pointer"
                  />
                </TableHead>
                <TableHead>Short Link</TableHead>
                <TableHead>Folder</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Clicks</TableHead>
                <TableHead>Health</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedLinks.map((link) => (
                <TableRow key={link.id}>
                  <TableCell>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(link.id)}
                      onChange={() => toggleSelectOne(link.id)}
                      aria-label={`Select /${link.slug}`}
                      className="cursor-pointer"
                    />
                  </TableCell>
                  <TableCell className="max-w-[280px]">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/dashboard/links/${link.id}`}
                        className="font-mono text-xs font-semibold text-primary hover:underline"
                      >
                        /{link.slug}
                      </Link>
                      {link.is_password_protected && (
                        <Lock className="size-3 text-muted-foreground" title="Password protected" />
                      )}
                      <button
                        type="button"
                        onClick={() => copyShortUrl(link)}
                        className="text-muted-foreground hover:text-foreground"
                        title="Copy short URL"
                      >
                        {copiedId === link.id ? (
                          <Check className="size-3 text-emerald-500" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                      </button>
                    </div>
                    {link.title && (
                      <p className="truncate text-xs font-medium text-foreground/90">
                        {link.title}
                      </p>
                    )}
                    <p className="truncate text-[11px] text-muted-foreground">
                      {link.destination_url}
                    </p>
                  </TableCell>
                  <TableCell>
                    {link.folder_name ? (
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: link.folder_color || "#18181b" }}
                        />
                        {link.folder_name}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>{getStatusBadge(link)}</TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold">
                    <Link
                      href={`/dashboard/links/${link.id}`}
                      className="hover:underline"
                    >
                      {formatNumber(link.click_count)}
                    </Link>
                    {link.max_clicks ? (
                      <span className="text-muted-foreground">
                        /{formatNumber(link.max_clicks)}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => checkHealth(link)}
                      disabled={healthLoadingId === link.id}
                      className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-border hover:text-foreground"
                      title="Run live HTTP status check"
                    >
                      <Activity className="size-3" />
                      {healthLoadingId === link.id
                        ? "..."
                        : link.last_health_status
                        ? link.last_health_status
                        : "Check"}
                    </button>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatRelativeDate(link.created_at)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Analytics"
                        render={<Link href={`/dashboard/links/${link.id}`} />}
                      >
                        <BarChart3 className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Safe preview"
                        render={<Link href={`/preview/${link.slug}`} />}
                      >
                        <ExternalLink className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="QR code"
                        onClick={() => setQrLink(link)}
                      >
                        <QrCode className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title={link.is_active ? "Pause link" : "Resume link"}
                        onClick={() => toggleActive(link)}
                      >
                        {link.is_active ? (
                          <Pause className="size-3.5" />
                        ) : (
                          <Play className="size-3.5" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Edit link"
                        onClick={() => {
                          setEditingLink(link);
                          setEditorOpen(true);
                        }}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Delete link"
                        onClick={() => deleteLink(link)}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Create/Edit Link Dialog */}
      <LinkEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        link={editingLink}
        folders={folders}
        onSaved={loadData}
      />

      {/* QR Dialog */}
      <Dialog open={Boolean(qrLink)} onOpenChange={(o) => !o && setQrLink(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>QR Code — /{qrLink?.slug}</DialogTitle>
            <DialogDescription className="truncate font-mono text-xs">
              {qrLink?.short_url}
            </DialogDescription>
          </DialogHeader>
          {qrLink && (
            <QrCodeDisplay
              value={qrLink.short_url}
              size={220}
              fgColor={qrLink.qr_fg_color || "#000000"}
              bgColor={qrLink.qr_bg_color || "#ffffff"}
              logoUrl={qrLink.qr_logo_url || ""}
              filename={`sqrlnk-${qrLink.slug}`}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk CSV Dialog */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Shorten (CSV Upload)</DialogTitle>
            <DialogDescription>
              Upload a CSV file with columns{" "}
              <code className="font-mono">destination_url</code> (required),{" "}
              <code className="font-mono">slug</code> (optional), and{" "}
              <code className="font-mono">title</code> (optional). Up to 100 rows.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <label className="flex h-28 cursor-pointer flex-col items-center justify-center border border-dashed border-border bg-muted/30 text-center transition-colors hover:bg-muted/60">
              <Upload className="mb-2 size-5 text-muted-foreground" />
              <span className="text-xs font-medium">
                {bulkLoading ? "Uploading & creating links..." : "Choose CSV file"}
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleBulkCsv}
                disabled={bulkLoading}
                className="hidden"
              />
            </label>

            {bulkStatus?.error && (
              <Alert variant="destructive">
                <AlertDescription>{bulkStatus.error}</AlertDescription>
              </Alert>
            )}

            {bulkStatus && bulkStatus.createdCount !== undefined && (
              <div className="space-y-2 border border-border bg-muted/20 p-3 text-xs">
                <p className="font-semibold text-foreground">
                  Created {bulkStatus.createdCount} link
                  {bulkStatus.createdCount === 1 ? "" : "s"}.
                </p>
                {bulkStatus.errors?.length > 0 && (
                  <ul className="space-y-1 text-destructive">
                    {bulkStatus.errors.slice(0, 5).map((er) => (
                      <li key={er.row}>
                        Row {er.row}: {er.error}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Link Confirmation Dialog */}
      <Dialog
        open={Boolean(linkToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setLinkToDelete(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete link</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete{" "}
              <span className="font-mono font-semibold text-foreground">
                /{linkToDelete?.slug}
              </span>{" "}
              and all of its click events?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLinkToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDeleteLink}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
