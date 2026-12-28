"use client";

import { useEffect, useState } from "react";
import { FolderOpen, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
  const [folders, setFolders] = useState([]);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#18181b");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/folders");
      const json = await res.json();
      if (res.ok) setFolders(json.folders || []);
      else setError(json.error || "Could not load folders.");
    } catch {
      setError("Network error.");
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
        else setError(json.error || "Could not load folders.");
      })
      .catch(() => {
        if (active) setError("Network error.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), color }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not create folder.");
        return;
      }
      setName("");
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (folder) => {
    if (!window.confirm(`Delete folder "${folder.name}"? Links inside will become unfiled.`)) {
      return;
    }
    const res = await fetch(`/api/folders?id=${folder.id}`, { method: "DELETE" });
    if (res.ok) load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Folders</h1>
        <p className="text-sm text-muted-foreground">
          Organize links into color-coded folders with real counts.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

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
                className={`size-8 border ${
                  color === hex ? "border-foreground ring-2 ring-ring" : "border-border"
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Select color ${hex}`}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="h-8 w-8 cursor-pointer border border-border bg-transparent p-0.5"
            />
          </div>
        </div>

        <Button type="submit" disabled={saving}>
          <Plus className="size-3.5" />
          {saving ? "Creating..." : "Create"}
        </Button>
      </form>

      {loading ? (
        <div className="text-xs text-muted-foreground">Loading folders...</div>
      ) : folders.length === 0 ? (
        <div className="border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
          No folders created yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-5 shadow-xs transition-all hover:border-primary/35"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex size-9 items-center justify-center rounded-lg text-white shadow-xs"
                    style={{ backgroundColor: folder.color || "#18181b" }}
                  >
                    <FolderOpen className="size-4" />
                  </span>
                  <div>
                    <h2 className="font-semibold text-foreground">{folder.name}</h2>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {folder.color}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => handleDelete(folder)}
                  aria-label="Delete folder"
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                <span>{formatNumber(folder.link_count)} links</span>
                <span>{formatNumber(folder.total_clicks)} clicks</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
