"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Check, Copy, Download, QrCode, RefreshCw, Send, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { QrCodeDisplay } from "@/components/qr-studio";
import { Footer } from "@/components/footer";
import { useToast } from "@/components/ui/toast";

function formatSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function DropRoomContent() {
  const params = useParams();
  const code = String(params?.code || "").toLowerCase();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [room, setRoom] = useState(null);
  const [items, setItems] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const loadRoom = useCallback(async () => {
    if (!code) return;
    try {
      const res = await fetch(`/api/room/${encodeURIComponent(code)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Room not found.");
        return;
      }
      setRoom(json.room);
      setItems(json.items || []);
      setError("");
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    if (!code) return;
    let active = true;
    fetch(`/api/room/${encodeURIComponent(code)}`)
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Room not found.");
          return;
        }
        setRoom(json.room);
        setItems(json.items || []);
        setError("");
      })
      .catch(() => {
        if (active) setError("Network error.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const interval = setInterval(loadRoom, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [code, loadRoom]);

  const sendText = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/room/${encodeURIComponent(code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        toast.error(j.error || "Could not send.");
        return;
      }
      setText("");
      loadRoom();
    } finally {
      setSending(false);
    }
  };

  const uploadFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/room/${encodeURIComponent(code)}`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        toast.error(j.error || "Upload failed.");
        return;
      }
      toast.success(`Dropped ${file.name}`);
      loadRoom();
    } finally {
      setUploading(false);
    }
  };

  const roomUrl =
    typeof window !== "undefined" ? window.location.href : `/room/${code}`;

  return (
    <main className="w-full flex-1 px-4 py-8 sm:px-8 lg:px-12">
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      ) : error ? (
        <div className="mx-auto max-w-md space-y-4 rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-xl font-bold">Room unavailable</h1>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button render={<Link href="/room" />}>Create a new room</Button>
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h1 className="font-mono text-2xl font-bold">Room /{room.code}</h1>
              <p className="text-xs text-muted-foreground">
                Live two-way drop · Expires {new Date(room.expires_at).toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowQr((p) => !p)}
              >
                <QrCode className="size-3.5" />
                {showQr ? "Hide QR" : "Join QR"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className="elastic-pull"
                onClick={loadRoom}
                title="Refresh"
              >
                <RefreshCw className="size-3.5" />
              </Button>
            </div>
          </div>

          {showQr && (
            <div className="flex flex-col items-center rounded-xl border border-border bg-card p-5 sm:w-fit">
              <QrCodeDisplay value={roomUrl} size={160} filename={`sqrlnk-room-${code}`} />
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <form onSubmit={sendText} className="flex flex-1 gap-2">
              <Input
                placeholder="Drop a message, link, or snippet..."
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <Button type="submit" loading={sending}>
                <Send className="size-3.5" />
                Send
              </Button>
            </form>
            <label className="inline-flex h-9.5 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-xs font-semibold hover:bg-accent">
              <Upload className="size-3.5" />
              {uploading ? "Uploading..." : "Drop File"}
              <input type="file" onChange={uploadFile} disabled={uploading} className="hidden" />
            </label>
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
              Room is empty. Send text or drop a file from either device.
            </div>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 px-4 py-3.5"
                >
                  {item.kind === "file" ? (
                    <>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{item.filename}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {formatSize(item.size_bytes)}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="xs"
                        render={
                          <a
                            href={`/api/room/${encodeURIComponent(code)}/files/${item.id}`}
                            download
                          />
                        }
                      >
                        <Download className="size-3.5" />
                        Download
                      </Button>
                    </>
                  ) : (
                    <>
                      <p className="min-w-0 flex-1 whitespace-pre-wrap break-words font-mono text-xs sm:text-sm">
                        {item.text_content}
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={async () => {
                          await navigator.clipboard.writeText(item.text_content);
                          setCopiedId(item.id);
                          toast.success("Copied.");
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                      >
                        {copiedId === item.id ? (
                          <Check className="size-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                      </Button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default function DropRoomPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <Suspense
        fallback={
          <main className="w-full flex-1 px-4 py-8 sm:px-8 lg:px-12">
            <Skeleton className="h-8 w-48" />
          </main>
        }
      >
        <DropRoomContent />
      </Suspense>
      <Footer />
    </div>
  );
}
