import { Outlet, createFileRoute, redirect, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import { FeedbackButton } from "@/components/brand/shell";
import { useTrack } from "@/lib/use-track";
import { ADMIN_PATH } from "@/lib/admin";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/sign-in" });
    }
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const track = useTrack();
  const isAdmin = path.startsWith(ADMIN_PATH);
  useEffect(() => {
    if (isAdmin) return;
    // Post ids are not needed for analytics; group them as one page.
    track("page_view", { page: path.startsWith("/post/") ? "/post" : path });
  }, [path, isAdmin, track]);
  return (
    <>
      <Outlet />
      {!isAdmin && !path.startsWith("/call") && <FeedbackButton />}
    </>
  );
}
