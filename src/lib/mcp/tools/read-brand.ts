import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "read_brand",
  title: "Read my brand",
  description: "Read the signed-in founder's saved brand lines and social accounts.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const db = await supabaseForUser(ctx);
    const [brand, accounts] = await Promise.all([
      db.from("brand").select("fields").maybeSingle(),
      db.from("social_accounts").select("id, platform, handle, is_role_model").order("created_at").limit(20),
    ]);
    if (brand.error || accounts.error) throw new ToolError("Could not read your brand. Please try again.");
    return { content: [{ type: "text", text: JSON.stringify({ brand: brand.data?.fields ?? null, accounts: accounts.data ?? [] }) }] };
  },
});