import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "read_week",
  title: "Read my weekly plan",
  description: "Read the signed-in founder's latest saved weekly plan and post drafts, without generating or posting anything.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const db = await supabaseForUser(ctx);
    const week = await db.from("weeks").select("id, week_start").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (week.error) throw new ToolError("Could not read your weekly plan. Please try again.");
    if (!week.data) return { content: [{ type: "text", text: "No saved weekly plan yet. Create it in Brand Mirror first." }] };
    const posts = await db.from("posts").select("id, day, platform, format, title, topic, point_of_view, caption, image_prompt, reel_script, status").eq("week_id", week.data.id).order("position").limit(50);
    if (posts.error) throw new ToolError("Could not read your posts. Please try again.");
    return { content: [{ type: "text", text: JSON.stringify({ week: week.data, posts: posts.data ?? [] }) }] };
  },
});