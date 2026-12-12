// Claude calls, server only. The API key lives in Lovable Cloud secrets.
export const MODEL_SMART = "claude-sonnet-5-5";
export const MODEL_FAST = "claude-haiku-5-5";

export class UserFacingError extends Error {
  override name = "UserFacingError";
}

export async function askClaude(opts: {
  model: string;
  system: string;
  prompt: string;
  maxTokens?: number;
  /** Let Claude search the web, up to this many searches. */
  webSearches?: number;
}): Promise<string> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key)
    throw new UserFacingError(
      "The AI key is not set up yet. Add ANTHROPIC_API_KEY in Lovable Cloud.",
    );

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: opts.maxTokens ?? 4000,
      system: opts.system,
      messages: [{ role: "user", content: opts.prompt }],
      ...(opts.webSearches
        ? {
            tools: [
              { type: "web_search_20250305", name: "web_search", max_uses: opts.webSearches },
            ],
          }
        : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[claude] request failed", res.status, body.slice(0, 200));
    throw new UserFacingError(
      "Charvi could not think that through right now. Please try again in a minute.",
    );
  }

  const json = (await res.json()) as { content?: Array<{ type: string; text?: string }> };
  return (json.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text ?? "")
    .join("");
}

/** Pulls the first JSON object or array out of a model reply. */
export function parseJson<T>(text: string): T {
  const start = text.search(/[[{]/);
  if (start === -1) throw new UserFacingError("Charvi's answer came back empty. Please try again.");
  const open = text[start];
  const close = open === "{" ? "}" : "]";
  const end = text.lastIndexOf(close);
  try {
    return JSON.parse(text.slice(start, end + 1)) as T;
  } catch {
    console.error("[claude] could not parse JSON", { length: text.length });
    throw new UserFacingError("Charvi's answer came back in a strange shape. Please try again.");
  }
}

export const HOUSE_STYLE = `Writing rules for everything you produce:
- Plain, everyday words. Short sentences. Sound like a sharp friend, not a consultant.
- Never use em dashes. Use commas, full stops or colons instead.
- No hashtags unless the platform really needs them, no emojis unless the founder's own posts use them.
- Be specific to this founder. Never write generic advice that could apply to anyone.
- Never invent facts about the founder, their numbers, or other people.`;
