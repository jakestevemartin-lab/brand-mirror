import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { getAppState, sendFeedback } from "@/lib/app.functions";
import { cn } from "@/lib/utils";

export const CHARVI = "/charvi.webp";

/** The Brand Mirror logo: the offset glass mark plus the serif wordmark. */
export function BrandLogo({ size = 40 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/logo-mark.svg" alt="" width={size} height={size} className="block" />
      <span className="font-sans text-[22px] font-normal leading-none tracking-[-0.005em] text-foreground">
        Brand Mirror
      </span>
    </span>
  );
}

export type CharviMood = "listening" | "thinking" | "explaining" | "proud";
export const charviPhoto = (mood: CharviMood) => `/charvi-${mood}.webp`;
export const charviFace = (mood: CharviMood) => `/charvi-${mood}-face.webp`;

/** Large portrait of Charvi for the big moments. A soft ring pulses while she is busy. */
export function CharviPortrait({
  mood,
  size = 220,
  pulse = false,
}: {
  mood: CharviMood;
  size?: number;
  pulse?: boolean;
}) {
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {pulse && (
        <div
          className="absolute inset-0 rounded-[40px] border-2 border-[#8D919C]"
          style={{ animation: "bm-ring 2s ease-out infinite" }}
        />
      )}
      <img
        src={charviPhoto(mood)}
        alt="Charvi, your AI brand strategist"
        width={size}
        height={size}
        className="relative h-full w-full rounded-[40px] border border-white/80 object-cover shadow-[0_30px_60px_-28px_rgba(0,0,0,0.45)]"
      />
    </div>
  );
}

export function useAppState() {
  const fn = useServerFn(getAppState);
  return useQuery({ queryKey: ["app-state"], queryFn: () => fn() });
}

export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="blob"
        style={{
          width: 700,
          height: 700,
          left: -200,
          top: 380,
          background: "#AEB2BE",
          opacity: 0.7,
        }}
      />
      <div
        className="blob"
        style={{
          width: 640,
          height: 640,
          right: -160,
          top: 300,
          background: "#B8BBC6",
          opacity: 0.65,
        }}
      />
      <div
        className="blob"
        style={{
          width: 520,
          height: 520,
          left: "40%",
          top: 520,
          background: "#C9CBD3",
          opacity: 0.35,
        }}
      />
    </div>
  );
}

export function Page({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className="relative min-h-screen text-foreground">
      <Backdrop />
      <div className={cn("relative z-10 px-5 pb-24 pt-6 sm:px-8", className)}>{children}</div>
    </div>
  );
}

export function AppHeader({ name }: { name?: string | undefined }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const tab = (to: string, label: string) => (
    <Link
      to={to}
      className={cn(
        "rounded-full px-4 py-2 text-sm font-medium tracking-[-0.01em] text-foreground transition-colors",
        path.startsWith(to) && "bg-white/85 shadow-[0_1px_3px_rgba(0,0,0,0.08)]",
      )}
    >
      {label}
    </Link>
  );
  const initial = (name || "You").trim().charAt(0).toUpperCase();
  return (
    <header className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
      <Link to="/" className="hidden sm:block">
        <BrandLogo />
      </Link>
      <nav className="glass flex gap-1 rounded-full p-[5px]">
        {tab("/gap", "My gap")}
        {tab("/week", "This week")}
      </nav>
      <Link
        to="/me"
        className={cn(
          "glass flex h-11 items-center gap-2.5 rounded-full pl-[5px] pr-4 text-sm font-medium",
          path.startsWith("/me") && "bg-white/80",
        )}
      >
        <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-gradient-to-br from-[#8D919C] to-[#48484A] text-sm font-semibold text-white">
          {initial}
        </span>
        <span className="hidden sm:inline">{name || "Me"}</span>
      </Link>
    </header>
  );
}

export function CharviChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "glass inline-flex items-center gap-2.5 rounded-full py-[5px] pl-[5px] pr-4",
        className,
      )}
    >
      <img src={CHARVI} alt="Charvi" className="h-8 w-8 rounded-full object-cover" />
      <span className="text-sm text-[#3A3A3C]">{children}</span>
    </div>
  );
}

export function DarkButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "btn-dark inline-flex h-14 cursor-pointer items-center justify-center rounded-full px-9 text-[17px] font-semibold tracking-[-0.01em]",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function LightButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "glass inline-flex h-14 cursor-pointer items-center justify-center rounded-full px-9 text-[17px] font-medium disabled:opacity-50",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Thinking({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 pt-24 text-center">
      <CharviPortrait mood="thinking" size={200} pulse />
      <h1 className="serif text-5xl leading-tight">{title}</h1>
      <div className="flex flex-col gap-1 text-[17px] text-muted-foreground">
        {lines.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="glass mx-auto mt-16 flex max-w-lg flex-col items-center gap-4 rounded-[28px] p-8 text-center">
      <img src={CHARVI} alt="" className="h-14 w-14 rounded-full object-cover" />
      <p className="text-[17px] leading-relaxed">{message}</p>
      {onRetry && <DarkButton onClick={onRetry}>Try again</DarkButton>}
    </div>
  );
}

export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const path = useRouterState({ select: (s) => s.location.pathname });
  const fn = useServerFn(sendFeedback);
  const m = useMutation({
    mutationFn: () => fn({ data: { message, page: path } }),
    onSuccess: () => {
      toast.success("Thank you. Jake reads every one of these.");
      setMessage("");
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <div className="glass flex w-[320px] flex-col gap-3 rounded-[24px] p-5">
          <span className="text-[15px] font-semibold">What would make this better?</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            placeholder="Anything that felt off, confusing or great."
            className="glass-field resize-none rounded-2xl p-3 text-[15px] outline-none"
          />
          <DarkButton
            className="h-11 px-6 text-[15px]"
            disabled={message.trim().length < 2 || m.isPending}
            onClick={() => m.mutate()}
          >
            {m.isPending ? "Sending..." : "Send"}
          </DarkButton>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="glass cursor-pointer rounded-full px-5 py-3 text-sm font-medium"
      >
        {open ? "Close" : "Feedback"}
      </button>
    </div>
  );
}
