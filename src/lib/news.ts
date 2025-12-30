import Parser from "rss-parser";
import { differenceInHours } from "date-fns";
import { getAgentConfig, getNewsSources } from "./config";
import { RankedNewsItem, RawNewsItem } from "./types";
import { wasUrlPosted } from "./storage";

const parser = new Parser({
  timeout: 10_000,
  customFields: {
    item: ["contentSnippet", "summary", "description"],
  },
});

const KEYWORDS = [
  "artificial intelligence",
  "ai",
  "machine learning",
  "ml",
  "deep learning",
  "genai",
  "cybersecurity",
  "security",
  "saas",
  "startup",
  "developer",
  "infrastructure",
  "cloud",
  "quantum",
  "automation",
  "productivity",
  "robotics",
  "data",
  "privacy",
  "software",
];

function sanitizeText(input?: string | null) {
  if (!input) return "";
  return input
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function parseFeed(url: string) {
  try {
    return await parser.parseURL(url);
  } catch (error) {
    console.error(`Failed to parse feed ${url}`, error);
    return null;
  }
}

function collectKeywords(
  text: string,
  sourceTags: string[] | undefined,
): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  for (const keyword of KEYWORDS) {
    if (lower.includes(keyword)) {
      found.add(keyword);
    }
  }
  if (sourceTags) {
    for (const tag of sourceTags) {
      if (lower.includes(tag.toLowerCase())) {
        found.add(tag);
      }
    }
  }
  return Array.from(found);
}

function computeScore(item: RawNewsItem, keywords: string[]): number {
  const config = getAgentConfig();
  const now = new Date();
  const hoursOld = item.publishedAt
    ? differenceInHours(now, item.publishedAt)
    : config.maxStoryAgeHours;

  const recencyScore = Math.max(0, config.maxStoryAgeHours - hoursOld) * 1.5;
  const keywordScore = keywords.length * 3;
  const titleBonus = item.title.length <= 80 ? 1 : 0;
  return recencyScore + keywordScore + titleBonus + (item.source.weight ?? 0);
}

function normalizePublished(input?: string | Date | null) {
  if (!input) return undefined;
  if (input instanceof Date) return input;
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed;
}

export async function fetchRankedStories(): Promise<RankedNewsItem[]> {
  const config = getAgentConfig();
  const sources = getNewsSources();
  const all: RankedNewsItem[] = [];

  await Promise.all(
    sources.map(async (source) => {
      const feed = await parseFeed(source.url);
      if (!feed?.items?.length) return;
      for (const entry of feed.items) {
        const url =
          entry.link ||
          entry.guid ||
          (entry as unknown as { url?: string }).url;
        if (!url) continue;
        const published = normalizePublished(entry.isoDate || entry.pubDate);
        if (
          published &&
          differenceInHours(new Date(), published) > config.maxStoryAgeHours
        ) {
          continue;
        }

        const contentEncoded = (entry as unknown as Record<string, unknown>)["content:encoded"];

        const raw: RawNewsItem = {
          id: `${source.id}:${entry.guid || url}`,
          url,
          source,
          title: sanitizeText(entry.title || ""),
          summary: sanitizeText(
            entry.contentSnippet || entry.summary || entry.content || entry.description,
          ),
          content: sanitizeText(
            entry.content ||
              (typeof contentEncoded === "string" ? contentEncoded : undefined),
          ),
          publishedAt: published,
        };

        const keywords = collectKeywords(
          `${raw.title} ${raw.summary ?? ""}`,
          source.tags,
        );
        const score = computeScore(raw, keywords);
        all.push({
          ...raw,
          keywords,
          score,
        });
      }
    }),
  );

  const uniqueMap = new Map<string, RankedNewsItem>();
  for (const item of all) {
    const existing = uniqueMap.get(item.url);
    if (!existing || existing.score < item.score) {
      uniqueMap.set(item.url, item);
    }
  }

  const deduped = Array.from(uniqueMap.values()).filter(
    (item) => item.score >= config.minStoryScore,
  );

  deduped.sort((a, b) => b.score - a.score);

  const filtered: RankedNewsItem[] = [];
  for (const item of deduped) {
    const alreadyPosted = await wasUrlPosted(item.url);
    if (!alreadyPosted) {
      filtered.push(item);
    }
  }

  return filtered.slice(0, 5);
}
