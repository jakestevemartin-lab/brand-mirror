import { Link, createFileRoute } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { useAuthSession } from "@/lib/auth-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Brand Mirror" },
      {
        name: "description",
        content: "Personal branding for founders. Talk to Charvi for 8 minutes and see what to post this week.",
      },
      { property: "og:title", content: "Brand Mirror" },
      {
        property: "og:description",
        content: "Personal branding for founders. Talk to Charvi for 8 minutes and see what to post this week.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, signOut } = useAuthSession();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6 sm:px-10 sm:py-8">
        <Link
          to="/"
          className="font-serif text-base font-medium tracking-[-0.01em] text-foreground transition-colors hover:text-accent-text"
        >
          Brand Mirror
        </Link>

        {user ? (
          <div className="flex items-center gap-5 text-sm font-medium">
            <Link
              to="/profiles"
              className="text-foreground transition-colors hover:text-accent-text"
            >
              Profiles
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
            >
              Log out
            </button>
          </div>
        ) : (
          <Link
            to="/sign-in"
            className="text-sm font-medium text-foreground transition-colors hover:text-accent-text"
          >
            Log in
          </Link>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 pb-20 pt-8 text-center">
        <div
          role="img"
          aria-label="Charvi avatar placeholder"
          className="mb-9 flex h-[156px] w-[156px] shrink-0 items-center justify-center rounded-full border border-border bg-accent-tint"
        >
          <span className="font-serif text-4xl font-medium text-accent-text">C</span>
        </div>

        <h1 className="font-serif text-4xl font-medium leading-[1.08] tracking-[-0.02em] text-foreground sm:text-5xl md:text-[56px]">
          Your story is your brand.
        </h1>

        <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
          I&apos;m Charvi. Talk to me for 8 minutes and I&apos;ll show you how people see you, and
          what to post this week.
        </p>

        <div className="mt-9">
          <Button asChild size="lg" className="min-w-[180px]">
            <Link to={user ? "/profiles" : "/sign-in"}>Get started</Link>
          </Button>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Personal branding for founders · Free to try · Delete your data anytime
        </p>
      </main>
    </div>
  );
}
