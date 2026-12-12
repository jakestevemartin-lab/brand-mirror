import { useEffect, useRef, useState } from "react";
import type { PostDetails } from "@/lib/types";
import { useTrack } from "@/lib/use-track";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight } from "lucide-react";

import {
  AppHeader,
  CharviChip,
  ErrorNote,
  LightButton,
  Page,
  Thinking,
  useAppState,
} from "@/components/brand/shell";
import { generateWeek } from "@/lib/app.functions";
import { brandHead } from "@/lib/route-metadata";

export const Route = createFileRoute("/_authenticated/week")({
  head: () => brandHead("Your week", "Your saved weekly post plan and drafts in Brand Mirror."),
  component: WeekPage,
});

function WeekPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const state = useAppState();
  const fn = useServerFn(generateWeek);
  const track = useTrack();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const s = state.data;

  const make = useMutation({
    mutationFn: () => {
      track("new_week");
      return fn();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["app-state"] }),
    onError: (e: Error) => setError(e.message),
  });

  useEffect(() => {
    if (!s) return;
    if (!s.gap) {
      void navigate({ to: "/gap", replace: true });
      return;
    }
    if (!s.week && !started.current) {
      started.current = true;
      make.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);

  if (!s || !s.week) {
    return (
      <Page>
        {s && <AppHeader name={s.name} />}
        {error ? (
          <ErrorNote
            message={error}
            onRetry={() => {
              setError(null);
              make.mutate();
            }}
          />
        ) : (
          <Thinking
            title="Writing your week"
            lines={["Five posts, built on your three moves.", "This takes about half a minute."]}
          />
        )}
      </Page>
    );
  }

  const posted = s.posts.filter((p) => p.status === "posted").length;
  const isNew = s.gap?.verdict === "new";

  return (
    <Page>
      <AppHeader name={s.name} />
      <main className="mx-auto mt-14 flex max-w-[900px] flex-col gap-9">
        <section className="flex flex-col gap-5">
          <CharviChip className="self-start">
            {isNew
              ? "Five posts to draw your first picture. Start with Monday."
              : "Five posts to start closing your gap. Start with Monday."}
          </CharviChip>
          <h1 className="serif text-[68px] leading-none tracking-[-0.02em]">
            {isNew ? "Your first week" : "Your week"}
          </h1>
          <div className="flex items-center gap-3.5">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/10">
              <div
                className="h-2 bg-[#6E6E73] transition-all"
                style={{ width: `${(posted / Math.max(1, s.posts.length)) * 100}%` }}
              />
            </div>
            <span className="text-sm text-[#6E6E73]">
              {posted} of {s.posts.length} posted
            </span>
          </div>
        </section>

        <section className="glass overflow-hidden rounded-[28px] py-1.5">
          {s.posts.map((p, i) => (
            <Link
              key={p.id}
              to="/post/$id"
              params={{ id: p.id }}
              className={`flex items-center gap-5 px-7 py-[22px] transition-colors hover:bg-white/40 ${i < s.posts.length - 1 ? "border-b border-black/[0.08]" : ""}`}
            >
              <div className="flex w-[52px] flex-none flex-col gap-0.5">
                <span className="text-base font-semibold">{p.day}</span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="serif text-[22px] leading-tight">{p.title}</span>
                <span className="text-sm capitalize text-[#6E6E73]">
                  {p.platform} · {p.format}
                  {p.pillar ? ` · ${p.pillar}` : ""}
                </span>
                {(p.details as PostDetails | null)?.idea && (
                  <span className="text-[13px] text-[#6E6E73]">
                    {(p.details as PostDetails).adapted_from
                      ? `Same idea as ${(p.details as PostDetails).adapted_from}, reshaped for ${p.platform}`
                      : `Idea: ${(p.details as PostDetails).idea}`}
                  </span>
                )}
                {p.story_question && !p.story_answer && (
                  <span className="text-[13px] font-medium text-[#3A3A3C]">
                    Charvi has one question for you
                  </span>
                )}
              </div>
              <span
                className={`flex-none text-[13px] font-semibold ${p.status === "posted" ? "text-[#2E7D4F]" : p.status === "skipped" ? "text-[#A1A1A6]" : ""}`}
              >
                {p.status === "posted" ? "Posted" : p.status === "skipped" ? "Skipped" : "Ready"}
              </span>
              <ChevronRight className="h-[18px] w-[18px] flex-none text-[#A1A1A6]" />
            </Link>
          ))}
        </section>

        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] leading-relaxed text-[#6E6E73]">
            Don&apos;t like one? Open it and tap &ldquo;Give me another&rdquo;. Next week&apos;s
            plan learns from what you post and skip.
          </p>
          <LightButton
            className="h-11 flex-none px-6 text-[15px]"
            disabled={make.isPending}
            onClick={() => make.mutate()}
          >
            {make.isPending ? "Writing..." : "Write a new week"}
          </LightButton>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </main>
    </Page>
  );
}
