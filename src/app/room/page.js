"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Footer } from "@/components/footer";
import { useToast } from "@/components/ui/toast";

export default function DropRoomLandingPage() {
  const router = useRouter();
  const toast = useToast();
  const [checking, setChecking] = useState(true);
  const [creating, setCreating] = useState(false);
  const [joinCode, setJoinCode] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (!data?.user) {
          router.replace("/login");
          return;
        }
        setChecking(false);
      })
      .catch(() => {
        if (active) router.replace("/login");
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (checking) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col justify-center space-y-4 px-4 py-12 sm:px-6">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  const createRoom = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/room", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Could not create room.");
        return;
      }
      router.push(`/room/${json.room.code}`);
    } catch {
      toast.error("Network error.");
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = (e) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toLowerCase();
    if (!cleaned) return;
    router.push(`/room/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="space-y-2 border-b border-border pb-5">
          <div className="flex items-center gap-2.5">
            <ArrowRightLeft className="size-6 text-primary" />
            <h1 className="text-2xl font-bold sm:text-3xl">Two-Way Drop Room</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Send text and files back and forth between devices in real time.
          </p>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-border bg-card p-6">
            <h2 className="text-base font-semibold">Start a new room</h2>
            <p className="text-xs text-muted-foreground">
              Creates a 24-hour room with a short code and QR to scan from another device.
            </p>
            <Button onClick={createRoom} loading={creating} className="w-full">
              {creating ? "Creating..." : "Create Room"}
            </Button>
          </div>

          <form
            onSubmit={handleJoin}
            className="space-y-4 rounded-xl border border-border bg-card p-6"
          >
            <h2 className="text-base font-semibold">Join existing room</h2>
            <div className="space-y-1.5">
              <Label htmlFor="room-code">Room code</Label>
              <Input
                id="room-code"
                placeholder="abc123"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                className="font-mono"
                required
              />
            </div>
            <Button type="submit" variant="outline" className="w-full">
              Join Room
            </Button>
          </form>
        </div>
      </main>
      <Footer />
    </div>
  );
}
