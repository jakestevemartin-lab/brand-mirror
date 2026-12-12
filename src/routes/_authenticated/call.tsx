import { useCallback, useEffect, useRef, useState } from "react";
import { useTrack } from "@/lib/use-track";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ConversationProvider, useConversation } from "@elevenlabs/react";

import {
  CharviPortrait,
  DarkButton,
  LightButton,
  Page,
  useAppState,
} from "@/components/brand/shell";
import { finishCall, markCallConnected, pollScrapes, startCall } from "@/lib/app.functions";
import { brandHead } from "@/lib/route-metadata";

export const Route = createFileRoute("/_authenticated/call")({
  head: () =>
    brandHead("Talk to Charvi", "Talk through your founder story and brand goals with Charvi."),
  component: () => (
    <ConversationProvider>
      <CallPage />
    </ConversationProvider>
  ),
});

type Phase = "idle" | "connecting" | "live" | "finishing";

function CallPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const state = useAppState();
  const [phase, setPhase] = useState<Phase>("idle");
  const [note, setNote] = useState<string | null>(null);
  const connectedAt = useRef<number | null>(null);
  const userEnded = useRef(false);

  const start = useServerFn(startCall);
  const mark = useServerFn(markCallConnected);
  const finish = useServerFn(finishCall);
  const poll = useServerFn(pollScrapes);
  const track = useTrack();

  const goFinish = useCallback(async () => {
    setPhase("finishing");
    for (let i = 0; i < 40; i++) {
      try {
        const r = await finish();
        if (r.ready) {
          await qc.invalidateQueries({ queryKey: ["app-state"] });
          await navigate({ to: "/gap", replace: true });
          return;
        }
      } catch (e) {
        setNote((e as Error).message);
        setPhase("idle");
        return;
      }
      await new Promise((r) => setTimeout(r, 4000));
    }
    setNote("Charvi is still writing up your call. Refresh this page in a minute.");
  }, [finish, navigate, qc]);

  const conversation = useConversation({
    onConnect: ({ conversationId }) => {
      connectedAt.current = Date.now();
      setPhase("live");
      track("call_connected");
      void mark({ data: { conversationId } });
    },
    onDisconnect: () => {
      const wasConnected = connectedAt.current !== null;
      const talked = connectedAt.current ? Date.now() - connectedAt.current : 0;
      connectedAt.current = null;
      if (!wasConnected) {
        track("call_failed");
        setNote(
          "Charvi couldn't pick up just now. This didn't use one of your tries. Please try again in a few minutes.",
        );
        setPhase("idle");
        return;
      }
      if (talked < 45000 && !userEnded.current) {
        setNote("The call dropped before we got going. You can start again.");
        setPhase("idle");
        return;
      }
      if (talked < 45000) {
        track("call_short");
        setNote(
          "That was a short one. Charvi needs a few minutes with you to get it right. Start again when you're ready.",
        );
        setPhase("idle");
        userEnded.current = false;
        return;
      }
      void goFinish();
    },
    onError: () => {
      setNote("Something went wrong with the call. Please try again in a few minutes.");
    },
  });

  // Route guards.
  useEffect(() => {
    if (!state.data) return;
    if (state.data.brand?.call_completed_at) void navigate({ to: "/gap", replace: true });
    else if (state.data.nextStep === "profiles") void navigate({ to: "/profiles", replace: true });
  }, [state.data, navigate]);

  // While talking, keep reading profiles and pass what we find to Charvi.
  useEffect(() => {
    if (phase !== "live") return;
    const id = setInterval(async () => {
      try {
        const r = await poll();
        for (const insight of r.insights) {
          conversation.sendContextualUpdate(
            `New from their public profile, mention it naturally when it fits: ${insight}`,
          );
        }
      } catch {
        /* keep talking */
      }
    }, 8000);
    return () => clearInterval(id);
  }, [phase, poll, conversation]);

  async function begin() {
    track("call_click");
    setNote(null);
    userEnded.current = false;
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setNote("Charvi needs your microphone. Allow it in your browser and try again.");
      return;
    }
    setPhase("connecting");
    try {
      const { signedUrl, dynamicVariables, callUserId } = await start();
      conversation.startSession({ signedUrl, dynamicVariables, userId: callUserId });
    } catch (e) {
      setNote((e as Error).message);
      setPhase("idle");
    }
  }

  const live = phase === "live";
  const title =
    phase === "finishing"
      ? "Writing up our chat"
      : live
        ? conversation.isSpeaking
          ? "Charvi is talking"
          : "Listening..."
        : "Tell me your story";
  const sub =
    phase === "finishing"
      ? "Give me a few seconds. I'm turning what you said into your brand gap."
      : live
        ? "Talk like you would to a friend. I'm reading your posts in the background."
        : "I'll ask about you, your goals and what you love to talk about. I'm reading your posts in the background.";

  return (
    <Page className="flex min-h-screen flex-col items-center text-center">
      <span className="mt-8 text-[13px] text-muted-foreground">
        {live ? "Live" : "About 8 minutes"}
      </span>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-12">
        <div className="flex flex-col items-center gap-3">
          <CharviPortrait
            mood={phase === "finishing" ? "thinking" : "listening"}
            size={240}
            pulse={live || phase === "finishing" || phase === "connecting"}
          />
          <span className="text-[13px] font-medium text-muted-foreground">
            Charvi · AI brand strategist
          </span>
        </div>
        <h1 className="serif text-[52px] leading-tight">{title}</h1>
        <p className="max-w-[460px] text-lg leading-relaxed text-muted-foreground">{sub}</p>
        {note && <p className="glass max-w-[460px] rounded-2xl px-5 py-3 text-[15px]">{note}</p>}
      </div>

      <div className="mb-10 flex w-full max-w-[360px] flex-col gap-3">
        {phase === "idle" && (
          <>
            <DarkButton onClick={() => void begin()}>Start talking</DarkButton>
            <span className="text-[13px] text-muted-foreground">
              One conversation per account. Find a quiet spot.
            </span>
          </>
        )}
        {phase === "connecting" && <DarkButton disabled>Connecting...</DarkButton>}
        {live && (
          <LightButton
            onClick={() => {
              userEnded.current = true;
              conversation.endSession();
            }}
          >
            End and see my gap
          </LightButton>
        )}
      </div>
    </Page>
  );
}
