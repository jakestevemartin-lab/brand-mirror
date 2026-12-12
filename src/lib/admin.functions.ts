/* eslint-disable @typescript-eslint/no-explicit-any -- admin report over untyped rows */
import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AdminUser = {
  email: string;
  joined: string;
  platforms: string[];
  stage: string;
  callDone: boolean;
  callTries: number;
  verdict: string | null;
  score: number | null;
  posted: number;
  skipped: number;
  ready: number;
  stories: number;
  actions: number;
  lastActive: string | null;
  feedback: number;
};

export type AdminReport = {
  generatedAt: string;
  funnel: Array<{ step: string; count: number }>;
  calls: {
    today: number;
    total: number;
    seatsTaken: number;
    seats: number;
    budgetCalls: number;
    failedToday: number;
  };
  users: AdminUser[];
  topActions: Array<{ name: string; count: number }>;
  pages: Array<{ page: string; count: number }>;
  copies: Array<{ what: string; count: number }>;
  feedback: Array<{ email: string; message: string; page: string | null; at: string }>;
  recent: Array<{ email: string; name: string; detail: string; at: string }>;
};

/** Everything for the admin page. Anyone but the admin gets "Not found". */
export const getAdminReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminReport> => {
    const { isAdminClaims } = await import("@/lib/backend/admin.server");
    if (!isAdminClaims(context.claims)) throw new Error("Not found");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { betaSeats } = await import("@/lib/backend/limits.server");
    const seats = await betaSeats();
    const db = supabaseAdmin as any;

    const [profiles, accounts, brands, gaps, weeks, posts, usage, events, feedback, stories] =
      await Promise.all([
        db.from("profiles").select("id, email, created_at"),
        db.from("social_accounts").select("user_id, platform, is_role_model"),
        db.from("brand").select("user_id, call_completed_at, call_conversation_id"),
        db.from("gap_reports").select("user_id, verdict, data, created_at"),
        db.from("weeks").select("user_id"),
        db.from("posts").select("user_id, status"),
        db.from("usage_events").select("user_id, kind, created_at"),
        db
          .from("events")
          .select("user_id, name, props, created_at")
          .order("created_at", { ascending: false })
          .limit(5000),
        db
          .from("feedback")
          .select("user_id, message, page, created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        db.from("story_bank").select("user_id"),
      ]);

    const rows = (r: any) => (r?.data ?? []) as any[];
    const by = (list: any[]) => {
      const m = new Map<string, any[]>();
      for (const x of list) m.set(x.user_id, [...(m.get(x.user_id) ?? []), x]);
      return m;
    };
    const emailOf = new Map(rows(profiles).map((p) => [p.id, p.email ?? ""]));
    const acc = by(rows(accounts));
    const brand = new Map(rows(brands).map((b) => [b.user_id, b]));
    const gap = by(rows(gaps));
    const wk = by(rows(weeks));
    const pst = by(rows(posts));
    const use = by(rows(usage));
    const ev = by(rows(events));
    const fb = by(rows(feedback));
    const st = by(rows(stories));

    const users: AdminUser[] = rows(profiles).map((p) => {
      const own = (acc.get(p.id) ?? []).filter((a) => !a.is_role_model);
      const b = brand.get(p.id);
      const g = (gap.get(p.id) ?? []).sort((x, y) => (x.created_at < y.created_at ? 1 : -1))[0];
      const ps = pst.get(p.id) ?? [];
      const posted = ps.filter((x) => x.status === "posted").length;
      const tries = (use.get(p.id) ?? []).filter((u) => u.kind === "call_attempt").length;
      const evs = ev.get(p.id) ?? [];
      const stage = posted
        ? "Posted"
        : (wk.get(p.id) ?? []).length
          ? "Got a week"
          : g
            ? "Saw gap"
            : b?.call_completed_at
              ? "Finished call"
              : tries || b?.call_conversation_id
                ? "Tried call"
                : own.length
                  ? "Added profiles"
                  : "Signed up";
      return {
        email: p.email ?? "",
        joined: p.created_at,
        platforms: [...new Set(own.map((a) => String(a.platform)))],
        stage,
        callDone: Boolean(b?.call_completed_at),
        callTries: tries,
        verdict: g?.verdict ?? null,
        score: typeof g?.data?.audit?.total === "number" ? g.data.audit.total : null,
        posted,
        skipped: ps.filter((x) => x.status === "skipped").length,
        ready: ps.filter((x) => x.status === "ready").length,
        stories: (st.get(p.id) ?? []).length,
        actions: evs.length,
        lastActive: evs[0]?.created_at ?? null,
        feedback: (fb.get(p.id) ?? []).length,
      };
    });
    users.sort((a, b) => ((b.lastActive ?? b.joined) > (a.lastActive ?? a.joined) ? 1 : -1));

    const ORDER = [
      "Signed up",
      "Added profiles",
      "Tried call",
      "Finished call",
      "Saw gap",
      "Got a week",
      "Posted",
    ];
    const funnel = ORDER.map((step, i) => ({
      step,
      count: users.filter((u) => ORDER.indexOf(u.stage) >= i).length,
    }));

    const since = Date.now() - 24 * 3600 * 1000;
    const calls = rows(usage).filter((u) => u.kind === "call_start");
    const allEvents = rows(events);
    const count = (list: string[]) => {
      const m = new Map<string, number>();
      for (const k of list) m.set(k, (m.get(k) ?? 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };

    return {
      generatedAt: new Date().toISOString(),
      funnel,
      calls: {
        today: calls.filter((c) => Date.parse(c.created_at) > since).length,
        total: calls.length,
        seatsTaken: seats.taken,
        seats: seats.seats,
        budgetCalls: seats.budgetCalls,
        failedToday: allEvents.filter(
          (e) => e.name === "call_failed" && Date.parse(e.created_at) > since,
        ).length,
      },
      users,
      topActions: count(allEvents.filter((e) => e.name !== "page_view").map((e) => e.name)).map(
        ([name, n]) => ({ name, count: n }),
      ),
      pages: count(
        allEvents.filter((e) => e.name === "page_view").map((e) => String(e.props?.page ?? "?")),
      ).map(([page, n]) => ({ page, count: n })),
      copies: count(
        allEvents.filter((e) => e.name === "copy").map((e) => String(e.props?.what ?? "?")),
      ).map(([what, n]) => ({ what, count: n })),
      feedback: rows(feedback).map((f) => ({
        email: emailOf.get(f.user_id) ?? "",
        message: String(f.message ?? ""),
        page: f.page ?? null,
        at: f.created_at,
      })),
      recent: allEvents.slice(0, 60).map((e) => ({
        email: emailOf.get(e.user_id) ?? "",
        name: e.name,
        detail: Object.values(e.props ?? {}).join(" · "),
        at: e.created_at,
      })),
    };
  });
