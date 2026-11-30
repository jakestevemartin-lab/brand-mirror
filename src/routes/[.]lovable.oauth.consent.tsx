import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/brand/shell";
import { brandHead } from "@/lib/route-metadata";

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  head: () => brandHead("Connect an assistant", "Choose whether an assistant can read your saved Brand Mirror data as you."),
  validateSearch: (s: Record<string, unknown>) => ({ authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "" }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("This connection request is missing or expired. Start again from your assistant.");
    const { data, error } = await supabase.auth.getSession();
    if (error) throw new Error("Could not check your account. Please try again.");
    if (!data.session) throw redirect({ to: "/sign-in", search: { next: location.pathname + location.searchStr + location.hash } });
    return { email: data.session.user.email ?? "Your account" };
  },
  loaderDeps: ({ search }) => ({ authorizationId: search.authorization_id }),
  loader: async ({ deps }) => {
    const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(deps.authorizationId);
    if (error || !data) throw new Error("This connection request could not be loaded. It may have expired. Start again from your assistant.");
    if ("redirect_url" in data && data.redirect_url) throw redirect({ href: data.redirect_url });
    return data;
  },
  component: Consent,
  errorComponent: ({ error }) => <Page><main className="mx-auto max-w-lg py-24"><h1 className="serif text-4xl">Connection unavailable</h1><p role="alert" className="mt-5 text-muted-foreground">{error instanceof Error ? error.message : "Could not load this connection request."}</p></main></Page>,
});

function Consent() {
  const details = Route.useLoaderData();
  const { email } = Route.useRouteContext();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!("client" in details)) return <Page><p role="status">Returning to your assistant...</p></Page>;
  const client = details.client.name || "Your assistant";
  const scopes = details.scope.split(" ").filter(Boolean);

  async function decide(approve: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = approve
        ? await supabase.auth.oauth.approveAuthorization(authorization_id)
        : await supabase.auth.oauth.denyAuthorization(authorization_id);
      if (result.error) throw result.error;
      const target = result.data?.redirect_url;
      if (!target) throw new Error("No return address was received.");
      window.location.assign(target);
    } catch {
      setError("Your choice could not be saved. Please try again.");
      setBusy(false);
    }
  }

  return <Page><main className="mx-auto max-w-lg py-16">
    <img src="/charvi.webp" alt="Charvi" className="mb-6 h-16 w-16 rounded-full object-cover" />
    <h1 className="serif text-4xl leading-tight">Connect {client} to Brand Mirror</h1>
    <p className="mt-4 break-words text-muted-foreground">Signed in as {email}</p>
    <p className="mt-5">This lets {client} read your saved brand, brand gap, weekly drafts and memories as you.</p>
    <p className="mt-3 break-all text-sm text-muted-foreground">Returns to: {details.redirect_uri}</p>
    <ul className="mt-5 space-y-2 text-sm">{scopes.map(scope => <li key={scope}>{scope === "openid" || scope === "profile" ? "Share your basic profile" : scope === "email" ? "Share your email address" : `Additional permission requested: ${scope}`}</li>)}</ul>
    <p className="mt-5 text-sm text-muted-foreground">Your app permissions still apply. This cannot post, send, change or delete your data.</p>
    {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
    <div className="mt-7 flex flex-wrap gap-3"><Button disabled={busy} onClick={() => void decide(true)}>Approve connection</Button><Button variant="outline" disabled={busy} onClick={() => void decide(false)}>Cancel connection</Button></div>
  </main></Page>;
}