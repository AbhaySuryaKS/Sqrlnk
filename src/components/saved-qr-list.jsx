"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, QrCode, RefreshCw } from "lucide-react";
import { QrCodeDisplay } from "@/components/qr-studio";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
import { useToast } from "@/components/ui/toast";
import { formatRelativeDate } from "@/lib/validators";

export function SavedQrList({
  title = "Saved QR Codes",
  showCreateButton = false,
  onLoadIntoStudio,
  refreshTrigger = 0,
}) {
  const toast = useToast();
  const [savedQrs, setSavedQrs] = useState([]);
  const [folders, setFolders] = useState([]);
  const [folderFilter, setFolderFilter] = useState("all");
  const [loadingQrs, setLoadingQrs] = useState(true);

  const loadSavedQrs = useCallback(async () => {
    try {
      const res = await fetch("/api/qr");
      if (res.ok) {
        const data = await res.json();
        setSavedQrs(data.qrs || []);
      }
    } catch {
      toast.error("Could not load saved QR codes.");
    } finally {
      setLoadingQrs(false);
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

    fetch("/api/qr")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.qrs) setSavedQrs(data.qrs);
      })
      .catch(() => {
        if (active) toast.error("Could not load saved QR codes.");
      })
      .finally(() => {
        if (active) setLoadingQrs(false);
      });

    return () => {
      active = false;
    };
  }, [toast, refreshTrigger]);

  const handleHoldDeleteQr = async (qr) => {
    try {
      const res = await fetch(`/api/qr?id=${qr.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Could not delete QR code.");
        return;
      }
      toast.success(`Deleted "${qr.title}".`);
      loadSavedQrs();
    } catch {
      toast.error("Network error while deleting QR code.");
    }
  };

  const handleAssignFolder = async (qrId, nextFolderId) => {
    try {
      const res = await fetch("/api/qr", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: qrId, folder_id: nextFolderId || null }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Could not update QR folder.");
        return;
      }
      toast.success("QR folder updated.");
      loadSavedQrs();
    } catch {
      toast.error("Network error while updating QR folder.");
    }
  };

  const filteredQrs = savedQrs.filter((qr) => {
    if (folderFilter === "all") return true;
    if (folderFilter === "none") return !qr.folder_id;
    return String(qr.folder_id) === String(folderFilter);
  });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>

        <div className="flex flex-wrap items-center gap-2">
          {folders.length > 0 && (
            <NativeSelect
              aria-label="Filter saved QRs by folder"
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
          {filteredQrs.length > 0 && (
            <span className="font-mono text-xs text-muted-foreground">
              {filteredQrs.length} saved
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className="elastic-pull"
            onClick={() => {
              setLoadingQrs(true);
              loadSavedQrs();
            }}
            title="Refresh"
            aria-label="Refresh saved QR codes"
          >
            <RefreshCw className={`size-3.5 ${loadingQrs ? "animate-spin" : ""}`} />
          </Button>
          {showCreateButton && (
            <Button size="sm" render={<Link href="/qr" />}>
              <Plus className="size-3.5" />
              New QR
            </Button>
          )}
        </div>
      </div>

      {loadingQrs ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : filteredQrs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
          <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <QrCode className="size-5" />
          </div>
          <p className="text-sm font-medium text-foreground">
            No saved QR codes yet
          </p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Customize a QR code, enter a name, and click Save to keep it here.
          </p>
          {showCreateButton && (
            <Button size="sm" className="mt-4" render={<Link href="/qr" />}>
              <Plus className="size-3.5" />
              Create QR
            </Button>
          )}
        </div>
      ) : (
        <div className="animate-skeleton-handoff grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredQrs.map((qr) => (
            <div
              key={qr.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-primary/35"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-foreground">
                    {qr.title}
                  </h3>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {qr.target_url}
                  </p>
                </div>
                <HoldToDeleteButton
                  compact
                  label={`Hold to delete ${qr.title}`}
                  onConfirm={() => handleHoldDeleteQr(qr)}
                />
              </div>

              <div className="flex justify-center py-1">
                <QrCodeDisplay
                  value={qr.target_url}
                  size={150}
                  fgColor={qr.fg_color || "#000000"}
                  bgColor={qr.bg_color || "#ffffff"}
                  errorCorrectionLevel={qr.ecc || "M"}
                  logoUrl={qr.logo_url || ""}
                  frameText={qr.frame_text || ""}
                  filename={`sqrlnk-${qr.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                <span>{formatRelativeDate(qr.created_at)}</span>
                <div className="flex items-center gap-2">
                  {folders.length > 0 && (
                    <NativeSelect
                      aria-label={`Folder for ${qr.title}`}
                      value={qr.folder_id || ""}
                      onChange={(e) => handleAssignFolder(qr.id, e.target.value)}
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
                  {onLoadIntoStudio && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => onLoadIntoStudio(qr)}
                    >
                      Load in editor
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
