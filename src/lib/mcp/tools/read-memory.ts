import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "read_memory",
  title: "Read my brand memory",
  description: "Read up to forty recent saved memories for the signed-in founder.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const db = await supabaseForUser(ctx);
    const { data, error } = await db.from("memory_events").select("id, text, created_at").order("created_at", { ascending: false }).limit(40);
    if (error) throw new ToolError("Could not read your memory. Please try again.");
    return { content: [{ type: "text", text: data?.length ? JSON.stringify(data) : "No brand memories saved yet." }] };
  },
});