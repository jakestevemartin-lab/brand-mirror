import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { supabase } from "@/integrations/supabase/client";
import { useAuthSession } from "@/lib/auth-context";
import { BrandLogo, Page } from "@/components/brand/shell";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import {
  normalizeEmail,
  normalizeOtpCode,
  validateEmail,
  validateOtpCode,
} from "@/lib/auth-validation";

export const Route = createFileRoute("/sign-in")({
  validateSearch: (s: Record<string, unknown>): { next?: string } =>
    typeof s["next"] === "string" ? { next: oauthReturnPath(s["next"]) } : {},
  head: () => ({
    meta: [
      { title: "Sign in | Brand Mirror" },
      { name: "description", content: "Sign in to Brand Mirror with a one-time 6-digit code." },
      { property: "og:title", content: "Sign in | Brand Mirror" },
      {
        property: "og:description",
        content: "Sign in to Brand Mirror with a one-time 6-digit code.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignInPage,
});

type Step = "email" | "code";

/** Plain words for the sign-in errors people actually hit. */
function friendly(message: string) {
  const m = message.toLowerCase();
  if (m.includes("rate") || m.includes("too many") || m.includes("seconds"))
    return "Too many codes asked for just now. Wait a minute, then try again.";
  if (m.includes("expired") || m.includes("invalid") || m.includes("token"))
    return "That code didn't work. Check it, or tap Resend code for a new one.";
  return message;
}

function SignInPage() {
  const { next } = Route.useSearch();
  const destination = !next || next === "/" ? "/gap" : next;
  const navigate = useNavigate();
  const { user, isReady } = useAuthSession();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isReady && user) {
      void navigate({ to: destination, replace: true });
    }
  }, [isReady, navigate, user, destination]);

  async function handleSendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const validationError = validateEmail(email);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const normalized = normalizeEmail(email);
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: normalized,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: new URL(destination, window.location.origin).href,
      },
    });
    setSubmitting(false);

    if (error) {
      setErrorMessage(friendly(error.message));
      return;
    }

    setEmail(normalized);
    setCode("");
    setStep("code");
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const validationError = validateOtpCode(code);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.auth.verifyOtp({
      email: normalizeEmail(email),
      token: normalizeOtpCode(code),
      type: "email",
    });
    setSubmitting(false);

    if (error) {
      setErrorMessage(friendly(error.message));
      return;
    }

    await navigate({ to: destination, replace: true });
  }

  async function handleResendCode() {
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: normalizeEmail(email),
      options: {
        shouldCreateUser: true,
        emailRedirectTo: new URL(destination, window.location.origin).href,
      },
    });
    setSubmitting(false);

    if (error) {
      setErrorMessage(friendly(error.message));
      return;
    }

    setStatusMessage("We sent a fresh 6-digit code to your inbox.");
  }

  return (
    <Page className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between">
        <Link to="/">
          <BrandLogo />
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[520px] flex-1 flex-col justify-center pb-20 pt-6">
        <div className="glass rounded-[36px] p-8 sm:p-12">
          {step === "email" ? (
            <>
              <h1 className="heading-1">Save your brand</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Your story, your plan and everything Charvi learns stays in your account. We&apos;ll
                email you a 6-digit code.
              </p>
              <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                This is a free beta. We look at how people use Brand Mirror to make it better. You
                can delete your data anytime.{" "}
                <Link to="/privacy" className="underline">
                  Privacy
                </Link>
              </p>

              <form onSubmit={handleSendCode} noValidate className="mt-7 space-y-5">
                <div className="space-y-2 text-left">
                  <label htmlFor="email" className="block text-sm font-medium text-foreground">
                    Email
                  </label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="glass-field h-14 rounded-2xl"
                    disabled={submitting}
                    aria-invalid={errorMessage ? "true" : "false"}
                  />
                </div>

                {errorMessage && (
                  <p role="alert" className="text-sm text-destructive">
                    {errorMessage}
                  </p>
                )}

                <Button
                  type="submit"
                  className="btn-dark h-14 w-full rounded-full text-[17px] font-semibold"
                  disabled={submitting}
                >
                  {submitting ? "Sending code..." : "Send me a code"}
                </Button>
              </form>
            </>
          ) : (
            <>
              <h1 className="heading-1">Check your inbox</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                We sent a 6-digit code to{" "}
                <span className="font-medium text-foreground">{email}</span>. It can take a minute.
                Not there? Check your spam or promotions folder.
              </p>

              <form onSubmit={handleVerifyCode} noValidate className="mt-7 space-y-5">
                <div className="space-y-2 text-left">
                  <label htmlFor="otp-code" className="block text-sm font-medium text-foreground">
                    6-digit code
                  </label>
                  <InputOTP
                    id="otp-code"
                    maxLength={6}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="one-time-code"
                    aria-label="6-digit code"
                    value={code}
                    onChange={(value) => {
                      setCode(normalizeOtpCode(value));
                      if (errorMessage) setErrorMessage(null);
                    }}
                    disabled={submitting}
                    containerClassName="justify-between"
                  >
                    <InputOTPGroup className="grid w-full grid-cols-6 gap-2">
                      {[0, 1, 2, 3, 4, 5].map((index) => (
                        <InputOTPSlot
                          key={index}
                          index={index}
                          className="glass-field h-14 w-full rounded-2xl text-lg font-medium tabular-nums shadow-none first:rounded-2xl last:rounded-2xl"
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </div>

                {errorMessage && (
                  <p role="alert" className="text-sm text-destructive">
                    {errorMessage}
                  </p>
                )}

                {statusMessage && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {statusMessage}
                  </p>
                )}

                <Button
                  type="submit"
                  className="btn-dark h-14 w-full rounded-full text-[17px] font-semibold"
                  disabled={submitting}
                >
                  {submitting ? "Checking code..." : "Continue"}
                </Button>
              </form>

              <div className="mt-6 flex items-center justify-between border-t border-border pt-5 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setStep("email");
                    setCode("");
                    setErrorMessage(null);
                    setStatusMessage(null);
                  }}
                  disabled={submitting}
                  className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
                >
                  Use a different email
                </button>
                <button
                  type="button"
                  onClick={() => void handleResendCode()}
                  disabled={submitting}
                  className="cursor-pointer font-medium text-accent-text transition-colors hover:underline"
                >
                  Resend code
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </Page>
  );
}
