import { Link, createFileRoute } from "@tanstack/react-router";

import { useAuthSession } from "@/lib/auth-context";

export const Route = createFileRoute("/_authenticated/profiles")({
  head: () => ({
    meta: [
      { title: "Profiles | Brand Mirror" },
      { name: "description", content: "Your Brand Mirror workspace." },
      { property: "og:title", content: "Profiles | Brand Mirror" },
      { property: "og:description", content: "Your Brand Mirror workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilesPage,
});

function ProfilesPage() {
  const { signOut } = useAuthSession();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6 sm:px-10 sm:py-8">
        <Link
          to="/"
          className="font-serif text-base font-medium tracking-[-0.01em] text-foreground transition-colors hover:text-accent-text"
        >
          Brand Mirror
        </Link>
        <button
          type="button"
          onClick={() => void signOut()}
          className="cursor-pointer text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Log out
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 pb-20 text-center" />
    </div>
  );
}