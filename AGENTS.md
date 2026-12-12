<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Architecture

- Keep remote MCP tools read-only under `src/lib/mcp`, verified with OAuth client claims and caller-scoped RLS, so external assistants cannot bypass account boundaries.
- Register browser-local tools in their owning screen with `useWebMCP` and static telemetry names, so tools only read the active view and unregister on unmount.
- Canonicalize sign-in return paths once with `oauthReturnPath` and preserve them through email-code signup and sign-in, so consent resumes without open redirects.

- Protect signed-in routes under `src/routes/_authenticated/` with `ssr: false` redirecting to `/sign-in`, because browser sessions live in local storage and server-side checks loop on reload.
- Provision `public.profiles` rows via the `auth.users` insert trigger with per-user RLS; revoke direct execution of `handle_new_user()` from PUBLIC, anon, and authenticated so signup provisioning cannot be called directly by app users.
- Reference `public.profiles(id) ON DELETE CASCADE` for application ownership, so account deletion cascades through profiles without application foreign keys into the managed auth schema.
- Keep database contract checks in `src/test/database-schema.sql` and execute them against the database; every returned `passed` value must be true.
- Keep product analytics events insert-only for authenticated owners, with no anonymous access and full service-role access; test them separately from CRUD-owned tables to preserve their stricter access contract.
