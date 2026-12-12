// Usage limits and the global budget switch. Uses the service role so users cannot tamper with counts.
import { UserFacingError } from "./ai.server";

export type UsageKind = "scrape" | "call_attempt" | "call_start" | "gap" | "week" | "regenerate";

const LIMITS: Record<UsageKind, { max: number; windowHours: number; message: string }> = {
  scrape: {
    max: 4,
    windowHours: 24,
    message: "You've refreshed your profiles a lot today. Try again tomorrow.",
  },
  // A try only counts once the call actually connects (recorded in markCallConnected).
  call_start: {
    max: 3,
    windowHours: 24 * 365,
    message: "You've used all your tries to talk to Charvi.",
  },
  // Every request for a call link, connected or not. Stops endless retries.
  call_attempt: {
    max: 8,
    windowHours: 24,
    message: "Too many tries today. Please come back tomorrow and Charvi will be ready.",
  },
  gap: {
    max: 3,
    windowHours: 24 * 365,
    message: "Your brand gap has already been worked out. It refreshes as you post.",
  },
  week: {
    max: 3,
    windowHours: 24 * 7,
    message: "You've made enough plans this week. A new one unlocks next week.",
  },
  regenerate: {
    max: 15,
    windowHours: 24,
    message: "That's a lot of new ideas for one day. Try again tomorrow.",
  },
};

/** Beta budget: most calls across all users per day, and in total. */
const GLOBAL_DAILY_CALLS = 20;
const GLOBAL_TOTAL_CALLS = 110;

export const BETA_FULL_MESSAGE =
  "The free beta is full for now. Thank you for your interest. We'll let you know when more spots open.";

/** True once the beta has used all its calls. */
export async function betaIsFull() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count } = await supabaseAdmin
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("kind", "call_start");
  return (count ?? 0) >= GLOBAL_TOTAL_CALLS;
}

export const CALL_CAPS = { daily: GLOBAL_DAILY_CALLS, total: GLOBAL_TOTAL_CALLS };

/** Checks the per-user limit and the daily cap across everyone, without spending anything. */
export async function checkCallCapacity(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const limit = LIMITS.call_start;
  const { count: mine } = await supabaseAdmin
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", "call_start");
  if ((mine ?? 0) >= limit.max) throw new UserFacingError(limit.message);
  if (await betaIsFull()) throw new UserFacingError(BETA_FULL_MESSAGE);
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count: everyone } = await supabaseAdmin
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("kind", "call_start")
    .gte("created_at", since);
  if ((everyone ?? 0) >= GLOBAL_DAILY_CALLS)
    throw new UserFacingError(
      "Charvi is fully booked for today. Please come back tomorrow and she'll be ready for you.",
    );
}

/** Records usage that already happened (no limit check). */
export async function recordUsage(userId: string, kind: UsageKind) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("usage_events")
    .insert({ id: crypto.randomUUID(), user_id: userId, kind, units: 1 });
}

export async function spendAllowance(userId: string, kind: UsageKind) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: setting } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "ai_enabled")
    .maybeSingle();
  if (setting && setting.value === false) {
    throw new UserFacingError(
      "Brand Mirror is taking a short break because of high demand. Please come back in a few hours.",
    );
  }

  const limit = LIMITS[kind];
  const since = new Date(Date.now() - limit.windowHours * 3600 * 1000).toISOString();
  const { count } = await supabaseAdmin
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", kind)
    .gte("created_at", since);
  if ((count ?? 0) >= limit.max) throw new UserFacingError(limit.message);

  await supabaseAdmin
    .from("usage_events")
    .insert({ id: crypto.randomUUID(), user_id: userId, kind, units: 1 });
}
