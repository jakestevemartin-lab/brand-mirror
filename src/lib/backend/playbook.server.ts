/* eslint-disable @typescript-eslint/no-explicit-any -- scraped JSON is untyped */
// Charvi's playbook: the strategy knowledge every prompt draws on, plus the numbers we
// compute in code (never by the model). Server only.

export const PLATFORM_RULES = `PLATFORM STANDARDS (what good looks like)
LinkedIn: the first 2 lines decide everything (about 210 characters before "see more"). Short lines, white space, one idea per post. Text posts and document carousels beat links. Personal proof (a number, a client moment, a mistake) beats general advice. End with a real question, not "thoughts?". 3 to 5 posts a week is the strong range. No more than 3 hashtags.
Instagram: the hook is the first frame and first line of the caption. Carousels win saves and shares (7 to 10 slides, one idea per slide, a clear last slide). Reels win reach: say the point in the first 3 seconds, on-screen text, under 45 seconds. Captions carry the point of view; the visual carries attention. 3 to 5 posts a week.
YouTube: titles promise one specific outcome. Shorts under 60 seconds, payoff in the first 3 seconds. Long videos need a clear arc and a strong thumbnail idea. 1 long video or 3 Shorts a week is a strong pace for a founder.`;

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
      mix: "3 posts proven for their lane (standard), 1 built on a story from their story bank, 1 'your take' response to a peer post if a good one exists (otherwise a stance post)",
    };
  if (weeksBefore < 4 || postedCount < 8)
    return {
      key: "early",
      mix: "2 standard posts, 2 story posts from their story bank, 1 'your take' or stance post. Lean into what they posted, avoid what they skipped",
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
