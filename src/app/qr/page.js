"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QrStudio } from "@/components/qr-studio";
import { SavedQrList } from "@/components/saved-qr-list";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

export default function QrPage() {
  const toast = useToast();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [links, setLinks] = useState([]);
  const [folders, setFolders] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [studioVersion, setStudioVersion] = useState(0);
  const [initialConfig, setInitialConfig] = useState({
    url: "https://sqrlnk.app",
  });
  const [saving, setSaving] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        setIsAuthenticated(true);

        fetch("/api/links")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (active && d?.links?.length) setLinks(d.links);
          })
          .catch(() => {});

        fetch("/api/folders")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (active && d?.folders) setFolders(d.folders);
          })
          .catch(() => {});
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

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
      setRefreshTrigger((v) => v + 1);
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
      folderId: qr.folder_id || "",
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

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col md:min-h-screen">
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold sm:text-4xl">
              Dynamic QR Code Generator
            </h1>
            <p className="max-w-xl text-sm text-muted-foreground">
              Generate crisp client-side QR codes as PNG or SVG.
              {!isAuthenticated &&
                " Sign in to customize colors, add a center logo, and save QR codes."}
            </p>
          </div>

          {isAuthenticated ? (
            links.length > 0 && (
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
            )
          ) : (
            <Button variant="outline" render={<Link href="/login" />}>
              Sign in for custom styling
            </Button>
          )}
        </div>

        <QrStudio
          key={studioVersion}
          isAuthenticated={isAuthenticated}
          folders={folders}
          initialConfig={initialConfig}
          onSave={isAuthenticated ? handleSaveQr : undefined}
          saving={saving}
        />

        {isAuthenticated && (
          <div className="border-t border-border pt-8">
            <SavedQrList
              title="Saved QR Codes"
              showCreateButton={false}
              onLoadIntoStudio={handleLoadIntoStudio}
              refreshTrigger={refreshTrigger}
            />
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
