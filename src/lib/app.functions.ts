/* eslint-disable @typescript-eslint/no-explicit-any -- scraped and model JSON is untyped */
// Server functions for Brand Mirror. Server-only modules are imported inside handlers,
// because this file also ships to the browser bundle.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { GapData, BrandLines, WeekPost, Story } from "@/lib/types";
import type { Database } from "@/integrations/supabase/types";

/** Turns known errors into a clean message for the screen. */
async function safe<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Error && e.name === "UserFacingError") throw new Error(e.message);
    console.error(e);
    throw new Error("Something went wrong on our side. Please try again.");
  }
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

/* ---------------- State ---------------- */

export const getAppState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [profile, accounts, brand, scrapes, gap, week, memory, stories] = await Promise.all([
      supabase.from("profiles").select("email").eq("id", userId).maybeSingle(),
      supabase.from("social_accounts").select("*").order("created_at"),
      supabase.from("brand").select("*").maybeSingle(),
      supabase
        .from("scrapes")
        .select("id, platform, status, summary, error, created_at, updated_at")
        .order("created_at", { ascending: false })
        .limit(12),
      supabase
        .from("gap_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.from("weeks").select("*").order("created_at", { ascending: false }).limit(4),
      supabase
        .from("memory_events")
        .select("*")
        .neq("kind", "conversations")
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("story_bank")
        .select("id, kind, text, source, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    // The current week plus up to 3 earlier ones, so older posts can still be opened.
    const weeks = week.data ?? [];
    const currentWeek = weeks[0] ?? null;
    let allPosts: Database["public"]["Tables"]["posts"]["Row"][] = [];
    if (weeks.length) {
      const { data } = await supabase
        .from("posts")
        .select("*")
        .in(
          "week_id",
          weeks.map((w) => w.id),
        )
        .order("position");
      allPosts = data ?? [];
    }
    const posts = currentWeek ? allPosts.filter((p) => p.week_id === currentWeek.id) : [];
    const pastWeeks = weeks.slice(1).map((w) => ({
      id: w.id,
      week_start: w.week_start,
      created_at: w.created_at,
      posts: allPosts.filter((p) => p.week_id === w.id),
    }));

    // What each read actually found, so the founder can see it is really them.
    const { data: ownReads } = await supabase
      .from("scrapes")
      .select("platform, status, raw, created_at")
      .in("platform", ["instagram", "linkedin", "youtube"])
      .order("created_at", { ascending: false })
      .limit(6);
    const reads: Array<{ platform: string; status: string; name: string; posts: number }> = [];
    for (const r of ownReads ?? []) {
      if (reads.some((x) => x.platform === r.platform)) continue;
      const raw = (Array.isArray(r.raw) ? r.raw : []) as any[];
      const posts = r.platform === "instagram" ? (raw[0]?.posts?.length ?? 0) : raw.length;
      const name =
        r.platform === "instagram"
          ? String(raw[0]?.fullName || raw[0]?.username || "")
          : r.platform === "linkedin"
            ? String(raw[0]?.author || "")
            : String(raw[0]?.channel || "");
      reads.push({ platform: r.platform, status: r.status, name: name.slice(0, 80), posts });
    }
    const { callTriesLeft } = await import("@/lib/backend/limits.server");
    const triesLeft = await callTriesLeft(userId);

    // Latest scrape per platform.
    const latest: Record<string, any> = {};
    for (const s of scrapes.data ?? []) if (!latest[s.platform]) latest[s.platform] = s;

    // Short-lived signed links for the user's own post thumbnails (private bucket).
    const gapData = gap.data ? (gap.data.data as unknown as GapData) : null;
    const thumbPaths = (gapData?.tiles ?? [])
      .map((t) => t.thumb)
      .filter((x): x is string => typeof x === "string" && x.startsWith(`${userId}/`));
    if (gapData && thumbPaths.length) {
      const { data: signed } = await supabase.storage
        .from("thumbnails")
        .createSignedUrls(thumbPaths, 3600);
      const byPath = new Map((signed ?? []).map((x) => [x.path, x.signedUrl]));
      gapData.tiles = gapData.tiles.map((t) =>
        t.thumb && byPath.get(t.thumb) ? { ...t, src: byPath.get(t.thumb)! } : t,
      );
    }

    const own = (accounts.data ?? []).filter((a) => !a.is_role_model);
    const fields = (brand.data?.fields ?? {}) as { lines?: BrandLines; name?: string };

    let nextStep: "profiles" | "call" | "gap" = "gap";
    if (own.length === 0) nextStep = "profiles";
    else if (!brand.data?.call_completed_at) nextStep = "call";

    return {
      email: profile.data?.email ?? "",
      name: fields.name ?? "",
      accounts: accounts.data ?? [],
      brand: brand.data,
      lines: fields.lines ?? null,
      scrapes: latest,
      gap: gap.data
        ? {
            id: gap.data.id,
            verdict: gap.data.verdict,
            data: gapData!,
            created_at: gap.data.created_at,
            // A profile read that finished, or is still open, after the gap was written.
            // They talked to Charvi again after this gap was written.
            callNewer: Boolean(
              brand.data?.call_completed_at &&
              Date.parse(brand.data.call_completed_at) > Date.parse(gap.data.created_at as string),
            ),
            stale: Object.values(latest).some(
              (x: any) =>
                x.platform !== "instagram_peers" &&
                (x.status === "running" ||
                  (x.status === "done" &&
                    Date.parse(x.updated_at ?? x.created_at) >
                      Date.parse(gap.data!.created_at as string))),
            ),
          }
        : null,
      week: currentWeek,
      posts,
      pastWeeks,
      reads,
      triesLeft,
      memory: memory.data ?? [],
      stories: (stories.data ?? []) as Story[],
      nextStep,
    };
  });

/* ---------------- Where you post ---------------- */

export const saveAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      instagram: z.string().max(200).default(""),
      linkedin: z.string().max(300).default(""),
      youtube: z.string().max(300).default(""),
      roleModel: z.string().max(200).default(""),
    }),
  )
  .handler(({ data, context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { cleanInstagram, cleanUrl, startRun } = await import("@/lib/backend/apify.server");
      const { spendAllowance } = await import("@/lib/backend/limits.server");
      const { UserFacingError } = await import("@/lib/backend/ai.server");

      const rows: Array<{
        platform: "instagram" | "linkedin" | "youtube";
        handle: string;
        is_role_model: boolean;
      }> = [];
      if (data.instagram.trim())
        rows.push({
          platform: "instagram",
          handle: cleanInstagram(data.instagram),
          is_role_model: false,
        });
      if (data.linkedin.trim())
        rows.push({
          platform: "linkedin",
          handle: cleanUrl(data.linkedin, "linkedin"),
          is_role_model: false,
        });
      if (data.youtube.trim())
        rows.push({
          platform: "youtube",
          handle: cleanUrl(data.youtube, "youtube"),
          is_role_model: false,
        });
      if (rows.length === 0)
        throw new UserFacingError("Add at least one profile: Instagram, LinkedIn or YouTube.");
      if (data.roleModel.trim()) {
        const isLinkedIn = /linkedin\.com/i.test(data.roleModel);
        rows.push({
          platform: isLinkedIn ? "linkedin" : "instagram",
          handle: isLinkedIn
            ? cleanUrl(data.roleModel, "linkedin")
            : cleanInstagram(data.roleModel),
          is_role_model: true,
        });
      }
      for (const r of rows)
        if (!r.handle || (r.platform === "linkedin" && !/linkedin\.com\/in\/[^/]+/i.test(r.handle)))
          throw new UserFacingError(
            r.platform === "linkedin"
              ? "That LinkedIn link doesn't look like a personal profile. It should look like linkedin.com/in/your-name."
              : "One of those handles looks empty. Please check it.",
          );

      // New people can't start once the beta is full; people mid-flow can still refresh.
      const { betaIsFull, BETA_FULL_MESSAGE } = await import("@/lib/backend/limits.server");
      const { data: started } = await supabase
        .from("brand")
        .select("call_conversation_id")
        .maybeSingle();
      if (!started?.call_conversation_id && (await betaIsFull(userId)))
        throw new UserFacingError(BETA_FULL_MESSAGE);

      await spendAllowance(userId, "scrape");

      // New profiles mean fresh reads: old reads (and old role model reads) no longer apply.
      await supabase.from("scrapes").delete().eq("user_id", userId);
      await supabase.from("social_accounts").delete().eq("user_id", userId);
      const { error } = await supabase
        .from("social_accounts")
        .insert(rows.map((r) => ({ ...r, user_id: userId })));
      if (error) throw error;

      // Start reading every profile in the background, and the person they look up to.
      const reads: Array<{ platform: any; targets: string[] }> = rows
        .filter((x) => !x.is_role_model)
        .map((r) => ({ platform: r.platform, targets: [r.handle] }));
      const rm = rows.find((x) => x.is_role_model);
      if (rm)
        reads.push({
          platform: rm.platform === "linkedin" ? "linkedin_lane" : "instagram_peers",
          targets: [rm.handle],
        });
      for (const r of reads) {
        try {
          const runId = await startRun(r.platform, r.targets);
          await supabase.from("scrapes").insert({
            id: crypto.randomUUID(),
            user_id: userId,
            platform: r.platform,
            status: "running",
            apify_run_id: runId,
          });
        } catch (e) {
          await supabase.from("scrapes").insert({
            id: crypto.randomUUID(),
            user_id: userId,
            platform: r.platform,
            status: "failed",
            error: e instanceof Error ? e.message : "Could not start",
          });
        }
      }
      return { ok: true };
    }),
  );

/** Checks running profile reads, stores finished ones with a short summary. */
/** After the call, find people in the same branding space (topic and audience, not size) and
 * read their real profiles. Only accounts that actually exist and post make it to the gap. */
async function startLaneSearch(supabase: any, userId: string, lines: any) {
  const { askClaudeJson, MODEL_SMART } = await import("@/lib/backend/ai.server");
  const { startRun, cleanInstagram, cleanUrl } = await import("@/lib/backend/apify.server");
  const { data: accounts } = await supabase
    .from("social_accounts")
    .select("platform, handle, is_role_model");
  const own = new Set(
    (accounts ?? []).filter((a: any) => !a.is_role_model).map((a: any) => a.platform),
  );
  const roleModels = (accounts ?? []).filter((a: any) => a.is_role_model).map((a: any) => a.handle);
  const out = await askClaudeJson<{ instagram?: string[]; linkedin?: string[] }>({
    model: MODEL_SMART,
    maxTokens: 1500,
    system: "You know who the active content creators are in every professional niche.",
    prompt: `A founder's brand, from their call: ${JSON.stringify(lines).slice(0, 3000)}
They look up to: ${JSON.stringify(roleModels)}

List real, currently active creators who post in the SAME branding space: the same topics and the same audience, at any size (from a few thousand followers to well known). Prefer people who post often and well. Do not list the people they look up to. Only list accounts you are confident exist.
Reply with JSON only: {"instagram": ["username", ...up to 8], "linkedin": ["https://www.linkedin.com/in/slug", ...up to 8]}`,
  });
  const runs: Array<[import("@/lib/backend/apify.server").ScrapePlatform, string[]]> = [];
  if (own.has("instagram") && Array.isArray(out.instagram))
    runs.push([
      "instagram_lane",
      [...new Set(out.instagram.map(cleanInstagram).filter(Boolean))].slice(0, 8),
    ]);
  if (own.has("linkedin") && Array.isArray(out.linkedin))
    runs.push([
      "linkedin_lane",
      [
        ...new Set(
          out.linkedin
            .map((u) => cleanUrl(String(u), "linkedin"))
            .filter((u) => /linkedin\.com\/in\//.test(u)),
        ),
      ].slice(0, 8),
    ]);
  for (const [platform, targets] of runs) {
    if (!targets.length) continue;
    try {
      const runId = await startRun(platform, targets);
      await supabase.from("scrapes").insert({
        id: crypto.randomUUID(),
        user_id: userId,
        platform,
        status: "running",
        apify_run_id: runId,
      });
    } catch {
      /* lane search is optional */
    }
  }
}

/** Collects finished profile reads. Used while the founder waits and again right before the gap,
 * so a slow or missed poll can never leave a platform out of the analysis. */
async function processScrapes(supabase: any, userId: string) {
  const { checkRun, trimItems, startRun, saveThumbnails, cleanForDb } =
    await import("@/lib/backend/apify.server");
  const { askClaudeJson, MODEL_FAST, HOUSE_STYLE } = await import("@/lib/backend/ai.server");

  const { data: running } = await supabase.from("scrapes").select("*").eq("status", "running");
  const insights: string[] = [];

  for (const s of running ?? []) {
    // A read that never finishes must not hold everything up.
    if (!s.apify_run_id || Date.now() - Date.parse(s.created_at) > 15 * 60 * 1000) {
      await supabase
        .from("scrapes")
        .update({ status: "failed", error: "The profile took too long to read" })
        .eq("id", s.id);
      continue;
    }
    try {
      const result = await checkRun(s.apify_run_id);
      if (result.status === "running") continue;
      if (result.status === "failed") {
        await supabase
          .from("scrapes")
          .update({ status: "failed", error: "The profile could not be read" })
          .eq("id", s.id);
        continue;
      }
      const platform = s.platform as import("@/lib/backend/apify.server").ScrapePlatform;
      const isOwn = platform === "instagram" || platform === "linkedin" || platform === "youtube";
      let raw = cleanForDb(trimItems(platform, result.items ?? []));
      if (platform === "instagram") raw = await saveThumbnails(supabase, userId, s.id, raw);

      let summary: any = {};
      if (isOwn && raw.length > 0) {
        try {
          const parsed = await askClaudeJson<any>({
            model: MODEL_FAST,
            maxTokens: 900,
            system: `You read a founder's public ${platform} content and describe how it comes across. ${HOUSE_STYLE}`,
            prompt: `Here is their recent ${platform} data as JSON:\n${JSON.stringify(raw).slice(0, 14000)}\n\nReply with JSON only:\n{"seen_as": "2 to 4 words, how a stranger would label them from these posts", "headline": "one sentence on what their posts mostly are", "themes": ["up to 4 topics"], "formats": ["formats they use"], "what_works": "one sentence on which posts get the most response, with numbers if present", "insight": "one short, specific thing Charvi could mention on a call, under 25 words"}`,
          });
          summary = cleanForDb(parsed);
          if (typeof summary.insight === "string") insights.push(summary.insight);
        } catch {
          summary = {};
        }
      }
      const { error } = await supabase
        .from("scrapes")
        .update({ status: "done", raw: raw as any, summary: summary as any })
        .eq("id", s.id);
      if (error) {
        // Never leave a read hanging: mark it so the gap can say so instead of silently skipping it.
        await supabase
          .from("scrapes")
          .update({ status: "failed", error: "The profile was read but could not be saved" })
          .eq("id", s.id);
        continue;
      }

      // Once Instagram is read, read the related accounts to find people in the founder's lane.
      if (platform === "instagram") {
        // The role model is read on its own when profiles are saved; here, accounts Instagram
        // shows as related to theirs.
        const candidates = [
          ...new Set((raw[0] as { related?: string[] } | undefined)?.related ?? []),
        ].slice(0, 8);
        if (candidates.length) {
          try {
            const runId = await startRun("instagram_peers", candidates);
            await supabase.from("scrapes").insert({
              id: crypto.randomUUID(),
              user_id: userId,
              platform: "instagram_peers",
              status: "running",
              apify_run_id: runId,
            });
          } catch {
            /* peers are optional */
          }
        }
      }
    } catch {
      // One platform failing must not block the others; it is retried on the next poll.
    }
  }

  const { data: all } = await supabase.from("scrapes").select("platform, status");
  const pending = (all ?? []).some((x: any) => x.status === "running" || x.status === "pending");
  return { pending, insights };
}

export const pollScrapes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) => safe(() => processScrapes(context.supabase, context.userId)));

/* ---------------- The call ---------------- */

export const startCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { UserFacingError } = await import("@/lib/backend/ai.server");
      const { spendAllowance, checkCallCapacity } = await import("@/lib/backend/limits.server");
      const { getSignedUrl } = await import("@/lib/backend/elevenlabs.server");

      const { data: brand } = await supabase.from("brand").select("*").maybeSingle();
      if (brand?.call_completed_at)
        throw new UserFacingError("You've already talked to Charvi. Your brand gap is ready.");

      await checkCallCapacity(userId);
      await spendAllowance(userId, "call_attempt");
      const signedUrl = await getSignedUrl();

      const { data: accounts } = await supabase.from("social_accounts").select("*");
      const { data: scrapes } = await supabase
        .from("scrapes")
        .select("platform, summary, status")
        .eq("status", "done");
      const find = (p: string, rm = false) =>
        (accounts ?? [])
          .filter((a) => a.platform === p && a.is_role_model === rm)
          .map((a) => a.handle);
      const snapshot = (scrapes ?? [])
        .filter((s) => s.platform !== "instagram_peers" && s.summary)
        .map(
          (s) =>
            `${s.platform}: ${(s.summary as any)?.headline ?? ""} ${(s.summary as any)?.what_works ?? ""}`,
        )
        .join(" | ");

      await supabase
        .from("brand")
        .upsert(
          { user_id: userId, call_started_at: new Date().toISOString() },
          { onConflict: "user_id" },
        );

      return {
        signedUrl,
        callUserId: userId,
        dynamicVariables: {
          founder_name: "none",
          instagram_handle: find("instagram")[0] ?? "none",
          linkedin_url: find("linkedin")[0] ?? "none",
          youtube_url: find("youtube")[0] ?? "none",
          role_models: find("instagram", true).join(", ") || "none",
          profile_snapshot: snapshot || "none",
        },
      };
    }),
  );

export const markCallConnected = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ conversationId: z.string().min(4).max(120) }))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: brand } = await supabase
      .from("brand")
      .select("call_conversation_id, call_completed_at")
      .maybeSingle();
    if (brand?.call_completed_at) return { ok: true };
    // Tries are counted when a real call (45 seconds or more) is written up, in finishCall.
    await supabase
      .from("brand")
      .upsert(
        { user_id: userId, call_conversation_id: data.conversationId },
        { onConflict: "user_id" },
      );
    return { ok: true };
  });

/** After the call: waits for ElevenLabs analysis, stores what Charvi learned.
 * Safe to call again later (for example after the founder closed the tab while it was writing up). */
export const finishCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) =>
    safe(async (): Promise<{ ready: boolean; short?: boolean; none?: boolean }> => {
      const { supabase, userId } = context;
      const { getConversation } = await import("@/lib/backend/elevenlabs.server");
      const { askClaudeJson, MODEL_FAST, HOUSE_STYLE } = await import("@/lib/backend/ai.server");
      const { recordUsage } = await import("@/lib/backend/limits.server");

      const { data: brand } = await supabase.from("brand").select("*").maybeSingle();
      if (brand?.call_completed_at) return { ready: true };
      if (!brand?.call_conversation_id) return { ready: false, none: true };

      const result = await getConversation(brand.call_conversation_id, userId);
      if (!result.ready) {
        if (result.short) {
          // Too short to build on. Forget it so the next call starts clean; it does not use a try.
          await supabase.from("brand").update({ call_conversation_id: null }).eq("user_id", userId);
          return { ready: false, short: true };
        }
        return { ready: false };
      }

      const lines = await askClaudeJson<
        BrandLines & { name?: string; stories?: Array<{ kind: string; text: string }> }
      >({
        model: MODEL_FAST,
        maxTokens: 2200,
        system: `You turn notes from a brand discovery call into short profile lines and a bank of the founder's own stories and opinions. ${HOUSE_STYLE}`,
        prompt: `Data Charvi collected:\n${JSON.stringify(result.fields)}\n\nCall summary:\n${result.summary}\n\nTranscript:\n${String(result.transcript ?? "").slice(0, 12000)}\n\nReply with JSON only. Each line value is a short phrase under 12 words, in the founder's own spirit. Use "Not discussed" if unknown.
{"name": "first name", "goal": "", "sells": "", "audience": "", "sound": "", "topics": "", "never": "", "capacity": "", "lane": "who they are among founders, e.g. early-stage B2B SaaS founders in India", "stance": "the one belief they keep coming back to, in one sentence, first person", "pillars": "3 content pillars with a percentage each, e.g. Building in public 40%, Hiring opinions 30%, Client wins 30%", "stories": [{"kind": "story | opinion | win | lesson | fact", "text": "one specific thing they actually said, under 35 words, first person"}]}
Stories: only things the founder really said on the call: real moments, opinions they hold, wins with numbers, lessons, facts about their business. Up to 12. Never invent. Empty list if none.`,
      });

      // Two tabs can finish the same call at once. Only the one that marks it complete writes.
      const { data: claimed } = await supabase
        .from("brand")
        .update({
          fields: {
            call: result.fields,
            summary: result.summary,
            transcript: result.transcript,
            lines: (({ name: _n, stories: _s, ...rest }) => rest)(lines),
            name: lines.name ?? "",
          } as any,
          call_completed_at: new Date().toISOString(),
        })
        .eq("user_id", userId)
        .is("call_completed_at", null)
        .select("user_id");
      if (!claimed?.length) return { ready: true };

      await recordUsage(userId, "call_start");
      const KINDS = ["story", "opinion", "win", "lesson", "fact"];
      const bank = (Array.isArray(lines.stories) ? lines.stories : [])
        .filter((x) => x && typeof x.text === "string" && x.text.trim().length > 3)
        .slice(0, 12)
        .map((x) => ({
          user_id: userId,
          kind: (KINDS.includes(x.kind) ? x.kind : "story") as Story["kind"],
          text: x.text.trim().slice(0, 400),
          source: "call" as const,
        }));
      if (bank.length) await supabase.from("story_bank").insert(bank);
      await supabase.from("memory_events").insert({
        id: crypto.randomUUID(),
        user_id: userId,
        kind: "call",
        text: "You talked to Charvi. Everything you said is now the base of your plan.",
      });
      return { ready: true };
    }),
  );

/** Lets a founder talk to Charvi again (for example the first call was cut short), if they have
 * calls left. Their current gap and posts stay until the new call is written up. */
export const talkAgain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { callTriesLeft, LIMIT_MESSAGES } = await import("@/lib/backend/limits.server");
      const { UserFacingError } = await import("@/lib/backend/ai.server");
      if ((await callTriesLeft(userId)) <= 0) throw new UserFacingError(LIMIT_MESSAGES.call_start);
      await supabase
        .from("brand")
        .update({ call_completed_at: null, call_conversation_id: null })
        .eq("user_id", userId);
      return { ok: true };
    }),
  );

/** Step after the call, run from the gap page: find people in the same branding space.
 * Its own request so the call write-up stays quick. Runs once per call. */
export const findLane = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { data: brand } = await supabase
        .from("brand")
        .select("fields, call_completed_at")
        .maybeSingle();
      if (!brand?.call_completed_at) return { started: false };
      const { data: existing } = await supabase
        .from("scrapes")
        .select("id")
        .in("platform", ["instagram_lane", "linkedin_lane"])
        .gte("created_at", brand.call_completed_at)
        .limit(1);
      if (existing?.length) return { started: false };
      await startLaneSearch(supabase, userId, (brand.fields as any)?.lines ?? {});
      return { started: true };
    }),
  );

/* ---------------- Brand gap ---------------- */

const POSITIONS: Record<string, [number, number]> = {
  wide: [10, 90],
  some: [32, 82],
  none: [47, 53],
  new: [6, 90],
};

const SAFE_POST_URL = /^https:\/\/(www\.)?(instagram\.com|youtube\.com|youtu\.be|linkedin\.com)\//;

/** LinkedIn lane posts, grouped per person, with a stable key to point at. */
function groupLinkedIn(items: any[]) {
  const by = new Map<string, any>();
  for (const it of items) {
    const url = String(it.authorUrl ?? "");
    if (!/^https:\/\/(www\.)?linkedin\.com\//.test(url)) continue;
    const key = url.replace(/\/$/, "").split("/").pop() ?? url;
    const p = by.get(key) ?? {
      key,
      url,
      name: it.author ?? key,
      headline: it.headline ?? "",
      posts: [],
    };
    p.posts.push({ text: it.text, likes: it.likes, comments: it.comments });
    by.set(key, p);
  }
  return [...by.values()].filter((p) => p.posts.length > 0);
}

/** Gives each post a short id like ig3 or yt1 so the model can point at a real post. */
function withRefs(platform: string, raw: any): any[] {
  const list = Array.isArray(raw) ? raw : [];
  const prefix = platform === "instagram" ? "ig" : platform === "linkedin" ? "li" : "yt";
  const posts = platform === "instagram" ? (list[0]?.posts ?? []) : list;
  return posts.map((p: any, i: number) => {
    const { image, ...rest } = p ?? {};
    return { ref: `${prefix}${i + 1}`, ...rest, ...(platform === "youtube" ? { image } : {}) };
  });
}

const LENS_LABELS: Record<string, string> = {
  positioning: "Positioning",
  messaging: "Message consistency",
  voice: "Voice",
  audience: "Audience fit",
  differentiation: "Stands apart",
  format: "Format and pace",
};

function buildAudit(raw: unknown): GapData["audit"] {
  if (!Array.isArray(raw)) return undefined;
  const lenses = Object.keys(LENS_LABELS).map((key) => {
    const found = raw.find((x: any) => x?.key === key) as any;
    const score = Math.min(5, Math.max(1, Math.round(Number(found?.score) || 1)));
    return {
      key,
      label: LENS_LABELS[key]!,
      score,
      evidence: String(found?.evidence ?? "Not enough to judge yet.").slice(0, 300),
    };
  });
  return { total: lenses.reduce((a, l) => a + l.score, 0), lenses };
}

export const generateGap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { askClaudeJson, MODEL_SMART, HOUSE_STYLE, UserFacingError } =
        await import("@/lib/backend/ai.server");
      const { spendAllowance } = await import("@/lib/backend/limits.server");

      const { data: brand } = await supabase.from("brand").select("*").maybeSingle();
      if (!brand?.call_completed_at)
        throw new UserFacingError("Talk to Charvi first. Your gap comes from that conversation.");

      // Two tabs or a remount can ask twice. One gap per two minutes.
      const { data: recentGap } = await supabase
        .from("gap_reports")
        .select("id, created_at")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { data: doneReads } = await supabase
        .from("scrapes")
        .select("updated_at")
        .eq("status", "done")
        .neq("platform", "instagram_peers")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (
        recentGap &&
        Date.now() - Date.parse(recentGap.created_at as string) < 120000 &&
        !(
          doneReads &&
          Date.parse(doneReads.updated_at as string) > Date.parse(recentGap.created_at as string)
        )
      )
        return { ok: true, busy: false };

      // A refresh or a second tab while the gap is being written: don't start it twice.
      const { startedRecently, releaseUsage } = await import("@/lib/backend/limits.server");
      if (await startedRecently(userId, "gap", (recentGap?.created_at as string) ?? null))
        return { ok: true, busy: true };

      // Pick up any profile read that finished while nobody was polling.
      await processScrapes(supabase, userId);

      const usageId = await spendAllowance(userId, "gap");
      try {
        const { data: scrapes } = await supabase
          .from("scrapes")
          .select("platform, raw, summary, status")
          .eq("status", "done");
        const { data: unread } = await supabase
          .from("scrapes")
          .select("platform, status")
          .in("status", ["running", "pending", "failed"])
          .in("platform", ["instagram", "linkedin", "youtube"]);
        const OWN = ["instagram", "linkedin", "youtube"];
        const own = (scrapes ?? []).filter((s) => OWN.includes(s.platform));
        const peersRaw = (scrapes ?? [])
          .filter((s) => s.platform === "instagram_peers" || s.platform === "instagram_lane")
          .flatMap((s) => (s.raw as any[]) ?? []);
        const liLane = groupLinkedIn(
          (scrapes ?? [])
            .filter((s) => s.platform === "linkedin_lane")
            .flatMap((s) => (s.raw as any[]) ?? []),
        );
        const { data: accounts } = await supabase
          .from("social_accounts")
          .select("platform, handle, is_role_model");
        const fields = brand.fields as any;
        // People they look up to whose posts we could not read (private, wrong handle, or failed).
        const roleModelsMissing = (accounts ?? [])
          .filter((a) => a.is_role_model)
          .filter((a) => {
            if (a.platform === "linkedin") {
              const key = a.handle.replace(/\/$/, "").split("/").pop()?.toLowerCase() ?? "";
              return !liLane.some((x) => x.key.toLowerCase() === key);
            }
            return !peersRaw.some(
              (p: any) =>
                String(p.username).toLowerCase() === a.handle.toLowerCase() &&
                (p.posts ?? []).length > 0,
            );
          })
          .map((a) => a.handle);

        const postCount = own.reduce((n, s) => {
          const raw = (s.raw as any[]) ?? [];
          if (s.platform === "instagram") return n + (raw[0]?.posts?.length ?? 0);
          return n + raw.length;
        }, 0);

        const emptyOwn = own
          .filter((s) => {
            const raw = (s.raw as any[]) ?? [];
            return s.platform === "instagram" ? !(raw[0]?.posts?.length > 0) : raw.length === 0;
          })
          .map((s) => s.platform);
        const { postLog, AUDIT_LENSES, PLATFORM_RULES, STANCE_RULES } =
          await import("@/lib/backend/playbook.server");
        const log = postLog(own);
        const { data: stories } = await supabase.from("story_bank").select("kind, text").limit(30);
        const myFollowers = own.find((s) => s.platform === "instagram")?.raw as any[] | undefined;
        const followers = myFollowers?.[0]?.followers;

        const prompt = `FOUNDER, from their call with Charvi:
${JSON.stringify(fields.call ?? {}).slice(0, 6000)}
Call summary: ${fields.summary ?? ""}
Profile lines: ${JSON.stringify(fields.lines ?? {})}

THEIR PUBLIC CONTENT (${postCount} posts found${followers ? `, ${followers} Instagram followers` : ""}). Each post has a "ref" you can point to:
${JSON.stringify(own.map((s) => ({ platform: s.platform, summary: s.summary, posts: withRefs(s.platform, s.raw) }))).slice(0, 16000)}

CANDIDATE PEERS ON INSTAGRAM (real accounts we read; you may ONLY pick from these, never invent anyone):
${JSON.stringify(peersRaw.map((p) => ({ username: p.username, name: p.fullName, bio: p.bio, followers: p.followers, posts: (p.posts ?? []).slice(0, 4) }))).slice(0, 8000)}

CANDIDATE PEERS ON LINKEDIN (real people we read; pick only from these, use their "key" as the handle):
${JSON.stringify(liLane.map((p) => ({ key: p.key, name: p.name, headline: p.headline, posts: p.posts.slice(0, 3) }))).slice(0, 6000)}

Their own accounts: ${JSON.stringify(accounts ?? [])}
Platforms we could not read this time (say so plainly, never pretend they are empty): ${JSON.stringify((unread ?? []).map((u: any) => u.platform))}
Platforms where we found no posts at the handle they gave: ${JSON.stringify(emptyOwn)}. This can be a typo in the handle, a private account, or a truly empty profile. Do not call these platforms "new" on that alone: in "platforms" set state "not read" and say plainly that we found nothing at that handle and they should check it, unless the call makes clear they have not started there.

NUMBERS WE COMPUTED FROM THEIR POSTS (engagement rate is likes plus comments over followers; trust these, do not recompute):
${JSON.stringify(log)}

THEIR STORY BANK (things they said on the call):
${JSON.stringify(stories ?? [])}

${PLATFORM_RULES}

${STANCE_RULES}

${AUDIT_LENSES}

TASK. Compare how they want to be seen (from the call) with how their public posts make them look today. Be honest. Give the overall gap AND, in "platforms", one entry for every platform they gave, with the exact gap on that platform.
Look at EVERY platform they gave, not only one. Founders are often strong on one platform and new on another (for example an active LinkedIn and an empty Instagram). Then the gap is both: what the active platform says about them, and the platform where they are missing. Say which platform is established and which is new, and make the moves cover both: build on what works where they are strong, and start where they are absent, reusing their proven ideas there. Only use verdict "new" when they have under 3 posts across all platforms together. If there is no real gap, say so: verdict "none". If they have almost no posts (under 3), verdict "new". Otherwise "wide" or "some".

Pick up to 3 peers from the Instagram and LinkedIn candidates who are in the same BRANDING SPACE: same topics, same audience, a similar point of view or positioning. Size does not matter. Prefer people posting actively. Never pick the role models they named as peers. Say which platform each peer is on. If none fit, return an empty list.
Separately, for each role model they named (handles marked is_role_model in their accounts; on LinkedIn, match them to a LinkedIn candidate by the last part of their URL and use that "key" as the handle) that appears in the candidates, fill "roleModels": what that person does that works, and one specific thing this founder can borrow at their own size. Be honest about scale (copy the pattern, not the volume). Also give 2 "takes": one of their recent posts (from the candidates' posts) and the point of view this founder could post in response, in the founder's own stance. Responding to someone you admire, with credit, is a strong move.

Reply with JSON only, in this exact shape:
{
  "verdict": "wide | some | none | new",
  "verdictA": "first words of the headline, e.g. There's a ",
  "verdictEm": "one word in italics, e.g. wide",
  "verdictB": "rest, e.g.  gap.",
  "gapLabel": "2 or 3 words for the slider pill, e.g. Wide gap",
  "todayLabel": "2 to 4 words: how people see them today",
  "wantLabel": "2 to 4 words: how they want to be seen",
  "sentence": "Charvi's one or two sentence verdict, spoken to them as 'you', under 30 words",
  "todayText": "one sentence on what their posts say today",
  "wantQuote": "how they described what they want to be known for, close to their own words",
  "tiles": [{"ref": "the ref of a real post, e.g. ig3", "label": "post type, 2 or 3 words", "text": "short description of that post"}],
  "peers": [{"platform": "instagram | linkedin", "handle": "username, or the LinkedIn key", "name": "", "size": "e.g. Same audience, 12K followers", "does": "one sentence: what they post and what works for them", "diff": "one sentence: how this founder is different, so it reads as their own spot"}],
  "roleModels": [{"handle": "role model username from candidates", "name": "", "size": "e.g. 10M followers", "does": "one sentence: what they do that works", "borrow": "one sentence: the one thing to borrow at this founder's size", "takes": [{"their_post": "what their post said, one line", "your_take": "the founder's point of view in response, one or two lines"}]}],
  "platforms": [{"platform": "instagram | linkedin | youtube", "state": "established | new | not read", "today": "one sentence: how they come across on this platform today", "gap": "one sentence: exactly what is missing on this platform", "first_move": "one sentence: the first thing to do here"}],
  "movesTitle": "HOW TO CLOSE IT, or HOW TO STAY THERE when verdict is none, or YOUR FIRST 3 MOVES when verdict is new",
  "moves": [{"title": "the move, under 9 words", "why": "why, tied to their own data", "how": "the exact format and approach", "example": "a ready opening line for a post", "when": "Monday | Tuesday | Wednesday | Thursday | Friday"}],
  "audit": [{"key": "positioning | messaging | voice | audience | differentiation | format", "score": 1, "evidence": "one sentence citing a real post or number"}]
}
Exactly 3 moves, on different days. Up to 3 tiles. The audit has all 6 lenses in that order. If they have under 3 posts, score what you can from the call and say so in the evidence. Use the computed numbers in "why" where they help.`;

        const out = await askClaudeJson<GapData & { verdict: string }>({
          model: MODEL_SMART,
          maxTokens: 8000,
          system: `You are Charvi, a sharp and honest personal brand strategist for founders. Always answer with the JSON asked for, even when data is thin: say what is missing inside the JSON. ${HOUSE_STYLE}`,
          prompt,
        });
        const verdict = (
          ["wide", "some", "none", "new"].includes(out.verdict) ? out.verdict : "some"
        ) as "wide" | "some" | "none" | "new";
        const [todayPos, wantPos] = POSITIONS[verdict] ?? [32, 82];
        const refLookup = new Map<string, any>();
        for (const s of own)
          for (const p of withRefs(s.platform, s.raw)) {
            const ytImage =
              s.platform === "youtube" && /^https:\/\/i\.ytimg\.com\//.test(String(p.image ?? ""))
                ? p.image
                : undefined;
            refLookup.set(p.ref, { ...p, ytImage });
          }
        const peerLookup = new Map(peersRaw.map((p: any) => [String(p.username).toLowerCase(), p]));
        const data: GapData = {
          ...out,
          todayPos,
          wantPos,
          tiles: (out.tiles ?? []).slice(0, 3).map((t: any) => {
            const post = refLookup.get(String(t.ref ?? ""));
            return {
              label: String(t.label ?? ""),
              text: String(t.text ?? ""),
              ...(post?.thumb ? { thumb: String(post.thumb) } : {}),
              ...(post?.ytImage ? { src: String(post.ytImage) } : {}),
              ...(SAFE_POST_URL.test(String(post?.url ?? "")) ? { url: String(post.url) } : {}),
            };
          }),
          peers: (out.peers ?? [])
            .map((p: any) => {
              const handle = String(p.handle ?? "").replace(/^@/, "");
              const li = liLane.find((x) => x.key === handle);
              if (li)
                return {
                  ...p,
                  handle,
                  name: p.name || li.name,
                  links: [{ label: "LinkedIn", url: li.url }],
                };
              if (peerLookup.has(handle.toLowerCase()))
                return {
                  ...p,
                  handle,
                  name: p.name || peerLookup.get(handle.toLowerCase())?.fullName || handle,
                  links: [{ label: "Instagram", url: `https://www.instagram.com/${handle}/` }],
                };
              return null;
            })
            .filter(Boolean)
            .slice(0, 3) as any,
          platforms: (Array.isArray((out as any).platforms) ? (out as any).platforms : [])
            .filter((x: any) => ["instagram", "linkedin", "youtube"].includes(x?.platform))
            .map((x: any) => ({
              platform: String(x.platform),
              state: String(x.state ?? ""),
              today: String(x.today ?? ""),
              gap: String(x.gap ?? ""),
              first_move: String(x.first_move ?? ""),
            })),
          moves: (out.moves ?? []).slice(0, 3),
          audit: buildAudit((out as any).audit),
          roleModels: (Array.isArray((out as any).roleModels) ? (out as any).roleModels : [])
            .map((p: any) => {
              const raw = String(p.handle ?? "").replace(/^@/, "");
              const key = raw.replace(/\/$/, "").split("/").pop() ?? raw;
              const li = liLane.find((x) => x.key.toLowerCase() === key.toLowerCase());
              const ig = peerLookup.get(raw.toLowerCase());
              if (!li && !ig) return null;
              return {
                handle: li ? li.key : raw,
                name: String(p.name || (li ? li.name : ig?.fullName) || raw),
                size: String(p.size ?? ""),
                does: String(p.does ?? ""),
                borrow: String(p.borrow ?? ""),
                takes: (Array.isArray(p.takes) ? p.takes : []).slice(0, 2).map((t: any) => ({
                  their_post: String(t?.their_post ?? ""),
                  your_take: String(t?.your_take ?? ""),
                })),
                url: li ? li.url : `https://www.instagram.com/${raw}/`,
                platform: li ? "linkedin" : "instagram",
              };
            })
            .filter(Boolean)
            .slice(0, 2),
          roleModelsMissing: roleModelsMissing,
        };

        const { error } = await supabase
          .from("gap_reports")
          .insert({ id: crypto.randomUUID(), user_id: userId, verdict, data: data as any });
        if (error) throw error;
        await supabase.from("memory_events").insert({
          id: crypto.randomUUID(),
          user_id: userId,
          kind: "gap",
          text:
            verdict === "none"
              ? "Charvi found no gap. Your plan keeps you on track."
              : `Charvi found a ${verdict === "new" ? "blank page" : `${verdict} gap`}: ${data.todayLabel} today, ${data.wantLabel} next.`,
        });
        return { ok: true, busy: false };
      } catch (e) {
        await releaseUsage(usageId);
        throw e;
      }
    }),
  );

/* ---------------- The week ---------------- */

const postShape = `{"day": "Mon", "pillar": "which of their pillars", "play": "agree_extend | disagree | reframe | so_what | proof | steelman | zoom | translate | stance", "why": "one line to the founder on why this post, this week, tied to their gap, data or a peer post", "story_question": "if the post would be much stronger with a real story or number they have not given, one short question Charvi asks them, else empty string", "platform": "instagram | linkedin | youtube", "format": "exactly one of the allowed format names for that platform", "title": "the hook, under 14 words", "topic": "what it is about, one line", "point_of_view": "their stance, one or two sentences, in first person", "caption": "the full ready-to-post caption, with line breaks as \\n", "image_prompt": "for image or carousel posts: a detailed prompt to paste into ChatGPT or Gemini, with aspect ratio; empty string otherwise", "reel_script": "for reels, shorts or videos: a short script in plain text with speaker labels; empty string otherwise", "details": {"idea": "", "adapted_from": "", "source": {"label": "", "url": ""}, "slides": [{"title": "", "body": ""}], "shots": [""], "on_screen_text": [""], "cover": "", "photo_idea": ""}}
In "details", fill only the keys that format needs and leave the rest out.`;

/** Keeps only the format details we show, trimmed to sane sizes. */
function cleanDetails(raw: any) {
  if (!raw || typeof raw !== "object") return null;
  const str = (v: any, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const list = (v: any, max: number, n: number) =>
    Array.isArray(v)
      ? v
          .map((x) => str(x, n))
          .filter(Boolean)
          .slice(0, max)
      : [];
  const slides = Array.isArray(raw.slides)
    ? raw.slides
        .map((x: any) => ({ title: str(x?.title, 120), body: str(x?.body, 400) }))
        .filter((x: any) => x.title || x.body)
        .slice(0, 12)
    : [];
  const out: any = {};
  if (slides.length) out.slides = slides;
  const shots = list(raw.shots, 10, 200);
  if (shots.length) out.shots = shots;
  const onScreen = list(raw.on_screen_text, 12, 160);
  if (onScreen.length) out.on_screen_text = onScreen;
  if (str(raw.cover, 200)) out.cover = str(raw.cover, 200);
  if (str(raw.photo_idea, 300)) out.photo_idea = str(raw.photo_idea, 300);
  if (str(raw.idea, 60)) out.idea = str(raw.idea, 60);
  if (raw.source && /^https:\/\//.test(str(raw.source.url, 500)))
    out.source = { label: str(raw.source.label, 80) || "Source", url: str(raw.source.url, 500) };
  if (/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/.test(str(raw.adapted_from, 3)))
    out.adapted_from = str(raw.adapted_from, 3);
  return Object.keys(out).length ? out : null;
}

/** Is this founder happy to be on camera? Unknown counts as no, so they get faceless video. */
function isOnCamera(fields: any): boolean {
  const said = [
    fields?.call?.camera_comfort,
    fields?.lines?.capacity,
    fields?.call?.alter_ego_preference,
  ]
    .filter((x) => typeof x === "string")
    .join(" ")
    .toLowerCase();
  if (!said.trim()) return false;
  if (
    /\b(not|no|never|uncomfortable|avoid|shy|nervous|hate|prefer not|rather not|faceless|behind)\b/.test(
      said,
    )
  )
    return (
      /\b(comfortable|happy|love|enjoy|fine|confident|yes)\b/.test(said) &&
      !/\b(not comfortable|uncomfortable|not confident|not happy)\b/.test(said)
    );
  return /\b(comfortable|happy|love|enjoy|fine|confident|yes|okay|ok)\b/.test(said);
}

async function onCamera(supabase: any) {
  const { data } = await supabase.from("brand").select("fields").maybeSingle();
  return isOnCamera(data?.fields);
}

/** Current conversations in the founder's space, found on the web, with sources. */
async function findConversations(lines: any) {
  const { askClaudeJson, MODEL_SMART } = await import("@/lib/backend/ai.server");
  try {
    const list = await askClaudeJson<any[]>({
      model: MODEL_SMART,
      maxTokens: 2500,
      webSearches: 4,
      system: "You find what people in a professional niche are talking about right now.",
      prompt: `Founder's space: ${JSON.stringify({ lane: lines?.lane, topics: lines?.topics, audience: lines?.audience, sells: lines?.sells, stance: lines?.stance }).slice(0, 1500)}
Search the web for 6 conversations happening in this space in the last 30 days that this founder could have a point of view on: news, launches, new data, viral posts, debates. Only use what you actually found.
Reply with JSON only: [{"topic": "", "what_happened": "one or two lines", "why_it_matters": "one line, for their audience", "source": "publication or site name", "url": "link", "date": "YYYY-MM-DD if known"}]`,
    });
    return (Array.isArray(list) ? list : [])
      .filter((x) => x && typeof x.url === "string" && /^https:\/\//.test(x.url))
      .slice(0, 6);
  } catch {
    return [];
  }
}

async function weekContext(supabase: any, conversations: any[] = []) {
  const {
    PLATFORM_RULES,
    STANCE_RULES,
    RESPONSE_PLAYS,
    CRAFT_RULES,
    nicheTopPosts,
    formatRules,
    postLog,
    SOURCE_RULES,
  } = await import("@/lib/backend/playbook.server");
  const [
    { data: brand },
    { data: gap },
    { data: memory },
    { data: accounts },
    { data: scrapes },
    { data: stories },
    { data: recent },
  ] = await Promise.all([
    supabase.from("brand").select("fields").maybeSingle(),
    supabase
      .from("gap_reports")
      .select("data, verdict")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("memory_events")
      .select("kind, text, created_at")
      .neq("kind", "conversations")
      .order("created_at", { ascending: false })
      .limit(25),
    supabase.from("social_accounts").select("platform").eq("is_role_model", false),
    supabase.from("scrapes").select("platform, summary, raw").eq("status", "done"),
    supabase.from("story_bank").select("kind, text, source").order("created_at").limit(60),
    supabase
      .from("posts")
      .select("title, format, platform, pillar, play, status")
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const peersRaw = (scrapes ?? [])
    .filter((s: any) => s.platform === "instagram_peers" || s.platform === "instagram_lane")
    .flatMap((s: any) => (s.raw as any[]) ?? []);
  const { data: rms } = await supabase
    .from("social_accounts")
    .select("handle")
    .eq("is_role_model", true);
  const rmSet = new Set((rms ?? []).map((r: any) => String(r.handle).toLowerCase()));
  const rmKeys = new Set(
    [...rmSet].map((h: any) => String(h).replace(/\/$/, "").split("/").pop() ?? h),
  );
  const roleModelPosts = [
    ...peersRaw
      .filter((p: any) => rmSet.has(String(p.username).toLowerCase()))
      .map((p: any) => ({
        by: p.fullName || p.username,
        handle: p.username,
        posts: (p.posts ?? [])
          .slice(0, 5)
          .map((x: any) => ({ caption: x.caption, likes: x.likes })),
      })),
    ...groupLinkedIn(
      (scrapes ?? [])
        .filter((s: any) => s.platform === "linkedin_lane")
        .flatMap((s: any) => (s.raw as any[]) ?? []),
    )
      .filter((p) => rmKeys.has(p.key.toLowerCase()))
      .map((p) => ({ by: p.name, handle: p.url, posts: p.posts.slice(0, 5) })),
  ];
  const linkedinLane = (scrapes ?? [])
    .filter((s: any) => s.platform === "linkedin_lane")
    .flatMap((s: any) => (s.raw as any[]) ?? [])
    .sort(
      (a: any, b: any) => (b.likes ?? 0) + (b.comments ?? 0) - ((a.likes ?? 0) + (a.comments ?? 0)),
    )
    .slice(0, 8)
    .map((x: any) => ({
      by: x.author,
      text: x.text,
      likes: x.likes,
      comments: x.comments,
      url: x.url,
    }));
  const platforms = [...new Set((accounts ?? []).map((a: any) => a.platform))];
  const camera = isOnCamera(brand?.fields);
  const ownLog = postLog(
    (scrapes ?? [])
      .filter((s: any) => ["instagram", "linkedin", "youtube"].includes(s.platform))
      .map((s: any) => ({ platform: s.platform, raw: s.raw })),
  );
  return `WHO THE FOUNDER IS (from the call; use this to understand them, not as post material)
Profile lines: ${JSON.stringify(brand?.fields?.lines ?? {})}
What they said: ${JSON.stringify(brand?.fields?.call ?? {}).slice(0, 4000)}
Brand gap (${gap?.verdict}): ${JSON.stringify(gap?.data ?? {}).slice(0, 5000)}
How their content reads today: ${JSON.stringify((scrapes ?? []).filter((s: any) => ["instagram", "linkedin", "youtube"].includes(s.platform)).map((s: any) => ({ platform: s.platform, ...s.summary })))}
Their story bank (their own real stories, numbers and wins; use sparingly as proof, never invent others): ${JSON.stringify(stories ?? [])}
Recent posts Charvi wrote and what they did with them (posted, skipped, ready): ${JSON.stringify(recent ?? [])}
What Charvi has learned since (newest first, respect it): ${JSON.stringify(memory ?? [])}
Their own numbers by platform and format (engagement computed in code, trust these): ${JSON.stringify(ownLog.byPlatform)}
Niche standard, the best recent Instagram posts from people in their lane, ranked by engagement per follower: ${JSON.stringify(nicheTopPosts(peersRaw))}
Top recent LinkedIn posts from people in their lane: ${JSON.stringify(linkedinLane).slice(0, 4000)}
Recent posts from people they look up to (respond to these with the founder's own point of view, crediting them by name): ${JSON.stringify(roleModelPosts).slice(0, 4000)}
Current conversations in their space, found on the web this week: ${JSON.stringify(conversations).slice(0, 4000)}
Platforms they use: ${platforms.join(", ") || "instagram"}. Only write for these platforms. Pick the main one from their goal and audience (LinkedIn usually for B2B buyers, Instagram usually for D2C and B2C), unless they said otherwise on the call.
On camera: ${camera ? "yes, they are comfortable being on camera" : "no or unknown, so no formats that show their face"}.

${PLATFORM_RULES}

${formatRules(camera)}

${STANCE_RULES}

${RESPONSE_PLAYS}

${CRAFT_RULES}

${SOURCE_RULES}`;
}

/** Step 1 of a new week: search the web for what's being talked about in the founder's space. */
export const prepareWeek = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { data: brand } = await supabase.from("brand").select("fields").maybeSingle();
      const list = await findConversations((brand?.fields as any)?.lines);
      if (list.length)
        await supabase.from("memory_events").insert({
          id: crypto.randomUUID(),
          user_id: userId,
          kind: "conversations",
          text: JSON.stringify(list),
        });
      return { found: list.length };
    }),
  );

export const generateWeek = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { askClaudeJson, MODEL_SMART, HOUSE_STYLE, UserFacingError } =
        await import("@/lib/backend/ai.server");
      const { spendAllowance } = await import("@/lib/backend/limits.server");

      const { count: gapCount } = await supabase
        .from("gap_reports")
        .select("id", { count: "exact", head: true });
      if (!gapCount) throw new UserFacingError("Your brand gap comes first. Then the week.");
      // Two tabs or a remount can ask twice. One week per two minutes.
      const { data: lastWeek } = await supabase
        .from("weeks")
        .select("created_at")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (lastWeek && Date.now() - Date.parse(lastWeek.created_at as string) < 120000)
        return { ok: true, busy: false };
      const { startedRecently, releaseUsage } = await import("@/lib/backend/limits.server");
      if (await startedRecently(userId, "week", (lastWeek?.created_at as string) ?? null))
        return { ok: true, busy: true };
      const usageId = await spendAllowance(userId, "week");
      try {
        const { stageFor } = await import("@/lib/backend/playbook.server");
        const [{ count: weeksBefore }, { count: postedCount }] = await Promise.all([
          supabase.from("weeks").select("id", { count: "exact", head: true }),
          supabase
            .from("posts")
            .select("id", { count: "exact", head: true })
            .eq("status", "posted"),
        ]);
        const stage = stageFor(weeksBefore ?? 0, postedCount ?? 0);
        const { postsPerWeek, daysFor, CROSS_PLATFORM_RULES } =
          await import("@/lib/backend/playbook.server");
        const { data: brandRow } = await supabase.from("brand").select("fields").maybeSingle();
        const fieldsAny = (brandRow?.fields ?? {}) as any;
        const count = postsPerWeek(fieldsAny?.call?.weekly_capacity ?? fieldsAny?.lines?.capacity);
        // Found in a separate request (prepareWeek) so no single request runs too long.
        const { data: convoRow } = await supabase
          .from("memory_events")
          .select("text, created_at")
          .eq("kind", "conversations")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        let conversations: any[] = [];
        try {
          if (
            convoRow &&
            Date.now() - Date.parse(convoRow.created_at as string) < 3 * 24 * 3600 * 1000
          )
            conversations = JSON.parse(convoRow.text);
        } catch {
          conversations = [];
        }
        const days = daysFor(count);

        const generated = await askClaudeJson<WeekPost[]>({
          model: MODEL_SMART,
          maxTokens: 16000,
          system: `You are Charvi, a personal brand strategist who writes posts founders can copy and publish. ${HOUSE_STYLE}`,
          prompt: `${await weekContext(supabase, conversations)}

Write a ${count}-post plan for this week, one post on each of these days: ${days.join(", ")}. ${count} is what they said they can manage, so do not add more. Put the 3 moves from the brand gap into practice, on or near the days the moves name.

${CROSS_PLATFORM_RULES}

HOW TO CHOOSE. First think of ${count * 2} candidate posts. Each needs a topic (from their pillars), an angle (one of the plays) and proof (from the story bank or their data). Score each 1 to 5 on: fit with their stance and goal, evidence available, niche signal (similar posts work in their lane), freshness (not a repeat of recent posts), and taste (matches their voice and what they never post). Pick the best ${count} with these rules: at least 2 formats, all 3 pillars covered (with 3 posts, at least 2), at least 1 post states the core stance outright, at most 1 'your take' response to a peer post (credit them by name), nothing similar to a post they skipped.
Stage mix for this founder: ${stage.mix}.
If a post lacks proof, use a play that does not need it (reframe, so_what, translate, steelman, zoom). Set story_question on at most 2 posts, the ones that gain the most from a real story; leave it empty on the rest.

Reply with JSON only: an array of the ${count} chosen objects in day order, shaped like ${postShape}`,
        });
        if (!Array.isArray(generated) || generated.length === 0)
          throw new UserFacingError(
            "Charvi's answer came back in a strange shape. Please try again.",
          );
        const posts = generated.slice(0, count);

        const monday = new Date();
        monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
        const weekId = crypto.randomUUID();
        const { error } = await supabase
          .from("weeks")
          .insert({ id: weekId, user_id: userId, week_start: monday.toISOString().slice(0, 10) });
        if (error) throw error;
        const { normalizeFormat } = await import("@/lib/backend/playbook.server");
        const camera = await onCamera(supabase);
        const { data: mine } = await supabase
          .from("social_accounts")
          .select("platform")
          .eq("is_role_model", false);
        const usable = [...new Set((mine ?? []).map((a: any) => String(a.platform)))];
        const pickPlatform = (pl: string) =>
          usable.includes(pl) ? pl : (usable[0] ?? "instagram");
        const { error: postsError } = await supabase.from("posts").insert(
          posts.map((p, i) => ({
            id: crypto.randomUUID(),
            user_id: userId,
            week_id: weekId,
            position: i,
            day: days[i] ?? DAYS[i] ?? "Mon",
            platform: pickPlatform(p.platform),
            format: normalizeFormat(pickPlatform(p.platform), String(p.format ?? ""), camera),
            details: cleanDetails((p as any).details),
            title: p.title,
            topic: p.topic,
            point_of_view: p.point_of_view,
            caption: p.caption,
            image_prompt: p.image_prompt || null,
            reel_script: p.reel_script || null,
            pillar: p.pillar || null,
            play: p.play || null,
            why: p.why || null,
            story_question: p.story_question || null,
          })),
        );
        if (postsError) {
          await supabase.from("weeks").delete().eq("id", weekId);
          throw postsError;
        }
        await supabase.from("memory_events").insert({
          id: crypto.randomUUID(),
          user_id: userId,
          kind: "week",
          text: "Charvi wrote a new week of posts for you.",
        });
        return { ok: true, busy: false };
      } catch (e) {
        await releaseUsage(usageId);
        throw e;
      }
    }),
  );

export const setPostStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({ id: z.string().uuid(), status: z.enum(["ready", "posted", "skipped"]) }),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: post } = await supabase
      .from("posts")
      .update({ status: data.status })
      .eq("id", data.id)
      .select("title, format")
      .maybeSingle();
    if (post && data.status !== "ready") {
      await supabase.from("memory_events").insert({
        id: crypto.randomUUID(),
        user_id: userId,
        kind: data.status,
        text:
          data.status === "posted"
            ? `You posted "${post.title}" (${post.format}).`
            : `You skipped "${post.title}" (${post.format}). Fewer posts like this.`,
      });
    }
    return { ok: true };
  });

export const regeneratePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(({ data, context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { askClaudeJson, MODEL_SMART, HOUSE_STYLE } = await import("@/lib/backend/ai.server");
      const { spendAllowance } = await import("@/lib/backend/limits.server");
      await spendAllowance(userId, "regenerate");

      const { data: old } = await supabase.from("posts").select("*").eq("id", data.id).single();
      if (!old) throw new Error("Post not found");
      const p = await askClaudeJson<WeekPost>({
        model: MODEL_SMART,
        maxTokens: 4500,
        system: `You are Charvi, a personal brand strategist who writes posts founders can copy and publish. ${HOUSE_STYLE}`,
        prompt: `${await weekContext(supabase)}

The founder did not want this post: ${JSON.stringify({ title: old.title, format: old.format, topic: old.topic })}.
Write one different post for ${old.day} on ${old.platform}, on a different angle, still serving the same move. Use a format that works on ${old.platform}. Reply with JSON only shaped like ${postShape}`,
      });
      const { normalizeFormat } = await import("@/lib/backend/playbook.server");
      await supabase
        .from("posts")
        .update({
          platform: old.platform,
          format: normalizeFormat(
            old.platform,
            String(p.format || old.format),
            await onCamera(supabase),
          ),
          details: cleanDetails((p as any).details),
          title: p.title,
          topic: p.topic,
          point_of_view: p.point_of_view,
          caption: p.caption,
          image_prompt: p.image_prompt || null,
          reel_script: p.reel_script || null,
          pillar: p.pillar || null,
          play: p.play || null,
          why: p.why || null,
          story_question: p.story_question || null,
          story_answer: null,
          status: "ready",
        })
        .eq("id", data.id);
      await supabase.from("memory_events").insert({
        id: crypto.randomUUID(),
        user_id: userId,
        kind: "regenerated",
        text: `You asked for another idea instead of "${old.title}".`,
      });
      return { ok: true };
    }),
  );

/* ---------------- Profile ---------------- */

export const updateBrandLine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      key: z.enum([
        "goal",
        "sells",
        "audience",
        "sound",
        "topics",
        "never",
        "capacity",
        "lane",
        "stance",
        "pillars",
      ]),
      value: z.string().min(1).max(300),
    }),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: brand } = await supabase.from("brand").select("fields").maybeSingle();
    const fields = (brand?.fields ?? {}) as any;
    const old = fields.lines?.[data.key];
    fields.lines = { ...(fields.lines ?? {}), [data.key]: data.value };
    await supabase.from("brand").upsert({ user_id: userId, fields }, { onConflict: "user_id" });
    await supabase.from("memory_events").insert({
      id: crypto.randomUUID(),
      user_id: userId,
      kind: "edit",
      text: old ? `You changed "${old}" to "${data.value}".` : `You added "${data.value}".`,
    });
    return { ok: true };
  });

/** Founder answers Charvi's one-line question on a post: saved to the story bank, post rewritten with it. */
export const answerStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), answer: z.string().min(3).max(1200) }))
  .handler(({ data, context }) =>
    safe(async () => {
      const { supabase, userId } = context;
      const { askClaudeJson, MODEL_SMART, HOUSE_STYLE } = await import("@/lib/backend/ai.server");
      const { spendAllowance } = await import("@/lib/backend/limits.server");
      await spendAllowance(userId, "regenerate");

      const { data: old } = await supabase.from("posts").select("*").eq("id", data.id).single();
      if (!old) throw new Error("Post not found");

      await supabase.from("story_bank").insert({
        user_id: userId,
        kind: "story",
        text: data.answer.trim(),
        source: "question",
      });

      const p = await askClaudeJson<WeekPost>({
        model: MODEL_SMART,
        maxTokens: 4500,
        system: `You are Charvi, a personal brand strategist who writes posts founders can copy and publish. ${HOUSE_STYLE}`,
        prompt: `${await weekContext(supabase)}

Here is a post you wrote: ${JSON.stringify({ title: old.title, format: old.format, platform: old.platform, topic: old.topic, point_of_view: old.point_of_view, caption: old.caption, image_prompt: old.image_prompt, reel_script: old.reel_script, details: old.details, pillar: old.pillar, play: old.play })}
You asked them: "${old.story_question ?? ""}"
They answered: "${data.answer}"
Rewrite the post so their answer is the proof at its heart. Keep the same day, platform and format. Use only what they said; do not add details. Set story_question to an empty string. Reply with JSON only shaped like ${postShape}`,
      });
      await supabase
        .from("posts")
        .update({
          title: p.title || old.title,
          topic: p.topic || old.topic,
          point_of_view: p.point_of_view || old.point_of_view,
          caption: p.caption || old.caption,
          image_prompt: p.image_prompt || old.image_prompt,
          reel_script: p.reel_script || old.reel_script,
          details: cleanDetails((p as any).details) ?? old.details ?? null,
          why: p.why || old.why,
          story_question: null,
          story_answer: data.answer.trim(),
        })
        .eq("id", data.id);
      await supabase.from("memory_events").insert({
        id: crypto.randomUUID(),
        user_id: userId,
        kind: "story",
        text: `You shared a story for "${old.title}". Charvi saved it for future posts.`,
      });
      return { ok: true };
    }),
  );

export const addStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      kind: z.enum(["story", "opinion", "win", "lesson", "fact"]),
      text: z.string().min(3).max(600),
    }),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("story_bank")
      .insert({ user_id: userId, kind: data.kind, text: data.text.trim(), source: "edit" });
    if (error) throw new Error("Could not save. Please try again.");
    return { ok: true };
  });

/** Removing a memory means it is never used again. RLS keeps each user to their own rows. */
export const deleteStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("story_bank")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error("Could not remove. Please try again.");
    return { ok: true };
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("memory_events")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error("Could not remove. Please try again.");
    return { ok: true };
  });

export const sendFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({ message: z.string().min(2).max(2000), page: z.string().max(100).optional() }),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("feedback").insert({
      id: crypto.randomUUID(),
      user_id: userId,
      message: data.message,
      page: data.page ?? null,
    });
    if (error) throw new Error("Could not send. Please try again.");
    return { ok: true };
  });

export const deleteMyData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(({ context }) =>
    safe(async () => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { deleteConversation } = await import("@/lib/backend/elevenlabs.server");
      const { data: brand } = await context.supabase
        .from("brand")
        .select("call_conversation_id")
        .maybeSingle();
      if (brand?.call_conversation_id) await deleteConversation(brand.call_conversation_id);
      // Stored files do not cascade with the account, so remove this user's thumbnails first.
      const bucket = supabaseAdmin.storage.from("thumbnails");
      const { data: folders } = await bucket.list(context.userId, { limit: 100 });
      for (const f of folders ?? []) {
        const dir = `${context.userId}/${f.name}`;
        const { data: files } = await bucket.list(dir, { limit: 100 });
        const paths = (files ?? []).map((x) => `${dir}/${x.name}`);
        if (paths.length) await bucket.remove(paths);
      }
      // Deleting the auth user removes the profile, and every table cascades from the profile.
      const { error } = await supabaseAdmin.auth.admin.deleteUser(context.userId);
      if (error) throw error;
      return { ok: true };
    }),
  );
