"use client";

import { useCallback, useEffect, useState } from "react";
import { QrCode, Trash2 } from "lucide-react";
import { QrCodeDisplay, QrStudio } from "@/components/qr-studio";
import { NativeSelect } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { formatRelativeDate } from "@/lib/validators";

export default function DashboardQrPage() {
  const toast = useToast();
  const [links, setLinks] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [studioVersion, setStudioVersion] = useState(0);
  const [initialConfig, setInitialConfig] = useState({
    url: "https://sqrlnk.app",
  });

  const [savedQrs, setSavedQrs] = useState([]);
  const [loadingQrs, setLoadingQrs] = useState(true);
  const [saving, setSaving] = useState(false);
  const [qrToDelete, setQrToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
    fetch("/api/links")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.links?.length) return;
        setLinks(data.links);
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
  }, [toast]);

  const handleSelectLink = (e) => {
    const id = e.target.value;
    setSelectedSlug(id);
    const found = links.find((l) => String(l.id) === String(id));
    if (found?.short_url) {
      setInitialConfig({
        title: found.title || found.slug || "",
        url: found.short_url,
        fgColor: found.qr_fg_color || "#000000",
        bgColor: found.qr_bg_color || "#ffffff",
        logoUrl: found.qr_logo_url || "",
      });
      setStudioVersion((v) => v + 1);
    }
  };

  const handleSaveQr = async (payload) => {
    setSaving(true);
    try {
      const res = await fetch("/api/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not save QR code.");
        return false;
      }
      toast.success(`Saved "${payload.title}".`);
      loadSavedQrs();
      return true;
    } catch {
      toast.error("Network error while saving QR code.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleLoadIntoStudio = (qr) => {
    setInitialConfig({
      title: qr.title,
      url: qr.target_url,
      fgColor: qr.fg_color || "#000000",
      bgColor: qr.bg_color || "#ffffff",
      ecc: qr.ecc || "M",
      size: qr.size || 240,
      frameText: qr.frame_text || "",
      logoUrl: qr.logo_url || "",
    });
    setStudioVersion((v) => v + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast.info(`Loaded "${qr.title}" into the generator.`);
  };

  const confirmDeleteQr = async () => {
    if (!qrToDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/qr?id=${qrToDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error || "Could not delete QR code.");
        return;
      }
      toast.success(`Deleted "${qrToDelete.title}".`);
      setQrToDelete(null);
      loadSavedQrs();
    } catch {
      toast.error("Network error while deleting QR code.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            QR Generator
          </h1>
          <p className="text-sm text-muted-foreground">
            Create customizable PNG &amp; SVG QR codes with brand colors, logos, and CTA frames.
          </p>
        </div>

        {links.length > 0 && (
          <div className="w-full space-y-1.5 sm:w-64">
            <Label htmlFor="qr-link-picker" className="text-xs text-muted-foreground">
              Prefill from your links
            </Label>
            <NativeSelect
              id="qr-link-picker"
              value={selectedSlug}
              onChange={handleSelectLink}
            >
              <option value="">Custom URL</option>
              {links.map((link) => (
                <option key={link.id} value={link.id}>
                  /{link.slug} {link.title ? `— ${link.title}` : ""}
                </option>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>

      <QrStudio
        key={studioVersion}
        isAuthenticated={true}
        initialConfig={initialConfig}
        onSave={handleSaveQr}
        saving={saving}
      />

      {/* Saved QR Codes List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Saved QR Codes
            </h2>
            <p className="text-xs text-muted-foreground">
              Download or reload your saved QR codes anytime.
            </p>
          </div>
          {savedQrs.length > 0 && (
            <span className="font-mono text-xs text-muted-foreground">
              {savedQrs.length} saved
            </span>
          )}
        </div>

        {loadingQrs ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        ) : savedQrs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 p-10 text-center">
            <div className="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <QrCode className="size-5" />
            </div>
            <p className="text-sm font-medium text-foreground">
              No saved QR codes yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Customize a QR code above, enter a name, and click Save to keep it here.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {savedQrs.map((qr) => (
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
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setQrToDelete(qr)}
                    aria-label={`Delete ${qr.title}`}
                  >
                    <Trash2 className="size-3.5 text-destructive" />
                  </Button>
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

                <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>{formatRelativeDate(qr.created_at)}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => handleLoadIntoStudio(qr)}
                  >
                    Load in editor
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog
        open={Boolean(qrToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleting) setQrToDelete(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete saved QR code</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {qrToDelete?.title}
              </span>
              ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setQrToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDeleteQr}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete QR"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
