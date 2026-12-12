import { useState } from "react";
import { useTrack } from "@/lib/use-track";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { toast } from "sonner";
import { z } from "zod";

import { AppHeader, CHARVI, LightButton, Page, useAppState } from "@/components/brand/shell";
import {
  addStory,
  deleteMemory,
  deleteMyData,
  deleteStory,
  talkAgain,
  updateBrandLine,
} from "@/lib/app.functions";
import { useAuthSession } from "@/lib/auth-context";
import { LINE_LABELS, type BrandLines, type Story } from "@/lib/types";
import { supabase } from "@/integrations/supabase/client";
import { useWebMCP } from "use-webmcp-tool";
import { runWebMCPTool } from "@/lib/webmcp-telemetry";
import { brandHead } from "@/lib/route-metadata";

const tabs = ["brand", "memory", "account"] as const;
type Tab = (typeof tabs)[number];

export const Route = createFileRoute("/_authenticated/me")({
  validateSearch: z.object({ tab: z.enum(tabs).optional() }),
  head: () =>
    brandHead("My brand", "Your saved brand lines, memories and account in Brand Mirror."),
  component: MePage,
});

const COPY: Record<Tab, { title: string; sub: string; charvi: string }> = {
  brand: {
    title: "My brand",
    sub: "The foundation every plan is built on.",
    charvi: "This is what I know about you. Fix anything that's wrong.",
  },
  memory: {
    title: "Memory",
    sub: "How your plan gets better every week.",
    charvi: "Everything you do teaches me. Here's what I've learned so far.",
  },
  account: { title: "Account", sub: "Your sign-in and your data.", charvi: "" },
};

function MePage() {
  const { tab = "brand" } = Route.useSearch();
  const navigate = useNavigate();
  const state = useAppState();
  const s = state.data;
  const c = COPY[tab];

  function changeTab(next: Tab) {
    if (!tabs.includes(next)) throw new Error("Unknown tab; expected brand, memory or account.");
    return navigate({ to: "/me", search: { tab: next } });
  }

  useWebMCP({
    name: "read_brand_view",
    description: "Read only the brand lines or memories currently shown on the My brand page.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: () =>
      runWebMCPTool("read_brand_view", () => {
        if (state.error) throw new Error("This view could not be loaded. Please try again.");
        if (!s) return "Your brand is loading.";
        if (tab === "brand")
          return s.lines
            ? Object.entries(LINE_LABELS)
                .map(
                  ([key, label]) => `${label}: ${s.lines?.[key as keyof BrandLines] || "Not set"}`,
                )
                .join("\n")
            : "No brand lines saved yet.";
        if (tab === "memory")
          return s.memory.length || s.stories.length
            ? [
                ...s.stories.map((m) => `${m.kind}: ${m.text}`),
                ...s.memory.map((m) => `${m.id}: ${m.text}`),
              ].join("\n")
            : "No memories shown.";
        return "Account view is open.";
      }),
  });
  useWebMCP({
    name: "open_brand_tab",
    description:
      "Open the brand, memory or account tab on the My brand page without changing saved data.",
    inputSchema: {
      type: "object",
      properties: {
        tab: { type: "string", enum: ["brand", "memory", "account"], description: "Tab to open." },
      },
      required: ["tab"],
      additionalProperties: false,
    },
    execute: ({ tab: next }: { tab: Tab }) =>
      runWebMCPTool("open_brand_tab", async () => {
        await changeTab(next);
        return "Tab opened.";
      }),
  });

  return (
    <Page>
      <AppHeader name={s?.name} />
      <main className="mx-auto mt-14 flex max-w-[900px] flex-col gap-7">
        <div className="flex flex-col gap-1">
          <h1 className="heading-1">{c.title}</h1>
          <p className="text-[17px] text-[#6E6E73]">{c.sub}</p>
        </div>
        <div className="glass flex self-start rounded-full p-[5px]">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => void changeTab(t)}
              className={`cursor-pointer rounded-full px-5 py-2 text-[15px] font-medium capitalize ${tab === t ? "bg-white/90 shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : ""}`}
            >
              {t === "brand" ? "My brand" : t}
            </button>
          ))}
        </div>
        {c.charvi && (
          <div className="flex items-center gap-3">
            <img src={CHARVI} alt="" className="h-10 w-10 rounded-full object-cover" />
            <span className="text-[17px] text-[#6E6E73]">{c.charvi}</span>
          </div>
        )}
        {s && tab === "brand" && <BrandTab lines={s.lines} />}
        {s && tab === "memory" && <MemoryTab memory={s.memory} stories={s.stories} />}
        {s && tab === "account" && (
          <AccountTab email={s.email} triesLeft={s.triesLeft} accounts={s.accounts} />
        )}
      </main>
    </Page>
  );
}

function BrandTab({ lines }: { lines: BrandLines | null }) {
  const qc = useQueryClient();
  const fn = useServerFn(updateBrandLine);
  const track = useTrack();
  const [editing, setEditing] = useState<keyof BrandLines | null>(null);
  const [value, setValue] = useState("");
  const save = useMutation({
    mutationFn: (key: keyof BrandLines) => {
      track("edit_line", { key: String(key) });
      return fn({ data: { key, value } });
    },
    onSuccess: () => {
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ["app-state"] });
    },
    onError: () => toast.error("Couldn't save that. Try again."),
  });

  if (!lines) {
    return (
      <div className="glass rounded-[28px] p-7 text-[16px]">
        Talk to Charvi first. Your brand lines come from that conversation.
      </div>
    );
  }

  const keys = Object.keys(LINE_LABELS) as Array<keyof BrandLines>;
  return (
    <div className="glass rounded-[28px] px-7 py-1.5">
      {keys.map((k, i) => (
        <div
          key={k}
          className={`flex items-center gap-4 py-[18px] ${i < keys.length - 1 ? "border-b border-black/[0.08]" : ""}`}
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-[13px] font-medium text-[#6E6E73]">{LINE_LABELS[k]}</span>
            {editing === k ? (
              <input
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && value.trim() && save.mutate(k)}
                className="glass-field h-11 rounded-xl px-3 text-[17px] outline-none"
              />
            ) : (
              <span className="text-[17px]">{lines[k] || "Not set"}</span>
            )}
          </div>
          {editing === k ? (
            <div className="flex gap-2">
              <button
                type="button"
                className="cursor-pointer text-[15px] font-semibold"
                disabled={!value.trim() || save.isPending}
                onClick={() => save.mutate(k)}
              >
                Save
              </button>
              <button
                type="button"
                className="cursor-pointer text-[15px] text-[#6E6E73]"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="cursor-pointer text-[15px] font-medium"
              onClick={() => {
                setEditing(k);
                setValue(lines[k] ?? "");
              }}
            >
              Edit
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

const KIND_LABELS: Record<Story["kind"], string> = {
  story: "Story",
  opinion: "Opinion",
  win: "Win",
  lesson: "Lesson",
  fact: "Fact",
};

function RemoveButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="cursor-pointer text-[14px] text-[#6E6E73] hover:text-[#1D1D1F] disabled:opacity-50"
    >
      Remove
    </button>
  );
}

function MemoryTab({
  memory,
  stories,
}: {
  memory: Array<{ id: string; text: string; created_at: string | null }>;
  stories: Story[];
}) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["app-state"] });
  const delStoryFn = useServerFn(deleteStory);
  const delMemoryFn = useServerFn(deleteMemory);
  const addFn = useServerFn(addStory);
  const track = useTrack();
  const [kind, setKind] = useState<Story["kind"]>("story");
  const [text, setText] = useState("");

  const delStory = useMutation({
    mutationFn: (id: string) => {
      track("remove_memory", { what: "story" });
      return delStoryFn({ data: { id } });
    },
    onSuccess: () => void refresh(),
    onError: (e: Error) => toast.error(e.message),
  });
  const delMemory = useMutation({
    mutationFn: (id: string) => {
      track("remove_memory", { what: "activity" });
      return delMemoryFn({ data: { id } });
    },
    onSuccess: () => void refresh(),
    onError: (e: Error) => toast.error(e.message),
  });
  const add = useMutation({
    mutationFn: () => {
      track("add_story", { kind });
      return addFn({ data: { kind, text } });
    },
    onSuccess: () => {
      setText("");
      void refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="heading-2">Your stories</h2>
          <p className="text-[15px] text-[#6E6E73]">
            Real moments, opinions and wins from you. I only use these as proof in your posts, never
            anything made up.
          </p>
        </div>
        <div className="glass flex flex-col gap-3 rounded-[24px] px-6 py-5">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(KIND_LABELS) as Story["kind"][]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[14px] font-medium ${kind === k ? "bg-white/90 shadow-[0_1px_3px_rgba(0,0,0,0.08)]" : "glass"}`}
              >
                {KIND_LABELS[k]}
              </button>
            ))}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={600}
            placeholder="Add something I should know. A line or two is enough."
            className="glass-field rounded-xl px-4 py-3 text-[16px] outline-none"
          />
          <button
            type="button"
            disabled={text.trim().length < 3 || add.isPending}
            onClick={() => add.mutate()}
            className="btn-dark h-11 cursor-pointer self-start rounded-full px-6 text-[15px] font-semibold disabled:opacity-40"
          >
            {add.isPending ? "Saving..." : "Add to memory"}
          </button>
        </div>
        {stories.length === 0 ? (
          <p className="text-[15px] text-[#6E6E73]">
            Nothing yet. Your call with Charvi and your answers to her questions land here.
          </p>
        ) : (
          <ul className="glass rounded-[24px] px-6 py-1">
            {stories.map((st, i) => (
              <li
                key={st.id}
                className={`flex items-start gap-4 py-4 ${i < stories.length - 1 ? "border-b border-black/[0.08]" : ""}`}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[13px] font-medium text-[#6E6E73]">
                    {KIND_LABELS[st.kind] ?? "Story"}
                    {st.source === "call"
                      ? " · from your call"
                      : st.source === "question"
                        ? " · you answered"
                        : " · you added"}
                  </span>
                  <span className="text-[17px] leading-snug">{st.text}</span>
                </div>
                <RemoveButton busy={delStory.isPending} onClick={() => delStory.mutate(st.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="heading-2">What I&apos;ve learned</h2>
          <p className="text-[15px] text-[#6E6E73]">
            What you post, skip and change shapes next week. Remove anything you don&apos;t want me
            to use.
          </p>
        </div>
        {memory.length === 0 ? (
          <p className="text-[15px] text-[#6E6E73]">
            Nothing yet. Post, skip or edit something and I&apos;ll remember it.
          </p>
        ) : (
          <ol className="flex flex-col">
            {memory.map((m, i) => (
              <li key={m.id} className="relative flex gap-4 pb-6 pl-1">
                {i < memory.length - 1 && (
                  <span className="absolute left-[7px] top-4 h-full w-px bg-black/15" />
                )}
                <span className="mt-1.5 h-3 w-3 flex-none rounded-full bg-[#48484A]" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[13px] text-[#6E6E73]">
                    {m.created_at ? format(new Date(m.created_at), "d MMM") : ""}
                  </span>
                  <span className="text-[17px] leading-snug">{m.text}</span>
                </div>
                <RemoveButton busy={delMemory.isPending} onClick={() => delMemory.mutate(m.id)} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function AccountTab({
  email,
  triesLeft,
  accounts,
}: {
  email: string;
  triesLeft: number;
  accounts: Array<{ platform: string; handle: string; is_role_model: boolean }>;
}) {
  const { signOut } = useAuthSession();
  const fn = useServerFn(deleteMyData);
  const again = useServerFn(talkAgain);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [confirmCall, setConfirmCall] = useState(false);
  const callAgain = useMutation({
    mutationFn: () => again(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["app-state"] });
      await navigate({ to: "/call" });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: () => fn(),
    onSuccess: async () => {
      await supabase.auth.signOut();
      window.location.href = "/";
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="glass flex items-center justify-between gap-4 rounded-[24px] px-7 py-5">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-medium text-[#6E6E73]">Signed in as</span>
          <span className="text-[17px]">{email}</span>
        </div>
        <LightButton className="h-10 px-5 text-[15px]" onClick={() => void signOut()}>
          Log out
        </LightButton>
      </div>
      <div className="glass flex flex-col gap-3 rounded-[24px] px-7 py-6">
        <span className="heading-2">Your profiles</span>
        <div className="flex flex-col gap-1 text-[15px] text-[#3A3A3C]">
          {accounts.map((a) => (
            <span key={a.platform + a.handle} className="break-all">
              <b className="font-medium capitalize">{a.platform}</b>
              {a.is_role_model ? " (someone you look up to)" : ""}: {a.handle}
            </span>
          ))}
        </div>
        <Link
          to="/profiles"
          search={{ edit: true }}
          className="glass inline-flex h-10 items-center self-start rounded-full px-5 text-[15px] font-medium"
        >
          Change profiles
        </Link>
      </div>
      <div className="glass flex flex-col gap-3 rounded-[24px] px-7 py-6">
        <span className="heading-2">Talk to Charvi again</span>
        <p className="text-[15px] leading-relaxed text-[#6E6E73]">
          {triesLeft > 0
            ? `If your first call was cut short or things have changed, you can talk again. You have ${triesLeft} of 3 calls left. Your posts and memory are kept, and you can update your gap after.`
            : "You've used all 3 calls in this beta. To talk again, reach out to Jake at jakestevemartin@gmail.com."}
        </p>
        {triesLeft > 0 &&
          (confirmCall ? (
            <div className="flex flex-wrap gap-2">
              <LightButton
                className="h-10 px-5 text-[15px] font-semibold"
                disabled={callAgain.isPending}
                onClick={() => callAgain.mutate()}
              >
                {callAgain.isPending ? "Getting ready..." : "Yes, start a new call"}
              </LightButton>
              <LightButton className="h-10 px-5 text-[15px]" onClick={() => setConfirmCall(false)}>
                Cancel
              </LightButton>
            </div>
          ) : (
            <LightButton
              className="h-10 self-start px-5 text-[15px]"
              onClick={() => setConfirmCall(true)}
            >
              Talk to Charvi again
            </LightButton>
          ))}
      </div>
      <div className="glass flex flex-col gap-3 rounded-[24px] px-7 py-6">
        <span className="heading-2">Delete my data</span>
        <p className="text-[15px] leading-relaxed text-[#6E6E73]">
          This permanently deletes your profiles, your conversation with Charvi, your brand gap,
          your plans and everything in memory, then closes your account. This can&apos;t be undone.
        </p>
        {confirm ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={del.isPending}
              onClick={() => del.mutate()}
              className="h-11 cursor-pointer rounded-full bg-destructive px-6 text-[15px] font-semibold text-white disabled:opacity-50"
            >
              {del.isPending ? "Deleting..." : "Yes, delete everything"}
            </button>
            <button
              type="button"
              className="cursor-pointer text-[15px]"
              onClick={() => setConfirm(false)}
            >
              Keep my data
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className="glass h-11 cursor-pointer self-start rounded-full px-5 text-[15px] font-medium"
          >
            Delete my data
          </button>
        )}
      </div>
    </div>
  );
}
