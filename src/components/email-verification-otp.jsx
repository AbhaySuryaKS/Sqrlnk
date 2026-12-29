"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  MailCheck,
  RotateCw,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

export function EmailVerificationOtp({
  email,
  password,
  onBack,
  backLabel = "Change email",
  onVerified,
  initialCooldown = RESEND_COOLDOWN_SECONDS,
}) {
  const [otpDigits, setOtpDigits] = useState(Array(OTP_LENGTH).fill(""));
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const inputRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    setTimeout(() => inputRefs.current[0]?.focus(), 50);
  }, []);

  const handleOtpChange = (index, rawValue) => {
    const cleaned = rawValue.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < OTP_LENGTH - index && i < cleaned.length; i++) {
        next[index + i] = cleaned[i];
      }
      setOtpDigits(next);
      const focusIdx = Math.min(index + cleaned.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      const next = [...otpDigits];
      next[index - 1] = "";
      setOtpDigits(next);
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const otpCode = otpDigits.join("");

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (otpCode.length < OTP_LENGTH) {
      setError(`Please enter all ${OTP_LENGTH} digits from your email.`);
      return;
    }

    setVerifying(true);
    try {
      const res = await authClient.emailOtp.verifyEmail({
        email: email.trim(),
        otp: otpCode,
      });

      if (res?.error) {
        setError(res.error.message || "Invalid or expired verification code.");
        return;
      }

      if (res?.data?.session) {
        onVerified?.({ hasSession: true });
        return;
      }

      if (password) {
        const signInRes = await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: "/dashboard",
        });
        if (!signInRes?.error) {
          onVerified?.({ hasSession: true });
          return;
        }
      }

      setSuccess("Email verified!");
      onVerified?.({ hasSession: false });
    } catch (err) {
      setError(err?.message || "Verification failed. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendCode = async () => {
    if (cooldown > 0 || resending) return;
    setError("");
    setSuccess("");
    setResending(true);
    try {
      const res = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "email-verification",
      });
      if (res?.error) {
        setError(res.error.message || "Could not resend verification code.");
        return;
      }
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccess("A new verification code has been sent to your email.");
    } catch (err) {
      setError(err?.message || "Could not resend verification code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs text-muted-foreground">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
          <MailCheck className="size-4" />
        </div>
        <p className="leading-relaxed">
          Check your inbox (and spam folder) for your {OTP_LENGTH}-digit code. You can paste the full code directly into any box.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <Alert variant="success">
          <CheckCircle2 className="size-4" />
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleVerifyOtp} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="otp-0" className="text-xs font-medium text-muted-foreground">
            Verification code
          </Label>
          <div className="grid grid-cols-6 gap-2 sm:gap-2.5" onPaste={handleOtpPaste}>
            {otpDigits.map((digit, idx) => (
              <input
                key={idx}
                id={`otp-${idx}`}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={idx === 0 ? "one-time-code" : "off"}
                maxLength={OTP_LENGTH}
                value={digit}
                onChange={(e) => handleOtpChange(idx, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                aria-label={`Digit ${idx + 1}`}
                className="h-12 w-full rounded-xl border border-input bg-background text-center font-mono text-lg font-bold tracking-widest text-foreground shadow-2xs transition-all outline-none focus:border-primary focus:ring-3 focus:ring-ring/25"
              />
            ))}
          </div>
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={verifying || otpCode.length < OTP_LENGTH}
        >
          {verifying ? "Verifying code..." : "Verify & continue"}
        </Button>
      </form>

      <div className="flex items-center justify-between gap-2 pt-1 text-xs">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            {backLabel}
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={handleResendCode}
          disabled={cooldown > 0 || resending}
          className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-primary transition-colors hover:text-primary/80 disabled:cursor-not-allowed disabled:text-muted-foreground"
        >
          <RotateCw className={`size-3.5 ${resending ? "animate-spin" : ""}`} />
          {resending
            ? "Sending..."
            : cooldown > 0
            ? `Resend in ${cooldown}s`
            : "Resend code"}
        </button>
      </div>
    </div>
  );
}
