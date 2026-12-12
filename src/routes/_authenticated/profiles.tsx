import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { CHARVI, DarkButton, Page, useAppState } from "@/components/brand/shell";
import { saveAccounts } from "@/lib/app.functions";
import { brandHead } from "@/lib/route-metadata";

export const Route = createFileRoute("/_authenticated/profiles")({
  validateSearch: (s: Record<string, unknown>): { edit?: boolean } =>
    s["edit"] === true || s["edit"] === "true" ? { edit: true } : {},
  head: () =>
    brandHead("Where do you post?", "Choose the founder profiles you want to use in Brand Mirror."),
  component: ProfilesPage,
});

const FIELDS = [
  { id: "instagram", label: "Instagram", ph: "@yourhandle" },
  { id: "linkedin", label: "LinkedIn", ph: "linkedin.com/in/your-name" },
  { id: "youtube", label: "YouTube", ph: "youtube.com/@you" },
] as const;

function ProfilesPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const state = useAppState();
  const { edit } = Route.useSearch();
  const callDone = Boolean(state.data?.brand?.call_completed_at);
  const [values, setValues] = useState({ instagram: "", linkedin: "", youtube: "", roleModel: "" });
  const [showRole, setShowRole] = useState(false);
  const fn = useServerFn(saveAccounts);

  // Prefill from saved accounts.
  useEffect(() => {
    const acc = state.data?.accounts;
    if (!acc?.length) return;
    const pick = (p: string, rm: boolean) =>
      acc.find((a) => a.platform === p && a.is_role_model === rm)?.handle ?? "";
    setValues({
      instagram: pick("instagram", false),
      linkedin: pick("linkedin", false),
      youtube: pick("youtube", false),
      roleModel: pick("instagram", true),
    });
    if (pick("instagram", true)) setShowRole(true);
  }, [state.data?.accounts]);

  // Once the call is done, this page is only for changing profiles.
  useEffect(() => {
    if (callDone && !edit) void navigate({ to: "/gap", replace: true });
  }, [callDone, edit, navigate]);

  const m = useMutation({
    mutationFn: () => fn({ data: values }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["app-state"] });
      await navigate({ to: callDone ? "/gap" : "/call" });
    },
  });

  const hasOne = Boolean(
    values.instagram.trim() || values.linkedin.trim() || values.youtube.trim(),
  );

  return (
    <Page className="flex min-h-screen items-start justify-center pt-16">
      <form
        className="glass flex w-full max-w-[560px] flex-col gap-6 rounded-[36px] p-8 sm:p-12"
        onSubmit={(e) => {
          e.preventDefault();
          if (hasOne) m.mutate();
        }}
      >
        <div className="flex items-start gap-3">
          <img src={CHARVI} alt="" className="h-11 w-11 flex-none rounded-full object-cover" />
          <p className="glass rounded-[4px_16px_16px_16px] px-4 py-3 text-[15px] leading-snug">
            {callDone
              ? "Change anything here and I'll read your profiles again. Then update your gap."
              : "Where do you post? I'll read your public posts while we talk."}
          </p>
        </div>
        <h1 className="heading-1">{callDone ? "Your profiles" : "Where do you post?"}</h1>

        <div className="flex flex-col gap-4">
          {FIELDS.map((f) => (
            <label key={f.id} className="flex flex-col gap-2">
              <span className="text-sm font-medium">{f.label}</span>
              <input
                value={values[f.id]}
                onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                placeholder={f.ph}
                className="glass-field h-[54px] rounded-2xl px-4 text-base outline-none focus:ring-2 focus:ring-[#8D919C]/40"
              />
            </label>
          ))}
          <span className="text-[13px] text-muted-foreground">
            Add at least one. Your profile needs to be public so I can read it.
          </span>
        </div>

        {showRole ? (
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium">
              Someone whose content you admire (Instagram or LinkedIn)
            </span>
            <input
              value={values.roleModel}
              onChange={(e) => setValues((v) => ({ ...v, roleModel: e.target.value }))}
              placeholder="@handle or linkedin.com/in/name"
              className="glass-field h-[54px] rounded-2xl px-4 text-base outline-none"
            />
            <span className="text-[13px] text-muted-foreground">
              Anyone whose content you&apos;d love to make. I&apos;ll study their posts so you can
              learn from them and respond to them in your own voice.
            </span>
          </label>
        ) : (
          <button
            type="button"
            onClick={() => setShowRole(true)}
            className="cursor-pointer self-start text-[15px] font-medium"
          >
            + Add someone you look up to (optional)
          </button>
        )}

        {m.error && <p className="text-sm text-destructive">{(m.error as Error).message}</p>}

        <DarkButton type="submit" disabled={!hasOne || m.isPending} className="mt-2 w-full">
          {m.isPending ? "Saving..." : callDone ? "Save and read again" : "Continue"}
        </DarkButton>
        {callDone && (
          <Link to="/gap" className="self-center text-[15px] text-muted-foreground">
            Cancel
          </Link>
        )}
      </form>
    </Page>
  );
}
