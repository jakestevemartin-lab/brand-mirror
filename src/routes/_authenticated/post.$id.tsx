import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

import {
  AppHeader,
  DarkButton,
  ErrorNote,
  LightButton,
  Page,
  useAppState,
} from "@/components/brand/shell";
import { regeneratePost, setPostStatus } from "@/lib/app.functions";
import { brandHead } from "@/lib/route-metadata";

export const Route = createFileRoute("/_authenticated/post/$id")({
  head: () => brandHead("One post", "Review your saved post caption and creative brief in Brand Mirror."),
  component: PostPage,
});

function CopyBlock({ label, text, hint }: { label: string; text: string; hint?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="glass flex flex-col gap-3.5 rounded-[22px] px-6 py-[22px]">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">{label}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
          className="glass h-10 cursor-pointer rounded-full px-4 text-sm font-medium"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="whitespace-pre-line text-base leading-relaxed text-[#3A3A3C]">{text}</p>
      {hint && <span className="text-[13px] text-[#6E6E73]">{hint}</span>}
    </div>
  );
}

function PostPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const state = useAppState();
  const statusFn = useServerFn(setPostStatus);
  const regenFn = useServerFn(regeneratePost);

  const refresh = () => qc.invalidateQueries({ queryKey: ["app-state"] });
  const posted = useMutation({
    mutationFn: (status: "posted" | "skipped" | "ready") => statusFn({ data: { id, status } }),
    onSuccess: (_d, status) => {
      void refresh();
      toast.success(
        status === "posted"
          ? "Nice. Charvi will learn from how it does."
          : status === "skipped"
            ? "Skipped. Fewer posts like this."
            : "Back on your list.",
      );
    },
  });
  const regen = useMutation({
    mutationFn: () => regenFn({ data: { id } }),
    onSuccess: () => void refresh(),
    onError: (e: Error) => toast.error(e.message),
  });

  const s = state.data;
  if (!s) return <Page />;
  const p = s.posts.find((x) => x.id === id);
  if (!p) {
    return (
      <Page>
        <AppHeader name={s.name} />
        <ErrorNote message="This post isn't in your current week anymore." />
      </Page>
    );
  }

  return (
    <Page>
      <AppHeader name={s.name} />
      <main
        className={`mx-auto mt-12 flex max-w-[900px] flex-col gap-9 transition-opacity ${regen.isPending ? "opacity-40" : ""}`}
      >
        <Link
          to="/week"
          className="flex items-center gap-1.5 text-[15px] font-medium text-[#6E6E73]"
        >
          <ChevronLeft className="h-[18px] w-[18px]" />
          Your week
        </Link>

        <section className="flex flex-col gap-3.5">
          <span className="text-[15px] capitalize text-[#6E6E73]">
            {p.day} · {p.platform} {p.format}
          </span>
          <h1 className="serif text-[56px] leading-[1.05] tracking-[-0.02em]">{p.title}</h1>
        </section>

        {p.topic && (
          <section className="flex flex-col gap-2">
            <h2 className="font-sans text-sm font-semibold text-[#6E6E73]">Topic</h2>
            <p className="text-[19px] leading-relaxed">{p.topic}</p>
          </section>
        )}

        {p.point_of_view && (
          <section className="flex flex-col gap-2 rounded-[22px] border border-white/85 bg-white/55 px-[26px] py-6">
            <h2 className="font-sans text-sm font-semibold text-[#3A3A3C]">Your point of view</h2>
            <p className="serif text-[28px] leading-[1.25]">{p.point_of_view}</p>
          </section>
        )}

        <section className="flex flex-col gap-4">
          <h2 className="font-sans text-sm font-semibold text-[#6E6E73]">The post</h2>
          {p.caption && <CopyBlock label="Caption" text={p.caption} />}
          {p.image_prompt && (
            <CopyBlock
              label="Image prompt"
              text={p.image_prompt}
              hint="Paste into ChatGPT or Gemini to create the image."
            />
          )}
          {p.reel_script && <CopyBlock label="Reel script" text={p.reel_script} />}
        </section>

        <section className="flex flex-wrap gap-3">
          {p.status === "posted" ? (
            <LightButton className="min-w-[200px] flex-1" onClick={() => posted.mutate("ready")}>
              Posted. Undo
            </LightButton>
          ) : (
            <DarkButton
              className="min-w-[200px] flex-1"
              disabled={posted.isPending}
              onClick={() => posted.mutate("posted")}
            >
              I posted this
            </DarkButton>
          )}
          <LightButton
            className="min-w-[200px] flex-1"
            disabled={regen.isPending}
            onClick={() => regen.mutate()}
          >
            {regen.isPending ? "Thinking of another..." : "Give me another"}
          </LightButton>
        </section>
        {p.status !== "skipped" && p.status !== "posted" && (
          <button
            type="button"
            onClick={() => posted.mutate("skipped")}
            className="cursor-pointer self-start text-sm text-[#6E6E73]"
          >
            Skip this one
          </button>
        )}
      </main>
    </Page>
  );
}
