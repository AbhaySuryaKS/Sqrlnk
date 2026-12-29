"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Mail } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.user) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSent(false);
    setLoading(true);
    try {
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/reset-password`
          : "/reset-password";

      const res = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo,
      });

      if (res?.error) {
        setError(res.error.message || "Could not send password reset email.");
        return;
      }

      setSent(true);
    } catch (err) {
      setError(err?.message || "Unable to send reset email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email address and we will send you a link to reset your password."
      footer={
        <Link
          href="/login"
          className="font-semibold text-foreground underline underline-offset-4"
        >
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {sent ? (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertTitle>Reset email sent</AlertTitle>
            <AlertDescription>
              If an account exists for <strong>{email}</strong>, a password
              reset link has been emailed to your inbox. Open that link to set a
              new password.
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email">Email address</Label>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              <Mail className="size-4" />
              {loading ? "Sending reset link..." : "Send reset link"}
            </Button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
