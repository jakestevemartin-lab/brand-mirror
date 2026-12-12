/* eslint-disable @typescript-eslint/no-explicit-any -- scraped JSON is untyped */
// Charvi's playbook: the strategy knowledge every prompt draws on, plus the numbers we
// compute in code (never by the model). Server only.

export const PLATFORM_RULES = `PLATFORM STANDARDS (what good looks like)
LinkedIn: the first 2 lines decide everything (about 210 characters before "see more"). Short lines, white space, one idea per post. Personal proof (a number, a client moment, a mistake) beats general advice. End with a real question, not "thoughts?". 3 to 5 posts a week is the strong range. No more than 3 hashtags. Never put a link in the post body.
Instagram: the hook is the first frame and the first line of the caption. Carousels win saves and shares (7 to 10 slides, one idea per slide, a clear last slide). Reels win reach: say the point in the first 3 seconds, on-screen text, under 45 seconds. Captions carry the point of view; the visual carries attention. 3 to 5 posts a week.
YouTube: Shorts under 60 seconds with the payoff in the first 3 seconds. Titles promise one specific outcome.`;

/** The formats that work on each platform. Anything else is not allowed. */
export const FORMATS: Record<string, string[]> = {
  linkedin: ["Text post", "Text + image", "Document carousel", "Video"],
  instagram: ["Carousel", "Reel", "Faceless reel", "Image"],
  youtube: ["Short", "Faceless short"],
};

export const DEFAULT_FORMAT: Record<string, string> = {
  linkedin: "Text post",
  instagram: "Carousel",
  youtube: "Short",
};

/** Snaps whatever the model wrote to an allowed format for that platform. */
export function normalizeFormat(platform: string, format: string, onCamera: boolean) {
  const allowed = FORMATS[platform] ?? FORMATS["instagram"]!;
  const f = format.toLowerCase();
  let pick =
    allowed.find((a) => a.toLowerCase() === f) ??
    (f.includes("faceless")
      ? allowed.find((a) => a.toLowerCase().includes("faceless"))
      : undefined) ??
    (f.includes("document") || f.includes("pdf")
      ? allowed.find((a) => a.includes("Document"))
      : undefined) ??
    (f.includes("carousel")
      ? allowed.find((a) => a.toLowerCase().includes("carousel"))
      : undefined) ??
    (f.includes("reel") || f.includes("video") || f.includes("short")
      ? allowed.find((a) => /reel|video|short/i.test(a) && !/faceless/i.test(a))
      : undefined) ??
    (f.includes("image") || f.includes("photo") || f.includes("quote")
      ? allowed.find((a) => a.includes("mage"))
      : undefined) ??
    DEFAULT_FORMAT[platform] ??
    "Carousel";
  // Camera-shy founders never get a format that needs their face.
  if (!onCamera && /^(reel|video|short)$/i.test(pick)) {
    pick =
      allowed.find((a) => /faceless/i.test(a)) ?? (platform === "linkedin" ? "Text post" : pick);
  }
  return pick;
}

export function formatRules(onCamera: boolean) {
  return `FORMATS THAT WORK, BY PLATFORM (use only these exact format names)
LinkedIn: "Text post" is the core of LinkedIn and should be most of their LinkedIn posts. "Text + image" when one picture adds proof (a screenshot, a real photo, a simple chart). "Document carousel" (a PDF of slides) for frameworks, steps and lessons. "Video" only rarely${onCamera ? "" : ", and never for this founder"}. Never link posts, never polls.
Instagram: text-only posts do not work here, never use them. "Carousel" for teaching and stories (gets saves and shares). ${onCamera ? '"Reel" (them talking to camera) for reach and trust. ' : ""}"Faceless reel" (voiceover or on-screen text over footage, no face) for reach${onCamera ? " when a talking reel does not fit" : ", because this founder does not want to be on camera"}. "Image" only for a single strong quote, announcement or real photo.
YouTube: ${onCamera ? '"Short" (them talking) or ' : ""}"Faceless short".

DEFAULT WEEKLY MIX (5 posts total). Split the 5 posts across their platforms, giving the most to the platform that matters most for their goal.
- An Instagram-led week: 2 carousels, 2 ${onCamera ? "reels (one can be faceless)" : "faceless reels"}, 1 image.
- A LinkedIn-led week: 3 text posts, 1 document carousel, 1 text + image.
- Both: lean to the main platform, for example Instagram 3 (carousel, ${onCamera ? "reel" : "faceless reel"}, carousel or image) and LinkedIn 2 (text posts).
- YouTube only when they use it: 1 to 2 shorts in place of reels.
Then adjust with evidence: if their own numbers or the niche standard show a format clearly working better for them, use more of it; if a format keeps flopping or they keep skipping it, use less.

WHAT EACH FORMAT MUST INCLUDE (in "details")
- Carousel and Document carousel: "slides", 7 to 10 slides, each {"title": "short headline", "body": "one or two short lines"}. Slide 1 is the hook, the last slide is the takeaway or call to action. Plus image_prompt describing one consistent visual style for every slide (colours, layout, type), with the aspect ratio (4:5 for Instagram, 1:1 for a LinkedIn document).
- Image and Text + image: image_prompt for one image with the aspect ratio (4:5 Instagram, 1.91:1 or 1:1 LinkedIn). If a real photo or screenshot of theirs would be stronger, say that in "details.photo_idea" instead of an AI prompt.
- Reel, Short and Video: reel_script (spoken words, with speaker labels), plus "details.shots" (4 to 7 simple shots, for example "close-up, talking to camera, kitchen window light"), "details.on_screen_text" (the text that appears, in order) and "details.cover" (cover frame and title). Under 45 seconds.
- Faceless reel and Faceless short: reel_script as a voiceover, "details.shots" as footage ideas they can film with a phone or find as stock (hands, desk, screen recording, city), "details.on_screen_text" and "details.cover". No face.
- Text post: the caption is the post. No image prompt.`;
}

export const STANCE_RULES = `STANCE AND REPETITION
A founder brand is one core stance said many ways. People need to hear it many times before they link it to the person. About 1 in 3 posts should state the core stance outright; the rest should prove it with stories, data and examples. Never drift into topics that do not tie back to the stance or a pillar.
Content pillars: 3 pillars, usually expertise (what you know), point of view (what you believe), proof (what you have done). A good default mix is 40% expertise, 30% point of view, 30% proof, adjusted to the founder.`;

export const RESPONSE_PLAYS = `THE 8 PLAYS (ways to take a stand, including responding to someone else's post)
1. agree_extend: agree, then add what they missed.
2. disagree: respectful disagreement, with a reason and evidence.
3. reframe: same facts, a different lens.
4. so_what: what it means for your audience specifically.
5. proof: your own experience that confirms or breaks the idea. Needs a real story or number.
6. steelman: state the other side fairly, then say where you land.
7. zoom: zoom in to one concrete case, or out to the bigger pattern.
8. translate: make an idea from another field useful for your audience.
Rules when responding to someone: credit them by name, attack ideas never people, only take stances the founder truly holds, respond within 24 to 48 hours of their post, and always tie back to the founder's own stance. About 1 in 5 posts can be a response.`;

export const CRAFT_RULES = `HOOKS AND FRAMEWORKS
Hook angles: a bold claim, a specific number, a mistake, a contrarian take, a question the reader is already asking, a before and after.
Frameworks: PAS (problem, agitate, solution), AIDA (attention, interest, desire, action), BAB (before, after, bridge), STAR (situation, task, action, result) for stories, SLAY (story, lesson, actionable, you) for teaching posts. Pick the one that fits the post, do not force one.
Every post: one idea, one clear point of view, a hook in the first line, and a natural ending (a question, a takeaway or a soft call to action). Never invent facts, numbers, clients or stories. If a post needs a story the founder has not given, write it without the story and set story_question.`;

export const AUDIT_LENSES = `THE 6-LENS AUDIT (score each 1 to 5, with evidence from their real posts)
positioning: is it clear what they stand for and for whom?
messaging: do posts repeat one core message or scatter?
voice: does it sound like the person in the call, or generic?
audience: are posts written for the audience they want to reach?
differentiation: could a peer in their lane have posted the same thing?
format: are they using the formats that work on each platform, at a steady pace?`;

/** Which stage of the plan the founder is in, from how much they have used it. */
export function stageFor(weeksBefore: number, postedCount: number) {
  if (weeksBefore === 0)
    return {
      key: "week1",
      mix: "mostly posts on current conversations and proven ideas in their lane, at least 1 'your take' on a post by someone they look up to or a peer (credit them), at most 1 post using a story from their story bank",
    };
  if (weeksBefore < 4 || postedCount < 8)
    return {
      key: "early",
      mix: "mostly posts on current conversations and their field's debates, 1 or 2 'your take' posts on peers or people they look up to, at most 1 story post. Lean into what they posted, avoid what they skipped",
    };
  return {
    key: "steady",
    mix: "about 70% formats and angles that already worked for them (posted, not skipped), about 30% experiments: a new format or play they have not tried",
  };
}

type Num = number | undefined;
const n = (v: Num) => (typeof v === "number" && isFinite(v) ? v : 0);

/** Per-post log with engagement rate, plus cadence and format split. Done in code, not by the model. */
export function postLog(scrapes: Array<{ platform: string; raw: any }>) {
  const rows: Array<{
    platform: string;
    format: string;
    text: string;
    date?: string | undefined;
    likes: number;
    comments: number;
    views?: number | undefined;
    er?: number | undefined;
  }> = [];
  for (const s of scrapes) {
    const raw = (s.raw as any[]) ?? [];
    if (s.platform === "instagram") {
      const prof = raw[0] ?? {};
      const followers = n(prof.followers);
      for (const p of prof.posts ?? []) {
        const likes = n(p.likes);
        const comments = n(p.comments);
        rows.push({
          platform: "instagram",
          format: String(p.type ?? "Post"),
          text: String(p.caption ?? "").slice(0, 120),
          date: p.date,
          likes,
          comments,
          views: p.views,
          er: followers ? (likes + comments) / followers : undefined,
        });
      }
    } else if (s.platform === "linkedin") {
      for (const p of raw)
        rows.push({
          platform: "linkedin",
          format: String(p.type ?? "text"),
          text: String(p.text ?? "").slice(0, 120),
          date: typeof p.date === "string" ? p.date : undefined,
          likes: n(p.likes),
          comments: n(p.comments),
        });
    } else if (s.platform === "youtube") {
      const subs = n(raw[0]?.subscribers);
      for (const p of raw)
        rows.push({
          platform: "youtube",
          format: p.isShort ? "Short" : "Video",
          text: String(p.title ?? "").slice(0, 120),
          date: p.date,
          likes: n(p.likes),
          comments: 0,
          views: p.views,
          er: subs && p.views ? n(p.views) / subs : undefined,
        });
    }
  }

  const byPlatform: Record<string, any> = {};
  for (const platform of ["instagram", "linkedin", "youtube"]) {
    const list = rows.filter((r) => r.platform === platform);
    if (!list.length) continue;
    const dates = list
      .map((r) => (r.date ? Date.parse(r.date) : NaN))
      .filter((d) => !isNaN(d))
      .sort((a, b) => a - b);
    const spanWeeks =
      dates.length > 1
        ? Math.max(1, (dates[dates.length - 1]! - dates[0]!) / (7 * 864e5))
        : undefined;
    const formats: Record<string, number> = {};
    for (const r of list) formats[r.format] = (formats[r.format] ?? 0) + 1;
    const ers = list.map((r) => r.er).filter((x): x is number => typeof x === "number");
    const avgEr = ers.length ? ers.reduce((a, b) => a + b, 0) / ers.length : undefined;
    const avgEngagement = list.reduce((a, r) => a + r.likes + r.comments, 0) / list.length;
    const top = [...list]
      .sort((a, b) => (b.er ?? b.likes + b.comments) - (a.er ?? a.likes + a.comments))
      .slice(0, 3);
    byPlatform[platform] = {
      posts: list.length,
      postsPerWeek: spanWeeks ? +(list.length / spanWeeks).toFixed(1) : undefined,
      formats,
      avgEngagementRate: avgEr !== undefined ? `${(avgEr * 100).toFixed(2)}%` : undefined,
      avgEngagement: Math.round(avgEngagement),
      top: top.map((r) => ({
        format: r.format,
        text: r.text,
        engagement: r.likes + r.comments,
        er: r.er !== undefined ? `${(r.er * 100).toFixed(2)}%` : undefined,
      })),
    };
  }
  return { total: rows.length, byPlatform };
}

/** Peers' best recent posts, ranked by engagement per follower: the niche standard. */
export function nicheTopPosts(peersRaw: any[], limit = 6) {
  const posts: Array<{ by: string; followers: number; caption: string; type: string; er: number }> =
    [];
  for (const p of peersRaw) {
    const followers = n(p.followers);
    if (!followers) continue;
    for (const post of p.posts ?? []) {
      posts.push({
        by: String(p.username),
        followers,
        caption: String(post.caption ?? "").slice(0, 160),
        type: String(post.type ?? "Post"),
        er: (n(post.likes) + n(post.comments)) / followers,
      });
    }
  }
  return posts
    .sort((a, b) => b.er - a.er)
    .slice(0, limit)
    .map((p) => ({ ...p, er: `${(p.er * 100).toFixed(2)}%` }));
}

/** How many posts a week, from what they told Charvi they can manage. 3 to 7, default 5. */
export function postsPerWeek(capacity: unknown): number {
  const text = typeof capacity === "string" ? capacity.toLowerCase() : "";
  const words: Record<string, number> = {
    once: 1,
    twice: 2,
    thrice: 3,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    daily: 7,
    "every day": 7,
  };
  // Time spent ("15 minutes a day") is not a post count, so drop those numbers first.
  const cleaned = text.replace(
    /\d+\s*(?:-|to)?\s*\d*\s*(?:min|mins|minutes|hour|hours|hrs?)\b/g,
    " ",
  );
  let n: number | undefined;
  const m = cleaned.match(/(\d+)\s*(?:-|to)?\s*(\d+)?/);
  if (m) n = m[2] ? Math.round((Number(m[1]) + Number(m[2])) / 2) : Number(m[1]);
  if (!n || n > 30)
    for (const [w, v] of Object.entries(words))
      if (new RegExp(`\\b${w}\\b`).test(cleaned)) {
        n = v;
        break;
      }
  if (/month/.test(text) && n) n = Math.ceil(n / 4);
  if (!n || !Number.isFinite(n)) return 5;
  return Math.min(7, Math.max(3, n));
}

/** Spread the posts across the week so they never land on back-to-back days when avoidable. */
export function daysFor(n: number): string[] {
  const plans: Record<number, string[]> = {
    3: ["Mon", "Wed", "Fri"],
    4: ["Mon", "Tue", "Thu", "Fri"],
    5: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    6: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    7: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  };
  return plans[n] ?? plans[5]!;
}

export const CROSS_PLATFORM_RULES = `ONE IDEA, MANY SHAPES (how strong creators run several platforms)
Think hub and spokes, not separate plans per platform. Each week has 1 or 2 core ideas (the hubs). Most posts are spokes: the same idea rebuilt natively for a platform and format. A few posts can stand alone.
- Same idea, never the same post. Each version gets its own hook, its own format and its own caption written for that platform. Never copy text across platforms. A LinkedIn text post is not an Instagram caption.
- Good conversions: Instagram carousel to LinkedIn document carousel (new hook, more context); reel script to LinkedIn text post (the spoken story, written out); a LinkedIn text post's best line to an Instagram image or the first slide of a carousel; a story post to a faceless reel voiceover.
- Space versions of the same idea at least a day apart, and lead with the main platform.
- With only one platform, still build from 1 or 2 core ideas: give one idea 2 or 3 different angles and formats across the week (a story, a lesson, a how-to) so the message repeats without feeling repeated.
- Reuse winners: if an earlier post was posted, its idea can return with a fresh angle.
In "details", set "idea" to a 2 to 5 word name for the core idea (same name on every version of it) and, on a version adapted from an earlier post in the week, set "adapted_from" to that post's day, for example "Mon".`;

export const SOURCE_RULES = `WHERE POST IDEAS COME FROM
The call is for knowing the founder: their voice, stance, audience, goals, comfort and what they will never post. It is NOT a content source. Do not turn what they said on the call into posts, and do not quote the call back to them.
Build posts from the world of their field instead:
- Current conversations in their space (listed below with sources): give their point of view on what is happening now.
- Posts from people they look up to and people in their lane: agree and extend, disagree, or reframe, always crediting the person by name.
- The common mistakes, myths and debates in their field, seen through their stance.
- Frameworks and lessons from their expertise, explained for their audience.
- Themes that already worked in their own past posts, told again with a fresh angle.
At most 1 post a week may use a story from their story bank, and only as proof inside a bigger idea, never as the whole post.
Never invent facts, numbers or quotes. Any outside fact must come from the sources given. When a post is built on an outside source, put it in "details.source" as {"label": "short name of the source", "url": "the link"}.`;
