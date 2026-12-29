"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  FileArchive,
  FileText,
  Flame,
  FolderArchive,
  KeyRound,
  Lock,
  Pencil,
  QrCode,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { QrCodeDisplay } from "@/components/qr-studio";
import { LiquidHeart } from "@/components/ui/liquid-heart";
import { Footer } from "@/components/footer";
import { useToast } from "@/components/ui/toast";
import {
  decryptTextZeroKnowledge,
  encryptTextZeroKnowledge,
} from "@/lib/share-crypto";

function formatSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function getHashKey() {
  if (typeof window === "undefined") return "";
  const hash = window.location.hash || "";
  const match = /key=([^&]+)/.exec(hash);
  return match ? decodeURIComponent(match[1]) : "";
}

function ShareViewerContent() {
  const params = useParams();
  const slug = String(params?.slug || "");
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [accessToken, setAccessToken] = useState("");

  const [share, setShare] = useState(null);
  const [files, setFiles] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [burned, setBurned] = useState(false);

  // Decryption state for zero-knowledge shares
  const [decryptedText, setDecryptedText] = useState("");
  const [needsKey, setNeedsKey] = useState(false);
  const [manualKey, setManualKey] = useState("");
  const [activeKey, setActiveKey] = useState("");

  // Edit state (when !is_read_only)
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // UI toggles
  const [copiedText, setCopiedText] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const handleLoadedPayload = async (json) => {
    setShare(json.share);
    setFiles(json.files || []);
    setAnalytics(json.analytics || null);
    setBurned(Boolean(json.burned));

    if (json.share?.is_encrypted && json.share?.text_content) {
      const hashKey = getHashKey();
      if (hashKey) {
        try {
          const plain = await decryptTextZeroKnowledge(
            json.share.text_content,
            hashKey
          );
          setDecryptedText(plain);
          setActiveKey(hashKey);
          setNeedsKey(false);
          return;
        } catch {
          setNeedsKey(true);
        }
      } else {
        setNeedsKey(true);
      }
    } else {
      setDecryptedText(json.share?.text_content || "");
      setNeedsKey(false);
    }
  };

  useEffect(() => {
    if (!slug) return;
    let active = true;
    fetch(`/api/share/${encodeURIComponent(slug)}`)
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(async ({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Share not found.");
          return;
        }
        if (json.protected) {
          setShare(json.share);
          setNeedsPassword(true);
          return;
        }
        await handleLoadedPayload(json);
      })
      .catch(() => {
        if (active) setError("Could not load this share.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!passwordInput.trim()) return;
    setUnlocking(true);
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(slug)}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Incorrect password.");
        return;
      }
      setNeedsPassword(false);
      setAccessToken(json.accessToken || "");
      await handleLoadedPayload(json);
    } catch {
      toast.error("Could not verify password.");
    } finally {
      setUnlocking(false);
    }
  };

  const handleManualDecrypt = async (e) => {
    e.preventDefault();
    const key = manualKey.trim();
    if (!key || !share?.text_content) return;
    try {
      const plain = await decryptTextZeroKnowledge(share.text_content, key);
      setDecryptedText(plain);
      setActiveKey(key);
      setNeedsKey(false);
      toast.success("Decrypted in browser.");
    } catch {
      toast.error("Invalid decryption key.");
    }
  };

  const handleSaveEdit = async () => {
    if (!share) return;
    setSavingEdit(true);
    try {
      let textToSend = editText;
      let nextUrlHash = "";

      if (share.is_encrypted) {
        const res = await encryptTextZeroKnowledge(editText);
        textToSend = res.encryptedPayload;
        nextUrlHash = res.keyBase64Url;
      }

      const res = await fetch(`/api/share/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToSend,
          accessToken,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not save changes.");
        return;
      }

      setShare(json.share);
      setDecryptedText(editText);
      if (nextUrlHash) {
        setActiveKey(nextUrlHash);
        window.history.replaceState(null, "", `#key=${nextUrlHash}`);
      }
      setEditing(false);
      toast.success("Share updated.");
    } catch {
      toast.error("Network error while saving changes.");
    } finally {
      setSavingEdit(false);
    }
  };

  const displayText = share?.is_encrypted ? decryptedText : share?.text_content || "";

  const copyText = async () => {
    if (!displayText) return;
    await navigator.clipboard.writeText(displayText);
    setCopiedText(true);
    toast.success("Text copied to clipboard.");
    setTimeout(() => setCopiedText(false), 1800);
  };

  const downloadTxt = () => {
    if (!displayText) return;
    const blob = new Blob([displayText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${share.title ? share.title.replace(/[^a-z0-9-_]+/gi, "-") : share.slug}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tokenQuery = accessToken ? `?token=${encodeURIComponent(accessToken)}` : "";
  const shareUrl =
    typeof window !== "undefined"
      ? window.location.href
      : `https://sqrlnk.app/share/${slug}`;

  return (
    <main className="w-full flex-1 px-4 py-8 sm:px-8 lg:px-12">
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-[50vh] w-full rounded-xl" />
        </div>
      ) : error ? (
        <div className="mx-auto max-w-lg space-y-4 rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-xl font-bold text-foreground">Share unavailable</h1>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button render={<Link href="/share" />}>Create a new share</Button>
        </div>
      ) : needsPassword ? (
        <div className="mx-auto max-w-md space-y-5 rounded-xl border border-border bg-card p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Lock className="size-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">
                Password Protected Share
              </h1>
              <p className="text-xs text-muted-foreground">
                {share?.title || `/share/${slug}`}
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="unlock-share-pw">Enter password</Label>
              <Input
                id="unlock-share-pw"
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Password"
                autoFocus
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={unlocking}>
              {unlocking ? "Unlocking..." : "Unlock Share"}
            </Button>
          </form>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold sm:text-3xl">
                  {share.title || `Public Share /${share.slug}`}
                </h1>
                {share.is_read_only && (
                  <Badge variant="outline" className="gap-1">
                    <Lock className="size-3" />
                    Read-Only
                  </Badge>
                )}
                {share.is_encrypted && (
                  <Badge variant="accent" className="gap-1">
                    <ShieldCheck className="size-3" />
                    AES-256-GCM
                  </Badge>
                )}
                {(burned || share.burn_after_reading) && (
                  <Badge variant="warning" className="gap-1">
                    <Flame className="size-3" />
                    {burned ? "Burned after reading" : "Self-destructs soon"}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {share.view_count} {share.view_count === 1 ? "view" : "views"}
                {analytics?.devices?.length > 0 &&
                  ` (${analytics.devices.map((d) => `${d.name}: ${d.count}`).join(", ")})`}
                {!burned && share.expires_at
                  ? ` · Expires ${new Date(share.expires_at).toLocaleString()}`
                  : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <LiquidHeart label="Like" />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowQr((prev) => !prev)}
              >
                <QrCode className="size-3.5" />
                {showQr ? "Hide QR" : "QR Code"}
              </Button>
              <Button variant="outline" size="sm" render={<Link href="/share" />}>
                New Share
              </Button>
            </div>
          </div>

          {showQr && (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-5 sm:w-fit">
              <QrCodeDisplay
                value={shareUrl}
                size={180}
                filename={`sqrlnk-share-${share.slug}`}
              />
            </div>
          )}

          {/* Zero-Knowledge Key Prompt if missing from #hash */}
          {share.is_encrypted && needsKey ? (
            <div className="max-w-lg space-y-4 rounded-xl border border-border bg-card p-6">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <KeyRound className="size-4 text-primary" />
                <span>Decryption Key Required</span>
              </div>
              <p className="text-xs text-muted-foreground">
                This note is encrypted end-to-end in the browser. Paste the decryption key from the original share URL (<code className="font-mono">#key=...</code>) to read it.
              </p>
              <form onSubmit={handleManualDecrypt} className="flex gap-2">
                <Input
                  value={manualKey}
                  onChange={(e) => setManualKey(e.target.value)}
                  placeholder="Paste key..."
                  className="font-mono text-xs"
                  required
                />
                <Button type="submit" size="sm">
                  Decrypt
                </Button>
              </form>
            </div>
          ) : share.text_content ? (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <FileText className="size-4 text-primary" />
                  <span>Shared Text</span>
                  <span className="font-mono text-xs font-normal text-muted-foreground">
                    ({displayText.length.toLocaleString()} chars)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!share.is_read_only && !burned && !editing && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setEditText(displayText);
                        setEditing(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="xs" onClick={copyText}>
                    {copiedText ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    {copiedText ? "Copied" : "Copy"}
                  </Button>
                  <Button type="button" variant="outline" size="xs" onClick={downloadTxt}>
                    <Download className="size-3.5" />
                    .txt
                  </Button>
                </div>
              </div>

              {editing ? (
                <div className="space-y-3">
                  <Textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="min-h-[45vh] w-full bg-card font-mono text-xs sm:text-sm"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveEdit}
                      disabled={savingEdit}
                    >
                      {savingEdit ? "Saving..." : "Save Changes"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditing(false)}
                      disabled={savingEdit}
                    >
                      <X className="size-3.5" />
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <pre className="max-h-[65vh] overflow-auto rounded-xl border border-border bg-card p-5 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-foreground sm:text-sm">
                  {displayText}
                </pre>
              )}
            </section>
          ) : null}

          {files.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <FolderArchive className="size-4 text-primary" />
                  <span>Shared Files</span>
                  <span className="font-mono text-xs font-normal text-muted-foreground">
                    ({files.length} · {formatSize(share.total_size_bytes)})
                  </span>
                </div>
                <Button
                  size="sm"
                  render={
                    <a
                      href={`/api/share/${encodeURIComponent(share.slug)}/zip${tokenQuery}`}
                      download
                    />
                  }
                >
                  <FileArchive className="size-3.5" />
                  Download All (.zip)
                </Button>
              </div>

              <div className="divide-y divide-border rounded-xl border border-border bg-card">
                {files.map((file) => {
                  const fileUrl = `/api/share/${encodeURIComponent(share.slug)}/files/${file.id}${tokenQuery}`;
                  const isImage = file.mime_type?.startsWith("image/");
                  const isAudio = file.mime_type?.startsWith("audio/");
                  return (
                    <div key={file.id} className="space-y-3 px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {file.filename}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {formatSize(file.size_bytes)}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          render={<a href={fileUrl} download />}
                        >
                          <Download className="size-3.5" />
                          Download
                        </Button>
                      </div>
                      {isImage && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={fileUrl}
                          alt={file.filename}
                          className="max-h-72 rounded-lg border border-border object-contain"
                        />
                      )}
                      {isAudio && (
                        <audio controls src={fileUrl} className="w-full max-w-md" />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}

export default function ShareViewerPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <Suspense
        fallback={
          <main className="w-full flex-1 px-4 py-8 sm:px-8 lg:px-12">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="mt-4 h-[50vh] w-full rounded-xl" />
          </main>
        }
      >
        <ShareViewerContent />
      </Suspense>
      <Footer />
    </div>
  );
}
