"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, FileText, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
import { useToast } from "@/components/ui/toast";
import { formatRelativeDate } from "@/lib/validators";

function formatSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function ShareHistoryList({
  title = "Your Active Shares",
  showCreateButton = false,
}) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [shares, setShares] = useState([]);
  const [folders, setFolders] = useState([]);
  const [folderFilter, setFolderFilter] = useState("all");
  const [copiedSlug, setCopiedSlug] = useState(null);

  const loadShares = useCallback(async () => {
    try {
      const res = await fetch("/api/share");
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Could not load shares.");
        return;
      }
      const data = await res.json();
      setShares(data.shares || []);
    } catch {
      toast.error("Network error while loading shares.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    fetch("/api/folders")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.folders) setFolders(data.folders);
      })
      .catch(() => {});

    fetch("/api/share")
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok) setShares(json.shares || []);
        else toast.error(json.error || "Could not load shares.");
      })
      .catch(() => {
        if (active) toast.error("Network error while loading shares.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const copyShareUrl = async (item) => {
    await navigator.clipboard.writeText(item.share_url);
    setCopiedSlug(item.slug);
    toast.success(`Copied /share/${item.slug}.`);
    setTimeout(() => setCopiedSlug(null), 1600);
  };

  const handleHoldDelete = async (item) => {
    try {
      const res = await fetch(`/api/share?id=${item.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Could not delete share.");
        return;
      }
      toast.success(`Deleted /share/${item.slug}.`);
      loadShares();
    } catch {
      toast.error("Network error while deleting share.");
    }
  };

  const handleAssignFolder = async (shareId, nextFolderId) => {
    try {
      const res = await fetch("/api/share", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: shareId, folder_id: nextFolderId || null }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Could not update share folder.");
        return;
      }
      toast.success("Share folder updated.");
      loadShares();
    } catch {
      toast.error("Network error while updating share folder.");
    }
  };

  const filteredShares = shares.filter((item) => {
    if (folderFilter === "all") return true;
    if (folderFilter === "none") return !item.folder_id;
    return String(item.folder_id) === String(folderFilter);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>

        <div className="flex flex-wrap items-center gap-2">
          {folders.length > 0 && (
            <NativeSelect
              aria-label="Filter shares by folder"
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="w-40"
            >
              <option value="all">All folders</option>
              <option value="none">No folder</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </NativeSelect>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className="elastic-pull"
            onClick={() => {
              setLoading(true);
              loadShares();
            }}
            title="Refresh"
            aria-label="Refresh shares"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {showCreateButton && (
            <Button size="sm" render={<Link href="/share" />}>
              <Plus className="size-3.5" />
              New Share
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-18 w-full rounded-xl" />
          <Skeleton className="h-18 w-full rounded-xl" />
          <Skeleton className="h-18 w-full rounded-xl" />
        </div>
      ) : filteredShares.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FileText className="size-5" />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No active shares
          </p>
          {showCreateButton && (
            <Button size="sm" className="mt-4" render={<Link href="/share" />}>
              <Plus className="size-3.5" />
              Create a share
            </Button>
          )}
        </div>
      ) : (
        <div className="animate-skeleton-handoff divide-y divide-border rounded-xl border border-border bg-card shadow-xs">
          {filteredShares.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/share/${item.slug}`}
                    className="font-mono text-sm font-semibold text-primary hover:underline"
                  >
                    /share/{item.slug}
                  </Link>
                  {item.title && (
                    <span className="truncate text-sm font-medium text-foreground">
                      — {item.title}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {item.type === "files"
                    ? `${item.file_count} file${item.file_count === 1 ? "" : "s"} (${formatSize(item.total_size_bytes)})`
                    : item.type === "both"
                    ? `Text + ${item.file_count} file${item.file_count === 1 ? "" : "s"} (${formatSize(item.total_size_bytes)})`
                    : "Text share"}
                  {" · "}
                  {item.view_count} {item.view_count === 1 ? "view" : "views"}
                  {" · "}
                  Created {formatRelativeDate(item.created_at)}
                  {item.expires_at
                    ? ` · Expires ${new Date(item.expires_at).toLocaleString()}`
                    : ""}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                {folders.length > 0 && (
                  <NativeSelect
                    aria-label={`Folder for /share/${item.slug}`}
                    value={item.folder_id || ""}
                    onChange={(e) => handleAssignFolder(item.id, e.target.value)}
                    className="h-7 w-28 text-xs"
                  >
                    <option value="">No folder</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </NativeSelect>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => copyShareUrl(item)}
                >
                  {copiedSlug === item.slug ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copiedSlug === item.slug ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  render={<Link href={`/share/${item.slug}`} />}
                >
                  Open
                </Button>
                <HoldToDeleteButton
                  compact
                  label={`Hold to delete /share/${item.slug}`}
                  onConfirm={() => handleHoldDelete(item)}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
