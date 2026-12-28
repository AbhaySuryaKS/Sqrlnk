"use client";

import { Suspense, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function UnlockSlugPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 text-xs text-muted-foreground">
          Loading...
        </div>
      }
    >
      <UnlockSlugContent />
    </Suspense>
  );
}

function UnlockSlugContent() {
  const params = useParams();
  const slug = String(params?.slug || "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/links/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Incorrect password.");
        return;
      }
      if (data.destination_url) {
        window.location.href = data.destination_url;
      }
    } catch {
      setError("Unable to verify password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-border bg-card p-6 shadow-lg sm:p-8">
        <div className="space-y-2">
          <Badge variant="outline">
            <Lock className="size-3" />
            Protected Link
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight">Enter password</h1>
          <p className="text-sm text-muted-foreground">
            The link <code className="font-mono text-foreground">/{slug}</code> is
            password-protected. Enter the password to continue.
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="unlock-pw">Password</Label>
            <Input
              id="unlock-pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter link password"
              autoFocus
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Verifying..." : "Unlock & Continue"}
            {!loading && <ArrowRight className="size-4" />}
          </Button>
        </form>

        <div className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
          <Link href="/" className="underline underline-offset-4 hover:text-foreground">
            Return to Sqrlnk
          </Link>
        </div>
      </div>
    </div>
  );
}
