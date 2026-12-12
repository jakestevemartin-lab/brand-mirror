import { useEffect, useRef, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import {
  AppHeader,
  CHARVI,
  charviFace,
  CharviChip,
  ErrorNote,
  Page,
  Thinking,
  useAppState,
} from "@/components/brand/shell";
import { findLane, generateGap, getAppState, pollScrapes } from "@/lib/app.functions";
import type { GapData } from "@/lib/types";
import { brandHead } from "@/lib/route-metadata";

export const Route = createFileRoute("/_authenticated/gap")({
  head: () =>
    brandHead(
      "Your brand gap",
      "Your personal brand gap and suggested next moves in Brand Mirror.",
    ),
  component: GapPage,
});

function GapPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const state = useAppState();
  const poll = useServerFn(pollScrapes);
  const generate = useServerFn(generateGap);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const s = state.data;

  useEffect(() => {
    if (!s) return;
    if (s.nextStep === "profiles") void navigate({ to: "/profiles", replace: true });
    else if (s.nextStep === "call") void navigate({ to: "/call", replace: true });
  }, [s, navigate]);

  const lane = useServerFn(findLane);
  const fetchState = useServerFn(getAppState);

  async function run() {
    setError(null);
    try {
      // Look for people in their space (its own short request), then let every read finish.
      await lane().catch(() => undefined);
      for (let i = 0; i < 24; i++) {
        const r = await poll();
        if (!r.pending) break;
        await new Promise((res) => setTimeout(res, 5000));
      }
      await generateAndWait(generate, fetchState);
      await qc.invalidateQueries({ queryKey: ["app-state"] });
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    if (!s || s.nextStep !== "gap" || s.gap || started.current) return;
    started.current = true;
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);

  if (state.error)
    return (
      <Page>
        <ErrorNote message={(state.error as Error).message} onRetry={() => void state.refetch()} />
      </Page>
    );

  if (!s || s.nextStep !== "gap" || !s.gap) {
    return (
      <Page>
        {s && <AppHeader name={s.name} />}
        {error ? (
          <ErrorNote message={error} onRetry={() => void run()} />
        ) : (
          <Thinking
            title="Working out your gap"
            stepSecs={40}
            hint="This usually takes 2 to 4 minutes. Keep this page open."
            lines={[
              "Reading your posts on every platform.",
              "Finding people in your space.",
              "Comparing your posts with what you told me.",
              "Writing your gap and your first moves.",
            ]}
          />
        )}
      </Page>
    );
  }

  return (
    <Page>
      <AppHeader name={s.name} />
      {(s.gap.callNewer || s.gap.stale) && <RefreshGap afterCall={s.gap.callNewer} />}
      <ProfilesRead reads={s.reads} />
      <GapView data={s.gap.data} name={s.name} isNew={s.gap.verdict === "new"} />
    </Page>
  );
}

/** Asks for the gap until it exists. If another request is already writing it (a refresh or a
 * second tab), waits for that one instead of starting it again. */
async function generateAndWait(
  generate: () => Promise<{ ok: boolean; busy?: boolean }>,
  fetchState: () => Promise<{ gap: { created_at: string | null } | null }>,
) {
  const before = (await fetchState()).gap?.created_at ?? null;
  const r = await generate();
  if (!r.busy) return;
  for (let i = 0; i < 48; i++) {
    await new Promise((res) => setTimeout(res, 5000));
    const now = (await fetchState()).gap?.created_at ?? null;
    if (now && now !== before) return;
  }
  throw new Error("Your gap is taking longer than usual. Please try again in a minute.");
}

/** Something changed after the gap was written: a new call, or a profile read that finished late. */
function RefreshGap({ afterCall }: { afterCall: boolean }) {
  const qc = useQueryClient();
  const poll = useServerFn(pollScrapes);
  const generate = useServerFn(generateGap);
  const lane = useServerFn(findLane);
  const fetchState = useServerFn(getAppState);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      if (afterCall) await lane().catch(() => undefined);
      for (let i = 0; i < 12 && alive; i++) {
        const r = await poll().catch(() => ({ pending: true }));
        if (!r.pending) break;
        await new Promise((res) => setTimeout(res, 5000));
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [poll, lane, afterCall]);
  if (!ready) return null;
  return (
    <section className="glass mx-auto mt-6 flex max-w-[1200px] flex-col items-start justify-between gap-4 rounded-[24px] px-6 py-5 sm:flex-row sm:items-center">
      <div className="flex flex-col gap-1">
        <span className="text-[17px] font-semibold">
          {afterCall ? "You talked to me again." : "I've read more since this gap was written."}
        </span>
        <span className="text-[15px] text-[#6E6E73]">
          {afterCall
            ? "Update your gap so it uses our new conversation."
            : "Update it so it covers everything I've read."}{" "}
          It takes 2 to 4 minutes.
        </span>
        {err && <span className="text-[14px] text-[#B42318]">{err}</span>}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            await generateAndWait(generate, fetchState);
            await qc.invalidateQueries({ queryKey: ["app-state"] });
          } catch (e) {
            setErr((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
        className="btn-dark h-11 shrink-0 cursor-pointer rounded-full px-6 text-[15px] font-semibold disabled:opacity-50"
      >
        {busy ? "Updating..." : "Update my gap"}
      </button>
    </section>
  );
}

/** Shows what each profile read found, so a typo or a private account is caught. */
function ProfilesRead({
  reads,
}: {
  reads: Array<{ platform: string; status: string; name: string; posts: number }>;
}) {
  if (!reads.length) return null;
  const problem = reads.some((r) => r.status === "failed" || (r.status === "done" && !r.posts));
  return (
    <section className="mx-auto mt-6 flex max-w-[1200px] flex-wrap items-center gap-2 text-[14px]">
      <span className="text-[#6E6E73]">I read:</span>
      {reads.map((r) => (
        <span key={r.platform} className="glass rounded-full px-3.5 py-1.5">
          <b className="font-semibold">{PLATFORM_NAMES[r.platform] ?? r.platform}</b>{" "}
          {r.status === "running"
            ? "still reading"
            : r.status === "failed"
              ? "couldn't be read"
              : r.posts
                ? `${r.name ? `${r.name}, ` : ""}${r.posts} posts`
                : "no posts found at that handle"}
        </span>
      ))}
      <Link
        to="/profiles"
        search={{ edit: true }}
        className={`rounded-full px-3.5 py-1.5 font-medium underline-offset-2 hover:underline ${problem ? "text-[#B42318]" : "text-[#6E6E73]"}`}
      >
        {problem ? "Not you? Fix your profiles" : "Not you? Change profiles"}
      </Link>
    </section>
  );
}

const PLATFORM_NAMES: Record<string, string> = {
  instagram: "Instagram",
  linkedin: "LinkedIn",
  youtube: "YouTube",
};

/** The founder chooses: one combined gap, or the exact gap on each platform. */
function PlatformGaps({ data }: { data: GapData }) {
  const list = data.platforms ?? [];
  const [view, setView] = useState<"combined" | "platform">(
    list.length > 1 ? "platform" : "combined",
  );
  return (
    <div className="mt-6 flex w-full max-w-[1000px] flex-col items-center gap-5">
      <div className="glass flex gap-1 rounded-full p-[5px]">
        {(
          [
            ["combined", "Combined gap"],
            ["platform", "Gap by platform"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={`cursor-pointer rounded-full px-4 py-2 text-[14px] font-medium ${view === key ? "bg-white/90 shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "text-[#6E6E73]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {view === "combined" ? (
        <div className="glass w-full rounded-[28px] p-7 text-left">
          <span className="label-caps">Across everything you post</span>
          <p className="mt-2 text-[17px] leading-relaxed">
            Today you come across as <strong>{data.todayLabel}</strong>. You want to be seen as{" "}
            <strong>{data.wantLabel}</strong>. {data.todayText}
          </p>
        </div>
      ) : (
        <div className={`grid w-full gap-4 ${list.length > 1 ? "md:grid-cols-2" : ""}`}>
          {list.map((p) => (
            <div
              key={p.platform}
              className="glass flex flex-col gap-3 rounded-[28px] p-7 text-left"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[19px] font-semibold">
                  {PLATFORM_NAMES[p.platform] ?? p.platform}
                </span>
                <span className="rounded-full bg-black/[0.06] px-3 py-1 text-[13px] capitalize">
                  {p.state}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="label-caps">Today</span>
                <span className="text-[15px] leading-snug">{p.today}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="label-caps">The gap here</span>
                <span className="text-[15px] leading-snug">{p.gap}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="label-caps">First move</span>
                <span className="text-[15px] leading-snug text-[#3A3A3C]">{p.first_move}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function GapView({ data, name, isNew }: { data: GapData; name: string; isNew: boolean }) {
  const l = Math.min(data.todayPos, data.wantPos);
  const r = Math.max(data.todayPos, data.wantPos);
  const close = r - l < 30;
  const edge = (p: number): [string, "left" | "right" | "center"] =>
    p < 25 ? ["-14px", "left"] : p > 75 ? ["calc(-100% + 14px)", "right"] : ["-50%", "center"];
  const [ts, ta] = close ? (["calc(-100% + 14px)", "right"] as const) : edge(data.todayPos);
  const [ws, wa] = close ? (["-14px", "left"] as const) : edge(data.wantPos);

  return (
    <main className="mx-auto mt-14 flex max-w-[1200px] flex-col">
      {/* The answer */}
      <section className="flex flex-col items-center gap-[18px] text-center">
        <CharviChip>
          {isNew
            ? `You're starting fresh${name ? `, ${name}` : ""}. That's a good thing.`
            : `Here's what I noticed${name ? `, ${name}` : ""}.`}
        </CharviChip>
        <span className="label-caps mt-1.5 !text-[13px] !text-[#6E6E73]">Your brand gap</span>
        <h1 className="heading-display">
          {data.verdictA}
          <em>{data.verdictEm}</em>
          {data.verdictB}
        </h1>

        <div className="glass mt-2.5 w-full rounded-[36px] px-6 pb-4 pt-14 sm:px-[72px]">
          <div className="relative h-[136px]">
            <div className="absolute inset-x-0 top-[47px] h-0.5 rounded bg-black/10" />
            <div
              className="absolute top-[42px] h-3 rounded-full bg-gradient-to-r from-[#C9CCD4] to-[#6E6E73]"
              style={{ left: `${l}%`, width: `${r - l}%` }}
            />
            <span
              className="absolute -top-3.5 -translate-x-1/2 whitespace-nowrap rounded-full border border-black/10 bg-white/85 px-4 py-[7px] text-sm font-semibold shadow-[0_6px_16px_-8px_rgba(0,0,0,0.2)]"
              style={{ left: `${(l + r) / 2}%` }}
            >
              {data.gapLabel}
            </span>
            <div
              className="absolute top-[34px] h-7 w-7 -translate-x-1/2 rounded-full border-[3px] border-[#A7ABB5] bg-white shadow"
              style={{ left: `${data.todayPos}%` }}
            />
            <div
              className="absolute top-[34px] h-7 w-7 -translate-x-1/2 rounded-full border-[3px] border-white bg-[#6E6E73] shadow"
              style={{ left: `${data.wantPos}%` }}
            />
            <div
              className="absolute top-[84px] flex w-[min(240px,40vw)] flex-col gap-1"
              style={{ left: `${data.todayPos}%`, transform: `translateX(${ts})`, textAlign: ta }}
            >
              <span className="label-caps">How people see you</span>
              <span className="text-xl font-semibold tracking-[-0.02em] text-[#6E6E73]">
                {data.todayLabel}
              </span>
            </div>
            <div
              className="absolute top-[84px] flex w-[min(240px,40vw)] flex-col gap-1"
              style={{ left: `${data.wantPos}%`, transform: `translateX(${ws})`, textAlign: wa }}
            >
              <span className="label-caps !text-foreground">How you want to be seen</span>
              <span className="text-xl font-semibold tracking-[-0.02em]">{data.wantLabel}</span>
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex max-w-[900px] items-end gap-4">
          <img
            src={charviFace("explaining")}
            alt="Charvi"
            className="h-16 w-16 flex-none rounded-full border border-white/80 object-cover shadow-[0_6px_16px_-6px_rgba(0,0,0,0.35)]"
          />
          <div className="glass rounded-[30px_30px_30px_8px] px-9 pb-[30px] pt-7 text-left">
            <span className="label-caps mb-2.5 block">Charvi says</span>
            <p className="serif text-[32px] leading-[1.12] sm:text-[40px]">
              &ldquo;{data.sentence}&rdquo;
            </p>
          </div>
        </div>
        {data.platforms && data.platforms.length > 0 && <PlatformGaps data={data} />}
        <a
          href="#why"
          className="mt-1.5 text-[15px] font-medium text-[#6E6E73] hover:text-foreground"
        >
          Why we say this ↓
        </a>
      </section>

      {/* Why */}
      <section id="why" className="mt-10 flex flex-col gap-[18px]">
        <span className="label-caps ml-2 !text-[13px] !text-[#6E6E73]">Why we say this</span>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="glass flex flex-col gap-[18px] rounded-[28px] p-8">
            <span className="text-base font-semibold text-[#6E6E73]">
              What your posts say today
            </span>
            {data.tiles.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {data.tiles.map((t) => {
                  const body = (
                    <>
                      {t.src && (
                        <>
                          <img
                            src={t.src}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) => (e.currentTarget.style.display = "none")}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                          <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                        </>
                      )}
                      <span className="relative text-[13px] font-semibold [text-shadow:0_1px_2px_rgba(0,0,0,0.25)]">
                        {t.label}
                      </span>
                      <span className="relative line-clamp-3 text-[11px] leading-tight opacity-90">
                        {t.text}
                      </span>
                    </>
                  );
                  const cls =
                    "relative flex aspect-square flex-col justify-end gap-1 overflow-hidden rounded-2xl border border-white/70 bg-gradient-to-br from-[#C9CCD4] to-[#8D919C] p-3 text-white";
                  return t.url ? (
                    <a
                      key={t.label + t.text}
                      href={t.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cls}
                    >
                      {body}
                    </a>
                  ) : (
                    <div key={t.label + t.text} className={cls}>
                      {body}
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[17px] leading-relaxed text-[#3A3A3C]">{data.todayText}</p>
          </div>
          <div className="glass flex flex-col gap-[18px] rounded-[28px] p-8">
            <span className="text-base font-semibold">What you told Charvi</span>
            <p className="serif text-4xl leading-[1.15]">&ldquo;{data.wantQuote}&rdquo;</p>
            <div className="mt-auto flex items-center gap-2.5 text-sm text-[#6E6E73]">
              <img src={CHARVI} alt="" className="h-6 w-6 rounded-full object-cover" />
              In your own words, from your call
            </div>
          </div>
        </div>
        {data.audit && (
          <div className="glass flex flex-col gap-5 rounded-[28px] p-8">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-base font-semibold">Your brand score</span>
              <span className="serif text-[44px] leading-none">
                {data.audit.total}
                <span className="text-[22px] text-[#6E6E73]">/30</span>
              </span>
            </div>
            <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
              {data.audit.lenses.map((l) => (
                <div key={l.key} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[15px] font-medium">{l.label}</span>
                    <span className="text-[14px] text-[#6E6E73]">{l.score}/5</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-black/[0.08]">
                    <div
                      className="h-full rounded-full bg-[#48484A]"
                      style={{ width: `${(l.score / 5) * 100}%` }}
                    />
                  </div>
                  <p className="text-[14px] leading-snug text-[#6E6E73]">{l.evidence}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* People in your lane */}
      <section className="mt-16 flex flex-col gap-[18px]">
        <span className="label-caps ml-2 !text-[13px] !text-[#6E6E73]">
          People in your lane, doing it well
        </span>
        {data.peers.length === 0 ? (
          <div className="glass rounded-[28px] p-7 text-[16px] text-[#3A3A3C]">
            I couldn&apos;t find people posting in your space well enough to show you yet. Add
            someone you look up to from your account page and I&apos;ll learn from them.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {data.peers.map((p) => (
              <div key={p.handle} className="glass flex flex-col gap-4 rounded-[28px] p-[26px]">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-gradient-to-br from-[#D9DBE1] to-[#8D919C] font-semibold text-white">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-[17px] font-semibold tracking-[-0.01em]">{p.name}</span>
                    <span className="text-[13px] text-[#6E6E73]">{p.size}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="label-caps">What they do</span>
                  <span className="text-[15px] leading-snug">{p.does}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="label-caps">How you&apos;re different</span>
                  <span className="text-[15px] leading-snug text-[#3A3A3C]">{p.diff}</span>
                </div>
                <div className="mt-auto flex flex-wrap gap-2 pt-1.5">
                  {p.links.map((l) => (
                    <a
                      key={l.url}
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-white/90 bg-white/70 px-3.5 py-[7px] text-[13px] font-medium"
                    >
                      {l.label} ↗
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {data.roleModels && data.roleModels.length > 0 && (
        <section className="mt-12 flex flex-col gap-[18px]">
          <span className="label-caps ml-2 !text-[13px] !text-[#6E6E73]">
            Who you look up to, and what to borrow
          </span>
          <div className="grid gap-4 md:grid-cols-2">
            {data.roleModels.map((r) => (
              <div key={r.handle} className="glass flex flex-col gap-4 rounded-[28px] p-[26px]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-[17px] font-semibold tracking-[-0.01em]">{r.name}</span>
                    <span className="text-[13px] text-[#6E6E73]">{r.size}</span>
                  </div>
                  <a
                    href={r.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-white/90 bg-white/70 px-3.5 py-[7px] text-[13px] font-medium"
                  >
                    {r.platform === "linkedin" ? "LinkedIn" : "Instagram"} ↗
                  </a>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="label-caps">What works for them</span>
                  <span className="text-[15px] leading-snug">{r.does}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="label-caps">What you can borrow</span>
                  <span className="text-[15px] leading-snug text-[#3A3A3C]">{r.borrow}</span>
                </div>
                {r.takes && r.takes.length > 0 && (
                  <div className="flex flex-col gap-3 border-t border-black/[0.07] pt-4">
                    <span className="label-caps">Your take on their posts</span>
                    {r.takes.map((t, i) => (
                      <div key={i} className="flex flex-col gap-1">
                        <span className="text-[14px] text-[#6E6E73]">
                          They said: {t.their_post}
                        </span>
                        <span className="text-[15px] leading-snug">You say: {t.your_take}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {data.roleModelsMissing && data.roleModelsMissing.length > 0 && (
        <p className="glass mt-6 rounded-[20px] px-6 py-4 text-[15px] text-[#3A3A3C]">
          I couldn&apos;t read {data.roleModelsMissing.join(", ")}. The account may be private or
          the handle may be off. You can change it from{" "}
          <Link to="/profiles" search={{ edit: true }} className="font-medium underline">
            your profiles
          </Link>
          .
        </p>
      )}

      {/* How to close it */}
      <section className="mt-[72px] flex flex-col gap-[18px]">
        <span className="label-caps ml-2 !text-[13px] !text-[#6E6E73]">{data.movesTitle}</span>
        {data.moves.map((m, i) => (
          <div
            key={m.title}
            className="glass grid gap-7 rounded-[30px] p-8 md:grid-cols-[56px_1fr_1.1fr] md:px-10"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-white/80 text-[17px] font-semibold">
              {i + 1}
            </span>
            <div className="flex flex-col gap-3">
              <span className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">
                {m.title}
              </span>
              <span className="text-base leading-relaxed text-[#6E6E73]">
                <b className="font-semibold text-[#3A3A3C]">Why: </b>
                {m.why}
              </span>
              <span className="mt-1.5 self-start rounded-full border border-white/90 bg-white/70 px-3.5 py-[7px] text-[13px] font-semibold">
                In your week: {m.when}
              </span>
            </div>
            <div className="flex flex-col gap-3.5">
              <span className="text-base leading-relaxed text-[#3A3A3C]">
                <b className="font-semibold">How: </b>
                {m.how}
              </span>
              <div className="flex flex-col gap-1.5 rounded-[18px] border border-white/85 bg-white/55 px-[18px] py-4">
                <span className="label-caps">For example</span>
                <span className="serif text-[22px] leading-tight">&ldquo;{m.example}&rdquo;</span>
              </div>
            </div>
          </div>
        ))}
      </section>

      <section className="glass mt-10 flex flex-col items-start justify-between gap-6 rounded-[36px] p-10 sm:flex-row sm:items-center sm:px-[52px]">
        <div className="flex flex-col gap-2">
          <span className="serif text-[46px] leading-none">
            {isNew ? "Next: your first week." : "Next: your week."}
          </span>
          <span className="text-[17px] text-[#6E6E73]">
            Posts built on these 3 moves, ready to copy and post. Charvi writes them next.
          </span>
        </div>
        <Link
          to="/week"
          className="btn-dark inline-flex h-14 flex-none items-center rounded-full px-9 text-[17px] font-semibold"
        >
          {isNew ? "Show my first week →" : "Show my week →"}
        </Link>
      </section>
    </main>
  );
}
