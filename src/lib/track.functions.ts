// Product analytics: a small, fixed list of actions so the admin page shows what people use.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const TRACKED = [
  "page_view",
  "copy",
  "call_click",
  "call_connected",
  "call_failed",
  "call_short",
  "regenerate",
  "mark_posted",
  "mark_skipped",
  "answer_story",
  "edit_line",
  "add_story",
  "remove_memory",
  "feedback_open",
  "delete_data",
  "new_week",
] as const;

export type TrackedEvent = (typeof TRACKED)[number];

export const trackEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      name: z.enum(TRACKED),
      props: z.record(z.string().max(40), z.string().max(80)).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    // RLS lets a user insert only their own events, and never read them back.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (context.supabase as any)
      .from("events")
      .insert({ user_id: context.userId, name: data.name, props: data.props ?? {} });
    return { ok: true };
  });
