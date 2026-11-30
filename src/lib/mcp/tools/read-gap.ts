import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "read_gap",
  title: "Read my brand gap",
  description: "Read the signed-in founder's latest saved brand gap and suggested moves, without generating a report.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const db = await supabaseForUser(ctx);
    const { data, error } = await db.from("gap_reports").select("id, verdict, data, created_at").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw new ToolError("Could not read your brand gap. Please try again.");
    return { content: [{ type: "text", text: data ? JSON.stringify(data) : "No saved brand gap yet. Complete it in Brand Mirror first." }] };
  },
});