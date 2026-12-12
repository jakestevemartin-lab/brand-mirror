import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format, formatDistanceToNow } from "date-fns";

import { Page } from "@/components/brand/shell";
import { getAdminReport, type AdminReport } from "@/lib/admin.functions";

// Unlisted admin page. The server only answers for the admin email; everyone else sees "not found".
export const Route = createFileRoute("/_authenticated/hq-7750f07cb2")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Brand Mirror" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminPage,
});

const ACTION_LABELS: Record<string, string> = {
  copy: "Copied text",
  call_click: "Pressed Start talking",
  call_connected: "Call connected",
  call_failed: "Call failed to connect",
  call_short: "Call too short",
  regenerate: "New idea for a post",
  mark_posted: "Marked posted",
  mark_skipped: "Skipped a post",
  answer_story: "Answered Charvi's question",
  edit_line: "Edited a brand line",
  add_story: "Added to memory",
  remove_memory: "Removed a memory",
  new_week: "Asked for a new week",
};

function when(iso: string | null) {
  if (!iso) return "–";
  return formatDistanceToNow(new Date(iso), { addSuffix: true });
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="glass flex flex-col gap-4 rounded-[24px] p-6">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function CountList({ items }: { items: Array<{ label: string; count: number }> }) {
  if (!items.length) return <p className="text-[14px] text-[#6E6E73]">Nothing yet.</p>;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <ul className="flex flex-col gap-2.5">
      {items.slice(0, 12).map((i) => (
        <li key={i.label} className="flex flex-col gap-1">
          <div className="flex justify-between gap-3 text-[14px]">
            <span className="truncate">{i.label}</span>
            <span className="tabular-nums text-[#6E6E73]">{i.count}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/[0.07]">
            <div
              className="h-full rounded-full bg-[#48484A]"
              style={{ width: `${(i.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function AdminPage() {
  const fn = useServerFn(getAdminReport);
  const q = useQuery({
    queryKey: ["admin-report"],
    queryFn: () => fn(),
    refetchInterval: 30000,
    retry: false,
  });

  if (q.isError)
    return (
      <Page className="flex min-h-screen items-center justify-center">
        <p className="text-[17px] text-[#6E6E73]">Page not found.</p>
      </Page>
    );
  if (!q.data)
    return (
      <Page className="flex min-h-screen items-center justify-center">
        <p className="text-[15px] text-[#6E6E73]">Loading…</p>
      </Page>
    );

  const r: AdminReport = q.data;
  const top = r.funnel[0]?.count || 1;

  return (
    <Page>
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6">
        <header className="flex flex-wrap items-end justify-between gap-3 pt-4">
          <div>
            <span className="label-caps">Beta dashboard</span>
            <h1 className="serif text-[52px] leading-none">How the beta is going</h1>
          </div>
          <span className="text-[13px] text-[#6E6E73]">
            Updated {format(new Date(r.generatedAt), "h:mm a")} · refreshes every 30s
          </span>
        </header>

        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <Card title="Where people get to">
            <ul className="flex flex-col gap-3">
              {r.funnel.map((f, i) => {
                const prev = i ? r.funnel[i - 1]!.count : f.count;
                const drop = prev ? Math.round(((prev - f.count) / prev) * 100) : 0;
                return (
                  <li key={f.step} className="flex items-center gap-4">
                    <span className="w-32 shrink-0 text-[14px]">{f.step}</span>
                    <div className="h-7 flex-1 overflow-hidden rounded-lg bg-black/[0.06]">
                      <div
                        className="flex h-full items-center rounded-lg bg-[#48484A] px-2 text-[13px] font-medium text-white"
                        style={{ width: `${Math.max(6, (f.count / top) * 100)}%` }}
                      >
                        {f.count}
                      </div>
                    </div>
                    <span className="w-20 shrink-0 text-right text-[13px] text-[#6E6E73]">
                      {i && drop > 0 ? `−${drop}%` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Beta spots">
            <div className="flex flex-col gap-4">
              <div>
                <div className="serif text-[44px] leading-none">
                  {r.calls.seatsTaken}
                  <span className="text-[22px] text-[#6E6E73]">/{r.calls.seats} taken</span>
                </div>
                <p className="mt-1 text-[14px] text-[#6E6E73]">
                  A spot is taken once someone&apos;s call with Charvi connects. After{" "}
                  {r.calls.seats}, new people are asked to email you.
                </p>
              </div>
              <div>
                <div className="serif text-[44px] leading-none">
                  {r.calls.total}
                  <span className="text-[22px] text-[#6E6E73]"> calls</span>
                </div>
                <p className="mt-1 text-[14px] text-[#6E6E73]">
                  {r.calls.today} today. Retries included. Safety stop at {r.calls.budgetCalls}.
                </p>
              </div>
              {r.calls.failedToday > 0 && (
                <p className="rounded-xl bg-black/[0.06] px-3 py-2 text-[14px]">
                  {r.calls.failedToday} calls failed to connect today. Check ElevenLabs credits.
                </p>
              )}
            </div>
          </Card>
        </div>

        <Card title={`People (${r.users.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[14px]">
              <thead className="text-[12px] uppercase tracking-wide text-[#6E6E73]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Email</th>
                  <th className="py-2 pr-4 font-medium">Reached</th>
                  <th className="py-2 pr-4 font-medium">Platforms</th>
                  <th className="py-2 pr-4 font-medium">Gap</th>
                  <th className="py-2 pr-4 font-medium">Posts</th>
                  <th className="py-2 pr-4 font-medium">Stories</th>
                  <th className="py-2 pr-4 font-medium">Actions</th>
                  <th className="py-2 pr-4 font-medium">Joined</th>
                  <th className="py-2 font-medium">Last active</th>
                </tr>
              </thead>
              <tbody>
                {r.users.map((u) => (
                  <tr key={u.email + u.joined} className="border-t border-black/[0.07]">
                    <td className="py-2.5 pr-4">
                      {u.email}
                      {u.feedback > 0 && (
                        <span className="ml-2 rounded-full bg-black/[0.07] px-2 py-0.5 text-[12px]">
                          {u.feedback} feedback
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4">
                      {u.stage}
                      {!u.callDone && u.callTries > 0 && (
                        <span className="text-[#6E6E73]"> · {u.callTries} tries</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 capitalize">{u.platforms.join(", ") || "–"}</td>
                    <td className="py-2.5 pr-4">
                      {u.verdict
                        ? `${u.verdict}${u.score !== null ? ` · ${u.score}/30` : ""}`
                        : "–"}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums">
                      {u.posted + u.skipped + u.ready
                        ? `${u.posted} posted · ${u.skipped} skipped`
                        : "–"}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums">{u.stories || "–"}</td>
                    <td className="py-2.5 pr-4 tabular-nums">{u.actions || "–"}</td>
                    <td className="py-2.5 pr-4 text-[#6E6E73]">{when(u.joined)}</td>
                    <td className="py-2.5 text-[#6E6E73]">{when(u.lastActive)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid gap-6 md:grid-cols-3">
          <Card title="What people do">
            <CountList
              items={r.topActions.map((a) => ({
                label: ACTION_LABELS[a.name] ?? a.name,
                count: a.count,
              }))}
            />
          </Card>
          <Card title="Pages they open">
            <CountList items={r.pages.map((p) => ({ label: p.page, count: p.count }))} />
          </Card>
          <Card title="What they copy">
            <CountList items={r.copies.map((c) => ({ label: c.what, count: c.count }))} />
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title={`Feedback (${r.feedback.length})`}>
            {r.feedback.length === 0 ? (
              <p className="text-[14px] text-[#6E6E73]">No feedback yet.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {r.feedback.map((f) => (
                  <li key={f.at + f.email} className="flex flex-col gap-1">
                    <span className="text-[13px] text-[#6E6E73]">
                      {f.email} · {f.page ?? ""} · {when(f.at)}
                    </span>
                    <p className="text-[15px] leading-snug">{f.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Latest activity">
            {r.recent.length === 0 ? (
              <p className="text-[14px] text-[#6E6E73]">Nothing yet.</p>
            ) : (
              <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-2">
                {r.recent.map((e, i) => (
                  <li key={i} className="flex justify-between gap-3 text-[14px]">
                    <span className="truncate">
                      <span className="text-[#6E6E73]">{e.email}</span>{" "}
                      {e.name === "page_view"
                        ? `opened ${e.detail}`
                        : (ACTION_LABELS[e.name] ?? e.name) + (e.detail ? ` (${e.detail})` : "")}
                    </span>
                    <span className="shrink-0 text-[#6E6E73]">{when(e.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
