import { Link, createFileRoute } from "@tanstack/react-router";

import { BrandLogo, Page } from "@/components/brand/shell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy | Brand Mirror" },
      { name: "description", content: "What Brand Mirror collects, why, and how to delete it." },
    ],
  }),
  component: PrivacyPage,
});

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: "What we collect",
    body: [
      "Your email address, so you can sign in with a one-time code.",
      "The public profiles you add (Instagram, LinkedIn, YouTube) and the public posts on them, plus the public posts of anyone you tell us you look up to and of a few people in your space.",
      "Your call with Charvi. The call is recorded and turned into a transcript and a short summary.",
      "What Charvi writes for you (your brand gap and posts), the stories you add, and what you mark as posted or skipped.",
      "How you use the app (pages opened and buttons pressed), and any feedback you send.",
    ],
  },
  {
    title: "Why",
    body: [
      "Only to build your brand gap and your posts, to remember what works for you, and to improve Brand Mirror during this beta. We never sell your data and never use it for ads.",
    ],
  },
  {
    title: "Who helps us run it",
    body: [
      "ElevenLabs runs the voice call and stores its recording and transcript.",
      "Anthropic (Claude) reads your call and posts to write your gap and posts.",
      "Apify reads public social media profiles for us.",
      "Lovable Cloud (Supabase) stores your account and everything Charvi saves.",
    ],
  },
  {
    title: "Who can see it",
    body: [
      "Only you. Every part of your data is locked to your account. Jake, who runs this beta, can see sign-ups and how the app is used, to fix problems and improve it.",
    ],
  },
  {
    title: "Keeping and deleting it",
    body: [
      "We keep your data until you delete it. Go to your account page and choose Delete my data. That removes your profiles, your call and its recording, your gap, your posts and your memory, and closes your account.",
    ],
  },
  {
    title: "Questions",
    body: ["Write to Jake at jakestevemartin@gmail.com."],
  },
];

function PrivacyPage() {
  return (
    <Page className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between">
        <Link to="/">
          <BrandLogo />
        </Link>
      </header>
      <main className="mx-auto mt-12 flex w-full max-w-[720px] flex-col gap-6">
        <h1 className="heading-1">Privacy</h1>
        <p className="text-[17px] leading-relaxed text-muted-foreground">
          Brand Mirror is a free beta. Here is what we collect, why, and how to delete it, in plain
          words.
        </p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="glass flex flex-col gap-3 rounded-[24px] px-7 py-6">
            <h2 className="heading-2">{s.title}</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-[16px] leading-relaxed text-[#3A3A3C]">
              {s.body.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </section>
        ))}
        <span className="text-[13px] text-muted-foreground">Last updated 12 December 2026.</span>
      </main>
    </Page>
  );
}
