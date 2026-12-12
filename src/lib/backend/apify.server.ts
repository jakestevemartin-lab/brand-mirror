/* eslint-disable @typescript-eslint/no-explicit-any -- scraped and model JSON is untyped */
// Apify runs, server only. Runs are started async and polled, so no request waits minutes.
import { UserFacingError } from "./ai.server";

export type ScrapePlatform =
  "instagram" | "linkedin" | "youtube" | "instagram_peers" | "instagram_lane" | "linkedin_lane";

const ACTORS: Record<ScrapePlatform, string> = {
  instagram: "apify~instagram-profile-scraper",
  instagram_peers: "apify~instagram-profile-scraper",
  instagram_lane: "apify~instagram-profile-scraper",
  linkedin_lane: "harvestapi~linkedin-profile-posts",
  linkedin: "harvestapi~linkedin-profile-posts",
  youtube: "streamers~youtube-scraper",
};

function token() {
  const t = process.env["APIFY_TOKEN"];
  if (!t)
    throw new UserFacingError(
      "The profile reader is not set up yet. Add APIFY_TOKEN in Lovable Cloud.",
    );
  return t;
}

export function cleanInstagram(handle: string) {
  return handle
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0]!
    .toLowerCase();
}

export function cleanUrl(value: string, host: "linkedin" | "youtube") {
  let v = value.trim();
  if (!v) return v;
  if (host === "youtube" && v.startsWith("@")) v = `https://www.youtube.com/${v}`;
  if (host === "linkedin" && !/linkedin\.com/i.test(v))
    v = `https://www.linkedin.com/in/${v.replace(/^@/, "")}`;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  return v.split("?")[0]!.replace(/\/$/, "");
}

function inputFor(platform: ScrapePlatform, targets: string[]) {
  switch (platform) {
    case "instagram":
    case "instagram_peers":
    case "instagram_lane":
      return { usernames: targets, resultsLimit: 12 };
    case "linkedin":
      return { targetUrls: targets, maxPosts: 15 };
    case "linkedin_lane":
      return { targetUrls: targets, maxPosts: 6 };
    case "youtube":
      return {
        startUrls: targets.map((url) => ({ url: url.endsWith("/videos") ? url : `${url}/videos` })),
        maxResults: 15,
        maxResultsShorts: 5,
        maxResultStreams: 0,
      };
  }
}

export async function startRun(platform: ScrapePlatform, targets: string[]) {
  const res = await fetch(
    `https://api.apify.com/v2/acts/${ACTORS[platform]}/runs?token=${encodeURIComponent(token())}&timeout=240&memory=1024`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(inputFor(platform, targets)),
    },
  );
  if (!res.ok) {
    console.error("[apify] start failed", platform, res.status, (await res.text()).slice(0, 300));
    throw new UserFacingError("We couldn't start reading your profile. Please try again.");
  }
  const json = (await res.json()) as { data: { id: string } };
  return json.data.id;
}

export async function checkRun(
  runId: string,
): Promise<{ status: "running" | "done" | "failed"; items?: unknown[] }> {
  const res = await fetch(
    `https://api.apify.com/v2/actor-runs/${runId}?token=${encodeURIComponent(token())}`,
  );
  if (!res.ok) return { status: "running" };
  const { data } = (await res.json()) as { data: { status: string; defaultDatasetId: string } };
  if (["READY", "RUNNING"].includes(data.status)) return { status: "running" };
  if (data.status !== "SUCCEEDED") return { status: "failed" };
  const itemsRes = await fetch(
    `https://api.apify.com/v2/datasets/${data.defaultDatasetId}/items?token=${encodeURIComponent(token())}&clean=true&limit=60`,
  );
  const items = itemsRes.ok ? ((await itemsRes.json()) as unknown[]) : [];
  return { status: "done", items };
}

/** Cuts text without splitting an emoji in half. A half emoji (lone surrogate) or a null
 * character makes Postgres reject the whole row, which is what left LinkedIn stuck. */
export function safeText(v: string, n: number) {
  let t = Array.from(v).slice(0, n).join("");
  t = t
    .split(String.fromCharCode(0))
    .join("")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
  return t;
}

/** Same clean-up for any nested JSON before it goes into the database. */
export function cleanForDb<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === "string" ? safeText(v, 100000) : v)),
  ) as T;
}

/** Keeps only the fields we use, so stored rows and prompts stay small. */
export function trimItems(platform: ScrapePlatform, items: unknown[]) {
  const s = (v: unknown, n = 400) => (typeof v === "string" ? safeText(v, n) : undefined);
  const num = (v: unknown) => (typeof v === "number" ? v : undefined);
  return items.slice(0, platform.endsWith("_lane") ? 60 : 20).map((raw) => {
    const it = raw as any;
    if (
      platform === "instagram" ||
      platform === "instagram_peers" ||
      platform === "instagram_lane"
    ) {
      return {
        username: it.username,
        fullName: it.fullName,
        bio: s(it.biography, 300),
        followers: num(it.followersCount),
        postsCount: num(it.postsCount),
        isBusiness: it.isBusinessAccount,
        category: it.businessCategoryName,
        related: Array.isArray(it.relatedProfiles)
          ? it.relatedProfiles
              .slice(0, 12)
              .map((r: any) => r?.username)
              .filter(Boolean)
          : [],
        posts: Array.isArray(it.latestPosts)
          ? it.latestPosts.slice(0, platform === "instagram" ? 12 : 4).map((p: any) => ({
              type: p?.type,
              image: typeof p?.displayUrl === "string" ? p.displayUrl : undefined,
              url: typeof p?.url === "string" ? p.url : undefined,
              caption: s(p?.caption, platform === "instagram" ? 300 : 160),
              likes: num(p?.likesCount),
              comments: num(p?.commentsCount),
              views: num(p?.videoViewCount),
              date: p?.timestamp,
            }))
          : [],
      };
    }
    if (platform === "linkedin" || platform === "linkedin_lane") {
      return {
        text: s(it.content ?? it.text, 400),
        type: it.type ?? (it.postImages?.length ? "image" : it.postVideo ? "video" : "text"),
        likes: num(it.engagement?.likes ?? it.numLikes),
        comments: num(it.engagement?.comments ?? it.numComments),
        date: it.postedAt?.date ?? it.postedAt ?? it.postedDate,
        author: it.author?.name,
        authorUrl: typeof it.author?.linkedinUrl === "string" ? it.author.linkedinUrl : undefined,
        url: typeof it.linkedinUrl === "string" ? it.linkedinUrl : undefined,
        headline: s(it.author?.info ?? it.author?.headline, 160),
      };
    }
    return {
      title: s(it.title, 160),
      image: typeof it.thumbnailUrl === "string" ? it.thumbnailUrl : undefined,
      url: typeof it.url === "string" ? it.url : undefined,
      views: num(it.viewCount),
      likes: num(it.likes),
      date: it.date,
      channel: it.channelName,
      subscribers: num(it.numberOfSubscribers),
      isShort: Boolean(it.url?.includes?.("/shorts/")),
    };
  });
}

/** Instagram image links expire, so we keep a private copy per user. Path starts with the user id,
 * which is what the storage policy checks. Failures are fine: the tile falls back to grey. */
export async function saveThumbnails(
  supabase: any,
  userId: string,
  scrapeId: string,
  raw: any[],
): Promise<any[]> {
  const prof = raw[0];
  if (!prof || !Array.isArray(prof.posts)) return raw;
  const posts = await Promise.all(
    prof.posts.slice(0, 12).map(async (p: any, i: number) => {
      if (typeof p.image !== "string" || !/^https:\/\//.test(p.image)) return p;
      try {
        const res = await fetch(p.image, { signal: AbortSignal.timeout(8000) });
        const type = res.headers.get("content-type") ?? "";
        if (!res.ok || !type.startsWith("image/")) return p;
        const bytes = await res.arrayBuffer();
        if (bytes.byteLength > 3_000_000) return p;
        const path = `${userId}/${scrapeId}/${i}.jpg`;
        const { error } = await supabase.storage
          .from("thumbnails")
          .upload(path, bytes, { contentType: type, upsert: true });
        if (error) return p;
        const { image: _drop, ...rest } = p;
        return { ...rest, thumb: path };
      } catch {
        return p;
      }
    }),
  );
  return [{ ...prof, posts: [...posts, ...prof.posts.slice(12)] }, ...raw.slice(1)];
}
