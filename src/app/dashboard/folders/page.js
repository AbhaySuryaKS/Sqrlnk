"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, FolderOpen, Globe, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
import { useToast } from "@/components/ui/toast";
import { formatNumber } from "@/lib/validators";

const PRESET_COLORS = [
  "#18181b",
  "#2563eb",
  "#059669",
  "#d97706",
  "#dc2626",
  "#7c3aed",
];

export default function FoldersPage() {
  const toast = useToast();
  const [folders, setFolders] = useState([]);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#18181b");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/folders");
      const json = await res.json();
      if (res.ok) setFolders(json.folders || []);
      else toast.error(json.error || "Could not load folders.");
    } catch {
      toast.error("Network error while loading folders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/folders")
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok) setFolders(json.folders || []);
        else toast.error(json.error || "Could not load folders.");
      })
      .catch(() => {
        if (active) toast.error("Network error while loading folders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), color }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not create folder.");
        return;
      }
      toast.success(`Folder "${name.trim()}" created.`);
      setName("");
      load();
    } catch {
      toast.error("Network error while creating folder.");
    } finally {
      setSaving(false);
    }
  };

  const toggleBundle = async (folder) => {
    try {
      const res = await fetch("/api/folders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: folder.id, is_public: !folder.is_public }),
      });
      if (res.ok) {
        toast.success(
          !folder.is_public
            ? `Public bundle enabled for "${folder.name}".`
            : `Bundle made private.`
        );
        load();
      }
    } catch {
      toast.error("Could not update bundle setting.");
    }
  };

  const handleHoldDelete = async (folder) => {
    try {
      const res = await fetch(`/api/folders?id=${folder.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Could not delete folder.");
        return;
      }
      toast.success(`Deleted folder "${folder.name}".`);
      load();
    } catch {
      toast.error("Network error while deleting folder.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Folders</h1>
          <p className="text-sm text-muted-foreground">
            Organize your links into folders.
          </p>
        </div>
        <Button
          variant="outline"
          size="icon-sm"
          className="elastic-pull"
          onClick={load}
          title="Refresh"
          aria-label="Refresh folders"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-xs sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="folder-name">Folder Name</Label>
          <Input
            id="folder-name"
            placeholder="Campaigns"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label>Color</Label>
          <div className="flex items-center gap-1.5">
            {PRESET_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                className={`size-8 rounded-lg border transition-transform hover:scale-105 ${
                  color === hex ? "border-foreground ring-2 ring-ring" : "border-border"
                }`}
                style={{ backgroundColor: hex }}
                aria-label="Select folder color"
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-label="Custom folder color"
              className="h-8 w-8 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
            />
          </div>
        </div>

        <Button type="submit" loading={saving}>
          <Plus className="size-3.5" />
          {saving ? "Creating..." : "Create"}
        </Button>
      </form>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-lg" />
                <Skeleton className="h-5 w-32" />
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
                <Skeleton className="h-3.5 w-14" />
                <Skeleton className="h-3.5 w-16" />
              </div>
            </div>
          ))}
        </div>
      ) : folders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center text-xs text-muted-foreground">
          No folders created yet.
        </div>
      ) : (
        <div className="animate-skeleton-handoff grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-primary/35"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white shadow-xs"
                    style={{ backgroundColor: folder.color || "#18181b" }}
                  >
                    <FolderOpen className="size-4" />
                  </span>
                  <h2 className="truncate font-semibold text-foreground">
                    {folder.name}
                  </h2>
                </div>
                <HoldToDeleteButton
                  compact
                  label={`Hold to delete ${folder.name}`}
                  onConfirm={() => handleHoldDelete(folder)}
                />
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>
                  {formatNumber(folder.link_count)} links · {formatNumber(folder.total_clicks)} clicks
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleBundle(folder)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      folder.is_public
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <Globe className="size-3" />
                    {folder.is_public ? "Public" : "Share"}
                  </button>
                  {folder.is_public && folder.bundle_slug && (
                    <Link
                      href={`/bundle/${folder.bundle_slug}`}
                      target="_blank"
                      className="inline-flex items-center text-primary hover:underline"
                      title="Open public bundle"
                    >
                      <ExternalLink className="size-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
