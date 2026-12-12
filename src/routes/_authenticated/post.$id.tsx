import { useState } from "react";
import { useTrack } from "@/lib/use-track";
import type { PostDetails } from "@/lib/types";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

import {
  AppHeader,
  CHARVI,
  charviFace,
  copyText,
  DarkButton,
  ErrorNote,
  LightButton,
  Page,
  useAppState,
} from "@/components/brand/shell";
import { answerStory, regeneratePost, setPostStatus } from "@/lib/app.functions";
import { brandHead } from "@/lib/route-metadata";

export const Route = createFileRoute("/_authenticated/post/$id")({
  head: () =>
    brandHead("One post", "Review your saved post caption and creative brief in Brand Mirror."),
  component: PostPage,
});

function CopyBlock({ label, text, hint }: { label: string; text: string; hint?: string }) {
  const [copied, setCopied] = useState(false);
  const track = useTrack();
  return (
    <div className="glass flex flex-col gap-3.5 rounded-[22px] px-6 py-[22px]">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">{label}</span>
        <button
          type="button"
          onClick={async () => {
            if (!(await copyText(text))) {
              toast.error("Couldn't copy here. Press and hold the text to copy it.");
              return;
            }
            track("copy", { what: label });
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
          className="glass h-10 cursor-pointer rounded-full px-4 text-sm font-medium"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="select-text whitespace-pre-line text-base leading-relaxed text-[#3A3A3C]">
        {text}
      </p>
      {hint && <span className="text-[13px] text-[#6E6E73]">{hint}</span>}
    </div>
  );
}

function Slides({
  slides,
  document,
}: {
  slides: Array<{ title: string; body: string }>;
  document: boolean;
}) {
  const all = slides.map((s, i) => `Slide ${i + 1}: ${s.title}\n${s.body}`).join("\n\n");
  return (
    <div className="flex flex-col gap-3">
      <CopyBlock
        label={document ? "Document slides (all)" : "Carousel slides (all)"}
        text={all}
        hint={
          document
            ? "Make these in Canva or Google Slides and upload as a PDF document."
            : "Make these in Canva or with the design prompt below. One idea per slide."
        }
      />
      <div className="flex snap-x gap-3 overflow-x-auto pb-2">
        {slides.map((s, i) => (
          <div
            key={i}
            className="glass flex aspect-[4/5] w-[200px] shrink-0 snap-start flex-col gap-2 rounded-[18px] p-4"
          >
            <span className="text-[12px] text-[#6E6E73]">
              {i + 1}/{slides.length}
            </span>
            <span className="text-[16px] font-semibold leading-snug">{s.title}</span>
            <span className="text-[13px] leading-snug text-[#3A3A3C]">{s.body}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const PLAY_LABELS: Record<string, string> = {
  agree_extend: "Agree and extend",
  disagree: "Respectful disagreement",
  reframe: "Reframe",
  so_what: "What it means for you",
  proof: "Proof from experience",
  steelman: "Steelman",
  zoom: "Zoom in or out",
  translate: "Translate",
  stance: "Your stance",
};

function StoryQuestion({ id, question }: { id: string; question: string }) {
  const qc = useQueryClient();
  const fn = useServerFn(answerStory);
  const track = useTrack();
  const [answer, setAnswer] = useState("");
  const save = useMutation({
    mutationFn: () => {
      track("answer_story");
      return fn({ data: { id, answer } });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["app-state"] });
      toast.success("Saved. Charvi rewrote the post with your story.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <section className="glass flex flex-col gap-4 rounded-[22px] px-6 py-[22px]">
      <div className="flex items-start gap-3">
        <img src={CHARVI} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium text-[#6E6E73]">
            Charvi has one question. It makes this post yours.
          </span>
          <p className="text-[19px] leading-snug">{question}</p>
        </div>
      </div>
      <textarea
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        rows={3}
        maxLength={1200}
        placeholder="A line or two is enough."
        className="glass-field rounded-xl px-4 py-3 text-[16px] outline-none"
      />
      <DarkButton
        className="self-start px-6"
        disabled={answer.trim().length < 3 || save.isPending}
        onClick={() => save.mutate()}
      >
        {save.isPending ? "Rewriting..." : "Use my story"}
      </DarkButton>
    </section>
  );
}

function PostPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const state = useAppState();
  const statusFn = useServerFn(setPostStatus);
  const regenFn = useServerFn(regeneratePost);
  const track = useTrack();

  const refresh = () => qc.invalidateQueries({ queryKey: ["app-state"] });
  const posted = useMutation({
    mutationFn: (status: "posted" | "skipped" | "ready") => {
      if (status !== "ready") track(status === "posted" ? "mark_posted" : "mark_skipped");
      return statusFn({ data: { id, status } });
    },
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
    mutationFn: () => {
      track("regenerate");
      return regenFn({ data: { id } });
    },
    onSuccess: () => void refresh(),
    onError: (e: Error) => toast.error(e.message),
  });

  const s = state.data;
  if (!s) return <Page />;
  const p =
    s.posts.find((x) => x.id === id) ??
    s.pastWeeks.flatMap((w) => w.posts).find((x) => x.id === id);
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
          <h1 className="heading-1 !leading-[1.05]">{p.title}</h1>
          {(p.pillar || p.play || (p.details as PostDetails | null)?.idea) && (
            <div className="flex flex-wrap gap-2">
              {(p.details as PostDetails | null)?.idea && (
                <span className="rounded-full bg-[#2C2C2E] px-3 py-1 text-[13px] font-medium text-white">
                  {(p.details as PostDetails).adapted_from
                    ? `${(p.details as PostDetails).idea} · reshaped from ${(p.details as PostDetails).adapted_from}`
                    : `Idea: ${(p.details as PostDetails).idea}`}
                </span>
              )}
              {p.pillar && (
                <span className="glass rounded-full px-3 py-1 text-[13px] font-medium">
                  {p.pillar}
                </span>
              )}
              {p.play && (
                <span className="glass rounded-full px-3 py-1 text-[13px] font-medium">
                  {PLAY_LABELS[p.play] ?? p.play}
                </span>
              )}
            </div>
          )}
        </section>

        {p.why && (
          <section className="flex flex-col gap-2">
            <h2 className="font-sans text-sm font-semibold text-[#6E6E73]">Why this post</h2>
            <p className="text-[19px] leading-relaxed">{p.why}</p>
            {(p.details as PostDetails | null)?.source && (
              <a
                href={(p.details as PostDetails).source!.url}
                target="_blank"
                rel="noopener noreferrer"
                className="self-start rounded-full border border-white/90 bg-white/70 px-3.5 py-[7px] text-[13px] font-medium"
              >
                Based on: {(p.details as PostDetails).source!.label} ↗
              </a>
            )}
          </section>
        )}

        {p.story_question && !p.story_answer && (
          <StoryQuestion key={p.id + p.story_question} id={p.id} question={p.story_question} />
        )}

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
          {(() => {
            const d = (p.details ?? {}) as PostDetails;
            const isVideo = /reel|short|video/i.test(p.format ?? "");
            const isCarousel = /carousel/i.test(p.format ?? "");
            return (
              <>
                {d.slides && d.slides.length > 0 && (
                  <Slides slides={d.slides} document={/document/i.test(p.format ?? "")} />
                )}
                {p.reel_script && (
                  <CopyBlock
                    label={/faceless/i.test(p.format ?? "") ? "Voiceover script" : "Script"}
                    text={p.reel_script}
                  />
                )}
                {d.shots && d.shots.length > 0 && (
                  <CopyBlock
                    label={/faceless/i.test(p.format ?? "") ? "Footage to film or find" : "Shots"}
                    text={d.shots.map((x, i) => `${i + 1}. ${x}`).join("\n")}
                  />
                )}
                {d.on_screen_text && d.on_screen_text.length > 0 && (
                  <CopyBlock label="On-screen text" text={d.on_screen_text.join("\n")} />
                )}
                {d.cover && <CopyBlock label="Cover" text={d.cover} />}
                {p.caption && (
                  <CopyBlock label={isVideo || isCarousel ? "Caption" : "Post"} text={p.caption} />
                )}
                {p.image_prompt && (
                  <CopyBlock
                    label={isCarousel ? "Design prompt for the slides" : "Image prompt"}
                    text={p.image_prompt}
                    hint="Paste into ChatGPT or Gemini to create it."
                  />
                )}
                {d.photo_idea && <CopyBlock label="Use your own photo" text={d.photo_idea} />}
              </>
            );
          })()}
        </section>

        {p.status === "posted" && (
          <section className="glass flex items-center gap-4 rounded-[22px] px-5 py-4">
            <img
              src={charviFace("proud")}
              alt=""
              className="h-14 w-14 flex-none rounded-full border border-white/80 object-cover"
            />
            <p className="text-[17px] leading-snug">
              Posted. That&apos;s one more step toward how you want to be seen. I&apos;ll learn from
              it for next week.
            </p>
          </section>
        )}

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
