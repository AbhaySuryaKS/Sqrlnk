"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, MailCheck } from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { AuthShell, GoogleIcon } from "@/components/auth-shell";
import { EmailVerificationOtp } from "@/components/email-verification-otp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  const [verifyStep, setVerifyStep] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifiedNotice, setVerifiedNotice] = useState(false);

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

  const handleEmailSignIn = async (e) => {
    e.preventDefault();
    setError("");
    setNeedsVerification(false);
    setVerifiedNotice(false);
    setLoading(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
        callbackURL: "/dashboard",
      });
      if (res?.error) {
        const msg = res.error.message || "Invalid email or password.";
        setError(msg);
        if (
          res.error.code === "EMAIL_NOT_VERIFIED" ||
          msg.toLowerCase().includes("verif")
        ) {
          setNeedsVerification(true);
        }
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err?.message || "Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleStartVerification = async () => {
    if (!email.trim()) return;
    setError("");
    setSendingCode(true);
    try {
      const res = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "email-verification",
      });
      if (res?.error) {
        setError(res.error.message || "Could not send verification code.");
        return;
      }
      setVerifyStep(true);
    } catch (err) {
      setError(err?.message || "Could not send verification code.");
    } finally {
      setSendingCode(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/dashboard",
      });
      if (res?.error) {
        setError(res.error.message || "Google sign-in failed.");
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(err?.message || "Google sign-in is unavailable right now.");
      setGoogleLoading(false);
    }
  };

  if (verifyStep) {
    return (
      <AuthShell
        title="Verify your email"
        subtitle={
          <>
            Enter the 6-digit code sent to{" "}
            <span className="font-medium text-foreground">{email.trim()}</span>.
          </>
        }
      >
        <EmailVerificationOtp
          email={email}
          password={password}
          backLabel="Back to sign in"
          onBack={() => setVerifyStep(false)}
          onVerified={({ hasSession }) => {
            if (hasSession) {
              router.push("/dashboard");
              router.refresh();
            } else {
              setVerifyStep(false);
              setNeedsVerification(false);
              setError("");
              setVerifiedNotice(true);
            }
          }}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Sign in to Sqrlnk"
      subtitle="Access your links, folders, QR styles, and real-time analytics."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-foreground underline underline-offset-4"
          >
            Create account
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {verifiedNotice && (
          <Alert variant="success">
            <CheckCircle2 className="size-4" />
            <AlertDescription>
              Email verified! Sign in below to continue.
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="size-4" />
            <AlertDescription className="space-y-2">
              <p>{error}</p>
              {needsVerification && email.trim() && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={handleStartVerification}
                  disabled={sendingCode}
                  className="bg-background text-foreground"
                >
                  <MailCheck className="size-3.5" />
                  {sendingCode ? "Sending code..." : "Verify email with code"}
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}

        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={handleGoogleSignIn}
          disabled={googleLoading || loading}
        >
          <GoogleIcon />
          {googleLoading ? "Connecting to Google..." : "Continue with Google"}
        </Button>

        <div className="relative flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
            or email
          </span>
          <Separator className="flex-1" />
        </div>

        <form onSubmit={handleEmailSignIn} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="login-password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading || googleLoading}>
            {loading ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
