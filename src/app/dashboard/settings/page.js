"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [domains, setDomains] = useState([]);
  const [newDomain, setNewDomain] = useState("");

  // Account profile (Handle & Display Name)
  const [bioHandle, setBioHandle] = useState("");
  const [bioName, setBioName] = useState("");
  const [fallbackUrl, setFallbackUrl] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);

  // Bio page content & links
  const [bioText, setBioText] = useState("");
  const [bioLinks, setBioLinks] = useState([]);
  const [savingBio, setSavingBio] = useState(false);

  // Add / Edit bio link state
  const [newLinkName, setNewLinkName] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [editingIndex, setEditingIndex] = useState(null);
  const [editLinkName, setEditLinkName] = useState("");
  const [editLinkUrl, setEditLinkUrl] = useState("");

  const loadAll = async () => {
    const [meRes, domRes, bioRes] = await Promise.all([
      fetch("/api/me"),
      fetch("/api/domains"),
      fetch("/api/bio"),
    ]);
    if (meRes.ok) {
      const m = await meRes.json();
      setUser(m.user || null);
      setFallbackUrl(m.user?.fallback_url || "");
    }
    if (domRes.ok) {
      const d = await domRes.json();
      setDomains(d.domains || []);
    }
    if (bioRes.ok) {
      const b = await bioRes.json();
      if (b.bio) {
        setBioHandle(b.bio.handle || "");
        setBioName(b.bio.display_name || "");
        setBioText(b.bio.bio || "");
        setBioLinks(Array.isArray(b.bio.links) ? b.bio.links : []);
      }
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/me"),
      fetch("/api/domains"),
      fetch("/api/bio"),
    ])
      .then(async ([meRes, domRes, bioRes]) => {
        if (!active) return;
        if (meRes.ok) {
          const m = await meRes.json();
          setUser(m.user || null);
          setFallbackUrl(m.user?.fallback_url || "");
        }
        if (domRes.ok) {
          const d = await domRes.json();
          setDomains(d.domains || []);
        }
        if (bioRes.ok) {
          const b = await bioRes.json();
          if (b.bio) {
            setBioHandle(b.bio.handle || "");
            setBioName(b.bio.display_name || "");
            setBioText(b.bio.bio || "");
            setBioLinks(Array.isArray(b.bio.links) ? b.bio.links : []);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveAccountProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: bioHandle.replace(/^@+/, "").trim(),
          display_name: bioName.trim(),
          fallback_url: fallbackUrl.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not update profile.");
        return;
      }
      if (json.user) setUser(json.user);
      if (json.bio) {
        setBioHandle(json.bio.handle || "");
        setBioName(json.bio.display_name || "");
      }
      toast.success("Handle and display name updated.");
    } catch {
      toast.error("Network error while updating profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const addDomain = async (e) => {
    e.preventDefault();
    const res = await fetch("/api/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: newDomain.trim() }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Could not add domain.");
      return;
    }
    toast.success(`Added domain ${newDomain.trim()}.`);
    setNewDomain("");
    loadAll();
  };

  const deleteDomain = async (id) => {
    const res = await fetch(`/api/domains?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Domain removed.");
      loadAll();
    } else {
      toast.error("Could not remove domain.");
    }
  };

  const persistBio = async (nextBioText, nextLinks, successMessage) => {
    setSavingBio(true);
    try {
      const res = await fetch("/api/bio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio: nextBioText,
          links: nextLinks,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not save bio page.");
        return false;
      }
      if (json.bio) {
        setBioText(json.bio.bio || "");
        setBioLinks(Array.isArray(json.bio.links) ? json.bio.links : []);
      }
      if (successMessage) toast.success(successMessage);
      return true;
    } catch {
      toast.error("Network error while saving bio page.");
      return false;
    } finally {
      setSavingBio(false);
    }
  };

  const handleSaveBioText = async (e) => {
    e.preventDefault();
    await persistBio(bioText, bioLinks, "Bio description saved.");
  };

  const handleAddLink = async (e) => {
    e.preventDefault();
    const label = newLinkName.trim();
    const url = newLinkUrl.trim();
    if (!label || !url) {
      toast.error("Please enter both a link name and URL.");
      return;
    }
    const nextLinks = [...bioLinks, { label, url }];
    const ok = await persistBio(bioText, nextLinks, "Link added to your Bio page.");
    if (ok) {
      setNewLinkName("");
      setNewLinkUrl("");
    }
  };

  const startEditLink = (idx) => {
    setEditingIndex(idx);
    setEditLinkName(bioLinks[idx]?.label || "");
    setEditLinkUrl(bioLinks[idx]?.url || "");
  };

  const cancelEditLink = () => {
    setEditingIndex(null);
    setEditLinkName("");
    setEditLinkUrl("");
  };

  const handleSaveEditedLink = async (idx) => {
    const label = editLinkName.trim();
    const url = editLinkUrl.trim();
    if (!label || !url) {
      toast.error("Both link name and URL are required.");
      return;
    }
    const nextLinks = bioLinks.map((item, i) =>
      i === idx ? { label, url } : item
    );
    const ok = await persistBio(bioText, nextLinks, "Link updated.");
    if (ok) {
      cancelEditLink();
    }
  };

  const handleDeleteLink = async (idx) => {
    const nextLinks = bioLinks.filter((_, i) => i !== idx);
    if (editingIndex === idx) cancelEditLink();
    await persistBio(bioText, nextLinks, "Link removed.");
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Account profile, domains, and Bio Link.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => {
            setLoading(true);
            loadAll().finally(() => setLoading(false));
          }}
          title="Refresh"
          aria-label="Refresh settings"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
            <Skeleton className="h-5 w-32" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
            <Skeleton className="h-9 w-28" />
          </div>
          <div className="space-y-3 rounded-xl border border-border bg-card p-6 shadow-xs">
            <Skeleton className="h-5 w-28" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-20" />
            </div>
          </div>
          <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        </div>
      ) : (
        <>

      {/* Account */}
      <section className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div>
          <h2 className="text-base font-semibold">Account</h2>
        </div>

        <form onSubmit={saveAccountProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="account-handle">Handle</Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-sm text-muted-foreground">
                  @
                </span>
                <Input
                  id="account-handle"
                  placeholder="your-handle"
                  value={bioHandle.replace(/^@+/, "")}
                  onChange={(e) =>
                    setBioHandle(e.target.value.replace(/^@+/, ""))
                  }
                  className="pl-7 font-mono"
                  required
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Used for your public Bio Link URL (/bio/
                {bioHandle.replace(/^@+/, "") || "handle"}).
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="account-display-name">Display Name</Label>
              <Input
                id="account-display-name"
                placeholder="Your Name"
                value={bioName}
                onChange={(e) => setBioName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="account-fallback-url">
              Custom 404 / Fallback URL (optional)
            </Label>
            <Input
              id="account-fallback-url"
              type="url"
              placeholder="https://yoursite.com/404"
              value={fallbackUrl}
              onChange={(e) => setFallbackUrl(e.target.value)}
            />
            <p className="text-[11px] text-muted-foreground">
              Visitors hitting your expired, paused, or limit-reached links will be redirected here instead of a generic error page.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs text-muted-foreground">
              Email:{" "}
              <span className="font-mono text-foreground">
                {user?.email || "—"}
              </span>
            </div>
            <Button type="submit" size="sm" disabled={profileSaving}>
              {profileSaving ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button variant="outline" size="sm" render={<Link href="/forgot-password" />}>
            Change / Reset Password
          </Button>
        </div>
      </section>

      {/* Appearance */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div>
          <h2 className="text-base font-semibold">Appearance</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {["light", "dark", "system"].map((mode) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              variant={theme === mode ? "default" : "outline"}
              onClick={() => setTheme(mode)}
              className="capitalize"
            >
              {mode}
            </Button>
          ))}
        </div>
      </section>

      {/* Custom Domains */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div>
          <h2 className="text-base font-semibold">Custom Branded Domains</h2>
        </div>

        <form onSubmit={addDomain} className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="go.yourbrand.com"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            required
          />
          <Button type="submit" className="shrink-0">
            <Plus className="size-3.5" />
            Add Domain
          </Button>
        </form>

        {domains.length === 0 ? (
          <p className="text-xs text-muted-foreground">No custom domains registered yet.</p>
        ) : (
          <div className="space-y-2">
            {domains.map((d) => (
              <div
                key={d.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-muted/20 p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Globe className="size-3.5 text-muted-foreground" />
                    <span className="font-mono text-xs font-semibold">{d.domain}</span>
                    <Badge variant={d.is_verified ? "success" : "warning"}>
                      {d.is_verified ? "Verified" : "Pending DNS"}
                    </Badge>
                  </div>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    TXT: {d.verification_token}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => deleteDomain(d.id)}
                >
                  <Trash2 className="size-3.5 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bio Link Page */}
      <section className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Bio Link Page</h2>
            <p className="text-xs text-muted-foreground">
              Manage your bio description and links for{" "}
              <span className="font-mono font-medium text-foreground">
                @{bioHandle || "handle"}
              </span>
              {bioName ? ` (${bioName})` : ""}. Edit your handle and display name in Account above.
            </p>
          </div>
          {bioHandle && (
            <Button
              variant="outline"
              size="sm"
              render={<Link href={`/bio/${bioHandle}`} target="_blank" />}
            >
              Open Page
              <ExternalLink className="size-3.5" />
            </Button>
          )}
        </div>

        {/* Bio Text */}
        <form onSubmit={handleSaveBioText} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="bio-text">Short Bio</Label>
            <Textarea
              id="bio-text"
              rows={2}
              placeholder="Tell visitors a little about yourself..."
              value={bioText}
              onChange={(e) => setBioText(e.target.value)}
            />
          </div>
          <Button type="submit" size="sm" variant="outline" disabled={savingBio}>
            {savingBio ? "Saving..." : "Save Bio"}
          </Button>
        </form>

        {/* Add New Bio Link */}
        <div className="space-y-3 border-t border-border pt-5">
          <div>
            <Label className="text-sm font-semibold">Bio Links</Label>
            <p className="text-xs text-muted-foreground">
              Add, edit, or remove the links shown on your Bio page.
            </p>
          </div>

          <form
            onSubmit={handleAddLink}
            className="flex flex-col gap-2 rounded-xl border border-border/80 bg-muted/20 p-3 sm:flex-row sm:items-center"
          >
            <Input
              placeholder="Link name (e.g. Portfolio)"
              value={newLinkName}
              onChange={(e) => setNewLinkName(e.target.value)}
              className="sm:w-48"
              required
            />
            <Input
              type="url"
              placeholder="https://example.com"
              value={newLinkUrl}
              onChange={(e) => setNewLinkUrl(e.target.value)}
              className="flex-1"
              required
            />
            <Button type="submit" size="sm" disabled={savingBio} className="shrink-0">
              <Plus className="size-3.5" />
              Add Link
            </Button>
          </form>

          {/* Existing Bio Links List */}
          {bioLinks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No links added yet. Use the form above to add your first bio link.
            </div>
          ) : (
            <div className="space-y-2">
              {bioLinks.map((item, idx) => {
                const isEditing = editingIndex === idx;
                return (
                  <div
                    key={`${item.url}-${idx}`}
                    className="rounded-xl border border-border bg-background/60 p-3 transition-colors hover:border-border/90"
                  >
                    {isEditing ? (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Input
                          placeholder="Link name"
                          value={editLinkName}
                          onChange={(e) => setEditLinkName(e.target.value)}
                          className="sm:w-44"
                        />
                        <Input
                          type="url"
                          placeholder="https://..."
                          value={editLinkUrl}
                          onChange={(e) => setEditLinkUrl(e.target.value)}
                          className="flex-1"
                        />
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleSaveEditedLink(idx)}
                            disabled={savingBio}
                          >
                            <Check className="size-3.5" />
                            Save
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={cancelEditLink}
                            disabled={savingBio}
                          >
                            <X className="size-3.5" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Link2 className="size-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {item.label || item.url}
                            </p>
                            <p className="truncate font-mono text-xs text-muted-foreground">
                              {item.url}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => startEditLink(idx)}
                            title="Edit link"
                            aria-label="Edit link"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => handleDeleteLink(idx)}
                            disabled={savingBio}
                            title="Delete link"
                            aria-label="Delete link"
                          >
                            <Trash2 className="size-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Browser Tools (Bookmarklet) */}
      <section className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-xs">
        <div>
          <h2 className="text-base font-semibold">Browser Bookmarklet</h2>
        </div>

        <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-foreground">Zero-Install Bookmarklet</p>
              <p className="text-xs text-muted-foreground">
                Copy the code below and save it as a bookmark URL in your browser bar.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={async () => {
                const origin = typeof window !== "undefined" ? window.location.origin : "";
                const code = `javascript:void(window.open('${origin}/?url='+encodeURIComponent(location.href),'_blank'))`;
                await navigator.clipboard.writeText(code);
                toast.success("Bookmarklet copied to clipboard.");
              }}
            >
              <Copy className="size-3.5" />
              Copy Bookmarklet
            </Button>
          </div>
        </div>
      </section>
        </>
      )}
    </div>
  );
}
