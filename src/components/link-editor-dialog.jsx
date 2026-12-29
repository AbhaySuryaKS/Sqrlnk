"use client";

import { useState } from "react";
import { AlertTriangle, Image as ImageIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { QrCodeDisplay } from "@/components/qr-studio";
import { UtmBuilderPanel } from "@/components/utm-builder-panel";

const EMPTY_FORM = {
  destination_url: "",
  slug: "",
  title: "",
  folder_id: "",
  is_active: true,
  preview_first: false,
  starts_at: "",
  expires_at: "",
  max_clicks: "",
  password: "",
  clear_password: false,
  ios_url: "",
  android_url: "",
  ab_test_url: "",
  ab_split_percent: "50",
  og_title: "",
  og_description: "",
  og_image: "",
  qr_fg_color: "#000000",
  qr_bg_color: "#ffffff",
  qr_logo_url: "",
};

function toDateTimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function buildInitialForm(link) {
  if (!link) return EMPTY_FORM;
  return {
    destination_url: link.destination_url || "",
    slug: link.slug || "",
    title: link.title || "",
    folder_id: link.folder_id || "",
    is_active: link.is_active !== false,
    preview_first: Boolean(link.preview_first),
    starts_at: toDateTimeLocal(link.starts_at),
    expires_at: toDateTimeLocal(link.expires_at),
    max_clicks: link.max_clicks ?? "",
    password: "",
    clear_password: false,
    ios_url: link.ios_url || "",
    android_url: link.android_url || "",
    ab_test_url: link.ab_test_url || "",
    ab_split_percent: String(link.ab_split_percent || 50),
    og_title: link.og_title || "",
    og_description: link.og_description || "",
    og_image: link.og_image || "",
    qr_fg_color: link.qr_fg_color || "#000000",
    qr_bg_color: link.qr_bg_color || "#ffffff",
    qr_logo_url: link.qr_logo_url || "",
  };
}

export function LinkEditorDialog({
  open,
  onOpenChange,
  link = null,
  folders = [],
  onSaved,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <LinkEditorForm
          key={link?.id || "new"}
          onOpenChange={onOpenChange}
          link={link}
          folders={folders}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function LinkEditorForm({ onOpenChange, link, folders, onSaved }) {
  const isEditing = Boolean(link?.id);
  const [form, setForm] = useState(() => buildInitialForm(link));
  const [tab, setTab] = useState("general");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [duplicateLink, setDuplicateLink] = useState(null);

  const setField = (key, value) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleLogoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      setError("QR center logo must be under 300 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setField("qr_logo_url", reader.result);
    };
    reader.readAsDataURL(file);
  };

  const submitLink = async (force = false) => {
    setError("");
    setDuplicateLink(null);
    setLoading(true);
    try {
      const payload = {
        destination_url: form.destination_url.trim(),
        slug: form.slug.trim() || null,
        title: form.title.trim() || null,
        folder_id: form.folder_id || null,
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
        max_clicks: form.max_clicks === "" ? null : Number(form.max_clicks),
        preview_first: Boolean(form.preview_first),
        ios_url: form.ios_url.trim() || null,
        android_url: form.android_url.trim() || null,
        ab_test_url: form.ab_test_url.trim() || null,
        ab_split_percent: Number(form.ab_split_percent) || 50,
        og_title: form.og_title.trim() || null,
        og_description: form.og_description.trim() || null,
        og_image: form.og_image.trim() || null,
        qr_fg_color: form.qr_fg_color || "#000000",
        qr_bg_color: form.qr_bg_color || "#ffffff",
        qr_logo_url: form.qr_logo_url || null,
        force,
      };

      if (isEditing) {
        payload.is_active = form.is_active;
        payload.clear_password = form.clear_password;
      }
      if (form.password.trim()) {
        payload.password = form.password.trim();
      }

      const url = isEditing ? `/api/links/${link.id}` : "/api/links";
      const method = isEditing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 409 && data.duplicate && data.existingLink) {
        setDuplicateLink(data.existingLink);
        return;
      }
      if (!res.ok) {
        setError(data.error || "Could not save link.");
        return;
      }

      onSaved?.(data.link);
      onOpenChange(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitLink(false);
  };

  return (
    <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Link" : "Create New Link"}</DialogTitle>
          <DialogDescription>
            Configure destination, custom slug, access rules, device routing,
            OpenGraph cards, and custom QR styling.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertTriangle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {duplicateLink && (
          <Alert className="mb-4">
            <AlertDescription className="space-y-2">
              <p className="text-xs font-medium">
                You already have a short link for this URL:{" "}
                <span className="font-mono font-semibold text-primary">
                  {duplicateLink.short_url}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(duplicateLink.short_url);
                    onOpenChange(false);
                  }}
                >
                  Copy existing link
                </Button>
                <Button
                  type="button"
                  size="xs"
                  onClick={() => submitLink(true)}
                  disabled={loading}
                >
                  Create anyway
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="w-full flex-wrap">
              <TabsTrigger value="general">General</TabsTrigger>
              <TabsTrigger value="rules">Access Rules</TabsTrigger>
              <TabsTrigger value="routing">Routing & OG</TabsTrigger>
              <TabsTrigger value="utm">UTM</TabsTrigger>
              <TabsTrigger value="qr">QR Style</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-4 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="le-dest">Destination URL *</Label>
                <Input
                  id="le-dest"
                  type="url"
                  placeholder="https://example.com/page"
                  value={form.destination_url}
                  onChange={(e) => setField("destination_url", e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="le-slug">Custom Slug (optional)</Label>
                  <Input
                    id="le-slug"
                    placeholder="leave blank for auto"
                    value={form.slug}
                    onChange={(e) => setField("slug", e.target.value)}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="le-title">Title (optional)</Label>
                  <Input
                    id="le-title"
                    placeholder="Product Launch"
                    value={form.title}
                    onChange={(e) => setField("title", e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="le-folder">Folder</Label>
                  <NativeSelect
                    id="le-folder"
                    value={form.folder_id}
                    onChange={(e) => setField("folder_id", e.target.value)}
                  >
                    <option value="">No folder</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>

                {isEditing && (
                  <div className="flex items-end justify-between border border-border px-3 py-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider">
                        Link Active
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Pause redirects temporarily
                      </p>
                    </div>
                    <Switch
                      checked={form.is_active}
                      onCheckedChange={(v) => setField("is_active", v)}
                    />
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="rules" className="space-y-4 pt-3">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="le-start">Start Date (optional)</Label>
                  <Input
                    id="le-start"
                    type="datetime-local"
                    value={form.starts_at}
                    onChange={(e) => setField("starts_at", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="le-exp">Expiration Date</Label>
                  <Input
                    id="le-exp"
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={(e) => setField("expires_at", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="le-max">Click Limit</Label>
                  <Input
                    id="le-max"
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={form.max_clicks}
                    onChange={(e) => setField("max_clicks", e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                <div>
                  <p className="text-xs font-semibold">One-Time / Self-Destruct Link</p>
                  <p className="text-[11px] text-muted-foreground">
                    Works once (1 click) and then disables itself automatically
                  </p>
                </div>
                <Switch
                  checked={Number(form.max_clicks) === 1}
                  onCheckedChange={(checked) =>
                    setField("max_clicks", checked ? "1" : "")
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
                <div>
                  <p className="text-xs font-semibold">Preview-First Mode</p>
                  <p className="text-[11px] text-muted-foreground">
                    Show destination URL &amp; safety check before redirecting
                  </p>
                </div>
                <Switch
                  checked={Boolean(form.preview_first)}
                  onCheckedChange={(checked) => setField("preview_first", checked)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="le-pw">
                  {link?.is_password_protected
                    ? "Replace Password (leave blank to keep current)"
                    : "Password Protection (optional)"}
                </Label>
                <Input
                  id="le-pw"
                  type="password"
                  placeholder="Visitors must enter this password"
                  value={form.password}
                  onChange={(e) => setField("password", e.target.value)}
                />
              </div>

              {isEditing && link?.is_password_protected && (
                <div className="flex items-center justify-between border border-border px-3 py-2">
                  <span className="text-xs font-medium">
                    Remove password protection
                  </span>
                  <Switch
                    checked={form.clear_password}
                    onCheckedChange={(v) => setField("clear_password", v)}
                  />
                </div>
              )}
            </TabsContent>

            <TabsContent value="routing" className="space-y-4 pt-3">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="le-ios">iOS Destination URL</Label>
                  <Input
                    id="le-ios"
                    type="url"
                    placeholder="https://apps.apple.com/..."
                    value={form.ios_url}
                    onChange={(e) => setField("ios_url", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="le-android">Android Destination URL</Label>
                  <Input
                    id="le-android"
                    type="url"
                    placeholder="https://play.google.com/..."
                    value={form.android_url}
                    onChange={(e) => setField("android_url", e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="le-ab-url">A/B Split Variant URL</Label>
                  <Input
                    id="le-ab-url"
                    type="url"
                    placeholder="https://example.com/variant-b"
                    value={form.ab_test_url}
                    onChange={(e) => setField("ab_test_url", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="le-ab-pct">Variant %</Label>
                  <Input
                    id="le-ab-pct"
                    type="number"
                    min="1"
                    max="99"
                    value={form.ab_split_percent}
                    onChange={(e) => setField("ab_split_percent", e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Custom OpenGraph Social Preview
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="le-og-title">OG Title</Label>
                  <Input
                    id="le-og-title"
                    value={form.og_title}
                    onChange={(e) => setField("og_title", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="le-og-desc">OG Description</Label>
                  <Textarea
                    id="le-og-desc"
                    rows={2}
                    value={form.og_description}
                    onChange={(e) => setField("og_description", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="le-og-img">OG Image URL</Label>
                  <Input
                    id="le-og-img"
                    type="url"
                    placeholder="https://example.com/og.png"
                    value={form.og_image}
                    onChange={(e) => setField("og_image", e.target.value)}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="utm" className="pt-3">
              <UtmBuilderPanel
                key={form.destination_url || "utm-empty"}
                compact
                initialUrl={form.destination_url}
                useLabel="Apply URL"
                onUseUrl={(builtUrl) => {
                  setField("destination_url", builtUrl);
                  setTab("general");
                }}
              />
            </TabsContent>

            <TabsContent value="qr" className="pt-3">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="le-qrfg">Foreground Color</Label>
                    <div className="flex items-center gap-2">
                      <input
                        id="le-qrfg"
                        type="color"
                        value={form.qr_fg_color}
                        onChange={(e) => setField("qr_fg_color", e.target.value)}
                        className="h-10 w-12 cursor-pointer border border-input bg-transparent p-0.5"
                      />
                      <Input
                        value={form.qr_fg_color}
                        onChange={(e) => setField("qr_fg_color", e.target.value)}
                        className="font-mono"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="le-qrbg">Background Color</Label>
                    <div className="flex items-center gap-2">
                      <input
                        id="le-qrbg"
                        type="color"
                        value={form.qr_bg_color}
                        onChange={(e) => setField("qr_bg_color", e.target.value)}
                        className="h-10 w-12 cursor-pointer border border-input bg-transparent p-0.5"
                      />
                      <Input
                        value={form.qr_bg_color}
                        onChange={(e) => setField("qr_bg_color", e.target.value)}
                        className="font-mono"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Center Logo (optional)</Label>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex h-10 cursor-pointer items-center gap-2 border border-input px-3 text-xs font-medium hover:bg-muted">
                        <ImageIcon className="size-3.5" />
                        Upload
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoFile}
                          className="hidden"
                        />
                      </label>
                      {form.qr_logo_url && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setField("qr_logo_url", "")}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-center border border-border bg-muted/20 p-4">
                  <QrCodeDisplay
                    value={
                      link?.short_url ||
                      form.destination_url ||
                      "https://sqrlnk.app"
                    }
                    size={160}
                    fgColor={form.qr_fg_color}
                    bgColor={form.qr_bg_color}
                    logoUrl={form.qr_logo_url}
                    showDownloads={isEditing}
                    filename={`sqrlnk-${form.slug || "qr"}`}
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading
                ? "Saving..."
                : isEditing
                ? "Save changes"
                : "Create link"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
  );
}
