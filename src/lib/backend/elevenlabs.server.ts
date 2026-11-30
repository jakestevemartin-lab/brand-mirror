// ElevenLabs Conversational AI, server only.
import { UserFacingError } from "./ai.server";

function creds() {
  const key = process.env["ELEVENLABS_API_KEY"];
  const agentId = process.env["ELEVENLABS_AGENT_ID"];
  if (!key || !agentId)
    throw new UserFacingError(
      "Charvi's voice is not set up yet. Add the ElevenLabs keys in Lovable Cloud.",
    );
  return { key, agentId };
}

export async function getSignedUrl() {
  const { key, agentId } = creds();
  const res = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
    { headers: { "xi-api-key": key } },
  );
  if (!res.ok) {
    console.error("[elevenlabs] signed url failed", res.status, (await res.text()).slice(0, 300));
    throw new UserFacingError("Charvi couldn't pick up right now. Please try again in a minute.");
  }
  const json = (await res.json()) as { signed_url: string };
  return json.signed_url;
}

export type CallResult =
  | { ready: false }
  | { ready: true; fields: Record<string, string>; summary: string; transcript: string };

export async function getConversation(
  conversationId: string,
  expectedUserId: string,
): Promise<CallResult> {
  const { key, agentId } = creds();
  const res = await fetch(
    `https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(conversationId)}`,
    {
      headers: { "xi-api-key": key },
    },
  );
  if (!res.ok) return { ready: false };
  const c = (await res.json()) as {
    agent_id?: string;
    user_id?: string | null;
    status?: string;
    analysis?: {
      transcript_summary?: string;
      data_collection_results?: Record<string, { value?: unknown }>;
    };
    transcript?: Array<{ role: string; message?: string | null }>;
  };
  if (c.agent_id && c.agent_id !== agentId)
    throw new UserFacingError("That call doesn't belong to this app.");
  if (c.status !== "done" && c.status !== "failed") return { ready: false };

  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(c.analysis?.data_collection_results ?? {})) {
    if (v?.value !== null && v?.value !== undefined && String(v.value).trim())
      fields[k] = String(v.value);
  }
  const transcript = (c.transcript ?? [])
    .filter((t) => t.message)
    .map((t) => `${t.role === "agent" ? "Charvi" : "Founder"}: ${t.message}`)
    .join("\n")
    .slice(0, 20000);
  return { ready: true, fields, summary: c.analysis?.transcript_summary ?? "", transcript };
}

/** Removes the call recording and transcript from ElevenLabs. Best effort. */
export async function deleteConversation(conversationId: string) {
  const key = process.env["ELEVENLABS_API_KEY"];
  if (!key) return;
  await fetch(
    `https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(conversationId)}`,
    {
      method: "DELETE",
      headers: { "xi-api-key": key },
    },
  ).catch(() => undefined);
}
