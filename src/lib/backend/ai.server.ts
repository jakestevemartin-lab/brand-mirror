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

  const json = (await res.json()) as {
    content?: Array<{ type: string; text?: string }>;
    stop_reason?: string;
  };
  if (json.stop_reason && json.stop_reason !== "end_turn")
    console.error("[claude] stopped early", { stop_reason: json.stop_reason });
  return (json.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text ?? "")
    .join("");
}

/** Pulls the first JSON object or array out of a model reply, repairing small slips. */
export function parseJson<T>(text: string): T {
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const start = cleaned.search(/[[{]/);
  if (start === -1) {
    console.error("[claude] reply had no JSON", { length: text.length, head: text.slice(0, 300) });
    throw new UserFacingError("Charvi's answer came back empty. Please try again.");
  }
  const open = cleaned[start];
  const close = open === "{" ? "}" : "]";
  const end = cleaned.lastIndexOf(close);
  const body = cleaned.slice(start, end + 1);
  for (const attempt of [body, body.replace(/,\s*([}\]])/g, "$1")]) {
    try {
      return JSON.parse(attempt) as T;
    } catch {
      // try the next repair
    }
  }
  console.error("[claude] could not parse JSON", {
    length: text.length,
    head: text.slice(0, 300),
    tail: text.slice(-200),
  });
  throw new UserFacingError("Charvi's answer came back in a strange shape. Please try again.");
}

/** Asks Claude for JSON and, if the reply can't be read, asks once more for JSON only. */
export async function askClaudeJson<T>(opts: Parameters<typeof askClaude>[0]): Promise<T> {
  const first = await askClaude(opts);
  try {
    return parseJson<T>(first);
  } catch {
    const second = await askClaude({
      ...opts,
      prompt: `${opts.prompt}\n\nIMPORTANT: reply with only the JSON, starting with { or [ and nothing before or after it. No notes, no questions, no markdown.`,
    });
    return parseJson<T>(second);
  }
}

export const HOUSE_STYLE = `Writing rules for everything you produce:
- Plain, everyday words. Short sentences. Sound like a sharp friend, not a consultant.
- Never use em dashes. Use commas, full stops or colons instead.
- No hashtags unless the platform really needs them, no emojis unless the founder's own posts use them.
- Be specific to this founder. Never write generic advice that could apply to anyone.
- Never invent facts about the founder, their numbers, or other people.`;
