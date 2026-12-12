export type BrandLines = {
  goal?: string;
  sells?: string;
  audience?: string;
  sound?: string;
  topics?: string;
  never?: string;
  capacity?: string;
  lane?: string;
  stance?: string;
  pillars?: string;
};

export type GapPeer = {
  handle: string;
  name: string;
  size: string;
  does: string;
  diff: string;
  links: Array<{ label: string; url: string }>;
};

export type GapMove = { title: string; why: string; how: string; example: string; when: string };

export type GapData = {
  verdict?: string;
  verdictA: string;
  verdictEm: string;
  verdictB: string;
  gapLabel: string;
  todayLabel: string;
  wantLabel: string;
  todayPos: number;
  wantPos: number;
  sentence: string;
  todayText: string;
  wantQuote: string;
  tiles: Array<{ label: string; text: string; thumb?: string; src?: string; url?: string }>;
  peers: GapPeer[];
  movesTitle: string;
  moves: GapMove[];
  audit?: { total: number; lenses: GapLens[] } | undefined;
  roleModels?: Array<{
    handle: string;
    name: string;
    size: string;
    does: string;
    borrow: string;
    takes?: Array<{ their_post: string; your_take: string }>;
    url: string;
    platform?: "instagram" | "linkedin";
  }>;
  /** Role models we could not read (private, wrong handle, or the read failed). */
  roleModelsMissing?: string[];
  conversations?: Array<Record<string, string>>;
  platforms?: Array<{
    platform: string;
    state: string;
    today: string;
    gap: string;
    first_move: string;
  }>;
};

export type GapLens = { key: string; label: string; score: number; evidence: string };

export type WeekPost = {
  day?: string;
  platform: string;
  format: string;
  title: string;
  topic: string;
  point_of_view: string;
  caption: string;
  image_prompt?: string;
  reel_script?: string;
  pillar?: string;
  play?: string;
  why?: string;
  story_question?: string;
  details?: PostDetails | null;
};

export type PostDetails = {
  slides?: Array<{ title: string; body: string }>;
  shots?: string[];
  on_screen_text?: string[];
  cover?: string;
  photo_idea?: string;
  idea?: string;
  adapted_from?: string;
  source?: { label: string; url: string };
};

export type Story = {
  id: string;
  kind: "story" | "opinion" | "win" | "lesson" | "fact";
  text: string;
  source: "call" | "question" | "edit";
  created_at: string | null;
};

export const LINE_LABELS: Record<keyof BrandLines, string> = {
  goal: "Your goal",
  sells: "What you sell",
  audience: "Who you want to reach",
  sound: "How you want to sound",
  topics: "What you love talking about",
  never: "What you'll never post",
  capacity: "How much you can post",
  lane: "Your lane",
  stance: "Your core stance",
  pillars: "Your content pillars",
};
