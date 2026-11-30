import { Link, createFileRoute } from "@tanstack/react-router";

import { CHARVI, Page } from "@/components/brand/shell";
import { useAuthSession } from "@/lib/auth-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Brand Mirror" },
      {
        name: "description",
        content:
          "Personal branding for founders. Talk to Charvi for 8 minutes and see what to post this week.",
      },
      { property: "og:title", content: "Brand Mirror" },
      {
        property: "og:description",
        content:
          "Personal branding for founders. Talk to Charvi for 8 minutes and see what to post this week.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user } = useAuthSession();
  const next = user ? "/gap" : "/sign-in";

  return (
    <Page className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between">
        <span className="text-[19px] font-semibold tracking-[-0.02em]">Brand Mirror</span>
        <Link to={next} className="glass rounded-full px-[18px] py-2.5 text-sm font-medium">
          {user ? "Open my brand" : "Log in"}
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col items-center justify-center gap-7 py-16 text-center">
        <img
          src={CHARVI}
          alt="Charvi, your AI brand strategist"
          className="h-[156px] w-[156px] rounded-full object-cover shadow-[0_20px_40px_-18px_rgba(0,0,0,0.35)]"
        />
        <h1 className="serif text-[64px] leading-[0.98] tracking-[-0.02em] sm:text-[88px]">
          Your story is your brand.
        </h1>
        <p className="max-w-[520px] text-xl leading-relaxed text-muted-foreground">
          I&apos;m Charvi, your AI brand strategist. Talk to me for 8 minutes and I&apos;ll show you
          how people see you, and what to post this week.
        </p>
        <Link
          to={next}
          className="btn-dark inline-flex h-14 items-center rounded-full px-10 text-[17px] font-semibold"
        >
          Get started
        </Link>
        <span className="text-sm text-muted-foreground">
          Personal branding for founders · Free to try · Delete your data anytime
        </span>
      </main>
    </Page>
  );
}
