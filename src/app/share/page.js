"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Flame,
  FolderArchive,
  Lock,
  Mic,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Footer } from "@/components/footer";
import { ShareHistoryList } from "@/components/share-history-list";
import { useToast } from "@/components/ui/toast";
import { encryptTextZeroKnowledge } from "@/lib/share-crypto";

const MAX_TEXT_CHARS = 50000;
const MAX_FILES = 5;
const MAX_TOTAL_BYTES = 15 * 1024 * 1024; // 15 MB

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PublicSharePage() {
  const router = useRouter();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);

  const [expiryUnit, setExpiryUnit] = useState("days"); // "hours" | "days" | "burn"
  const [hoursValue, setHoursValue] = useState(12);
  const [daysValue, setDaysValue] = useState(7);

  const [isReadOnly, setIsReadOnly] = useState(true);
  const [password, setPassword] = useState("");
  const [isEncrypted, setIsEncrypted] = useState(false);
  const [maxViews, setMaxViews] = useState("");
  const [folders, setFolders] = useState([]);
  const [folderId, setFolderId] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draggingOver, setDraggingOver] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.user) {
          setIsAuthenticated(true);
        }
      })
      .catch(() => {});

    fetch("/api/folders")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.folders) setFolders(data.folders);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Voice memo recording state
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const totalBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
  const charsRemaining = MAX_TEXT_CHARS - text.length;

  const addPickedFiles = (picked) => {
    if (!picked.length) return;

    const combined = [...files, ...picked];
    if (combined.length > MAX_FILES) {
      toast.error(`You can attach up to ${MAX_FILES} files per share.`);
      return;
    }

    const nextSize = combined.reduce((sum, f) => sum + (f.size || 0), 0);
    if (nextSize > MAX_TOTAL_BYTES) {
      toast.error("Total file size cannot exceed 15 MB.");
      return;
    }

    setFiles(combined);
  };

  const handleFilePick = (e) => {
    addPickedFiles(Array.from(e.target.files || []));
    e.target.value = "";
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDraggingOver(false);
    addPickedFiles(Array.from(e.dataTransfer?.files || []));
  };

  useEffect(() => {
    const onPaste = (e) => {
      const items = Array.from(e.clipboardData?.items || []);
      const pastedImages = items
        .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (pastedImages.length > 0) {
        addPickedFiles(pastedImages);
        toast.info(`Attached ${pastedImages.length} pasted image${pastedImages.length === 1 ? "" : "s"}.`);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  const toggleVoiceRecording = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Microphone recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `voice-memo-${Date.now()}.webm`, {
          type: "audio/webm",
        });
        addPickedFiles([file]);
        toast.success("Voice memo attached.");
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      toast.error("Microphone access denied.");
    }
  };

  const removeFile = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim() && files.length === 0) {
      toast.error("Enter some text or attach at least one file.");
      return;
    }
    if (text.length > MAX_TEXT_CHARS) {
      toast.error(`Text exceeds ${MAX_TEXT_CHARS.toLocaleString()} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      let payloadText = text;
      let encryptionKey = "";

      if (isEncrypted && text.trim()) {
        const encrypted = await encryptTextZeroKnowledge(text);
        payloadText = encrypted.encryptedPayload;
        encryptionKey = encrypted.keyBase64Url;
      }

      const formData = new FormData();
      if (title.trim()) formData.append("title", title.trim());
      if (customSlug.trim()) formData.append("slug", customSlug.trim());
      if (payloadText.trim()) formData.append("text", payloadText);
      formData.append("expiry_unit", expiryUnit);
      formData.append(
        "expiry_value",
        String(expiryUnit === "hours" ? hoursValue : daysValue)
      );
      formData.append("is_read_only", String(isReadOnly));
      if (password.trim()) {
        formData.append("password", password.trim());
      }
      if (maxViews && expiryUnit !== "burn") {
        formData.append("max_views", String(maxViews));
      }
      if (folderId) {
        formData.append("folder_id", folderId);
      }
      formData.append("is_encrypted", String(Boolean(encryptionKey)));

      for (const file of files) {
        formData.append("files", file);
      }

      const res = await fetch("/api/share", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not create public share.");
        return;
      }

      const hash = encryptionKey ? `#key=${encryptionKey}` : "";
      toast.success("Public share created.");
      router.push(`/share/view?slug=${encodeURIComponent(json.share.slug)}${hash}`);
    } catch {
      toast.error("Network error while creating share.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="w-full flex-1 px-4 py-8 sm:px-8 lg:px-12">
        <div className="mb-6 border-b border-border pb-4">
          <h1 className="text-2xl font-bold sm:text-3xl">
            Public Text &amp; File Share
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Share texts and files via URL over the internet.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="share-title">Title (optional)</Label>
              <Input
                id="share-title"
                placeholder="Release notes, snippet..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="share-slug">Custom URL (optional)</Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs text-muted-foreground">
                  /share/
                </span>
                <Input
                  id="share-slug"
                  placeholder="my-notes"
                  value={customSlug}
                  onChange={(e) => setCustomSlug(e.target.value)}
                  className="pl-16 font-mono"
                  maxLength={32}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="share-expiry-unit">Expiry</Label>
              <NativeSelect
                id="share-expiry-unit"
                value={expiryUnit}
                onChange={(e) => setExpiryUnit(e.target.value)}
              >
                <option value="hours">Hours (1 to 24)</option>
                <option value="days">Days (1 to 7)</option>
                <option value="burn">Burn after reading (1 view)</option>
              </NativeSelect>

              {expiryUnit === "hours" && (
                <div className="flex items-center gap-3 pt-1">
                  <input
                    type="range"
                    min={1}
                    max={24}
                    value={hoursValue}
                    onChange={(e) => setHoursValue(Number(e.target.value))}
                    aria-label="Expiry hours"
                    className="h-2 flex-1 cursor-pointer accent-primary"
                  />
                  <span className="w-18 text-right font-mono text-xs font-medium text-foreground">
                    {hoursValue} {hoursValue === 1 ? "hour" : "hours"}
                  </span>
                </div>
              )}

              {expiryUnit === "days" && (
                <div className="flex items-center gap-3 pt-1">
                  <input
                    type="range"
                    min={1}
                    max={7}
                    value={daysValue}
                    onChange={(e) => setDaysValue(Number(e.target.value))}
                    aria-label="Expiry days"
                    className="h-2 flex-1 cursor-pointer accent-primary"
                  />
                  <span className="w-18 text-right font-mono text-xs font-medium text-foreground">
                    {daysValue} {daysValue === 1 ? "day" : "days"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {folders.length > 0 && (
            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="share-folder">Folder (optional)</Label>
              <NativeSelect
                id="share-folder"
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
              >
                <option value="">No folder</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}

          <Tabs defaultValue="text" className="w-full">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList>
                <TabsTrigger value="text">
                  <FileText className="size-3.5" />
                  Text ({text.length.toLocaleString()} / 50,000)
                </TabsTrigger>
                <TabsTrigger value="files">
                  <FolderArchive className="size-3.5" />
                  Files ({files.length} / {MAX_FILES})
                </TabsTrigger>
              </TabsList>

              <span
                className={`font-mono text-xs ${
                  charsRemaining < 500
                    ? "font-semibold text-destructive"
                    : "text-muted-foreground"
                }`}
              >
                {charsRemaining.toLocaleString()} chars left · {formatSize(totalBytes)} /{" "}
                {formatSize(MAX_TOTAL_BYTES)}
              </span>
            </div>

            <TabsContent value="text" className="pt-3">
              <Textarea
                id="share-text"
                placeholder="Paste text, logs, or notes here..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={MAX_TEXT_CHARS}
                className="min-h-[42vh] w-full bg-card font-mono text-xs sm:text-sm"
              />
            </TabsContent>

            <TabsContent value="files" className="space-y-4 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Tip: Press Ctrl+V anywhere to attach a screenshot from your clipboard.
                </span>
                <Button
                  type="button"
                  variant={recording ? "destructive" : "outline"}
                  size="sm"
                  onClick={toggleVoiceRecording}
                >
                  {recording ? <Square className="size-3.5" /> : <Mic className="size-3.5" />}
                  {recording ? "Stop Recording" : "Record Voice Memo"}
                </Button>
              </div>
              <label
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDraggingOver(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingOver(true);
                }}
                onDragLeave={() => setDraggingOver(false)}
                onDrop={handleFileDrop}
                className={`flex h-44 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-all duration-200 ${
                  draggingOver
                    ? "-rotate-1 scale-[1.01] border-primary bg-primary/5 shadow-sm"
                    : "border-border bg-card hover:bg-muted/40"
                }`}
              >
                <Upload className="mb-2 size-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  Choose files to share
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Up to {MAX_FILES} files, 15 MB total (PDFs, images, code, archives)
                </p>
                <input
                  type="file"
                  multiple
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>

              {files.length > 0 && (
                <div className="divide-y divide-border rounded-xl border border-border bg-card">
                  {files.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {file.name}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {formatSize(file.size)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => removeFile(idx)}
                        aria-label={`Remove ${file.name}`}
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>

          {/* Security & Access Controls */}
          <div className="grid gap-4 border-t border-border pt-5 md:grid-cols-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
              <div className="space-y-0.5">
                <Label htmlFor="share-readonly" className="flex items-center gap-1.5 text-xs font-semibold">
                  <Lock className="size-3.5 text-muted-foreground" />
                  Read-Only Lock
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  {isReadOnly ? "Visitors can view & copy only" : "Visitors can edit this note"}
                </p>
              </div>
              <Switch
                id="share-readonly"
                checked={isReadOnly}
                onCheckedChange={setIsReadOnly}
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
              <div className="space-y-0.5">
                <Label htmlFor="share-zk" className="flex items-center gap-1.5 text-xs font-semibold">
                  <ShieldCheck className="size-3.5 text-primary" />
                  Zero-Knowledge AES-256
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Encrypted in browser; key stays in #hash
                </p>
              </div>
              <Switch
                id="share-zk"
                checked={isEncrypted}
                onCheckedChange={setIsEncrypted}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="share-pw" className="text-xs">
                Password Protection (optional)
              </Label>
              <Input
                id="share-pw"
                type="password"
                placeholder="Leave blank for open access"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="share-max-views" className="text-xs">
                View Limit (optional)
              </Label>
              <NativeSelect
                id="share-max-views"
                value={expiryUnit === "burn" ? "1" : maxViews}
                onChange={(e) => setMaxViews(e.target.value)}
                disabled={expiryUnit === "burn"}
              >
                <option value="">Unlimited views</option>
                <option value="1">1 view (Burn)</option>
                <option value="3">3 views</option>
                <option value="5">5 views</option>
                <option value="10">10 views</option>
                <option value="25">25 views</option>
              </NativeSelect>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {expiryUnit === "burn" && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                  <Flame className="size-3.5" />
                  Self-destructs after first view
                </span>
              )}
            </div>
            <Button type="submit" loading={submitting}>
              {submitting ? "Creating share..." : "Create public share"}
            </Button>
          </div>
        </form>

        {isAuthenticated && (
          <section className="mt-12 border-t border-border pt-8">
            <ShareHistoryList title="Your Share History" showCreateButton={false} />
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
