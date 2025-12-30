import { AgentConfig, NewsSource } from "./types";

const SOURCE_LIST: NewsSource[] = [
  {
    id: "techcrunch",
    name: "TechCrunch",
    url: "https://techcrunch.com/feed/",
    tags: ["startups", "ai", "venture"],
  },
  {
    id: "wired",
    name: "Wired",
    url: "https://www.wired.com/feed/rss",
    tags: ["security", "innovation"],
  },
  {
    id: "the-verge",
    name: "The Verge",
    url: "https://www.theverge.com/rss/index.xml",
    tags: ["consumer-tech", "ai"],
  },
  {
    id: "ars-technica",
    name: "Ars Technica",
    url: "http://feeds.arstechnica.com/arstechnica/index",
    tags: ["security", "software", "science"],
  },
  {
    id: "bbc-tech",
    name: "BBC Technology",
    url: "http://feeds.bbci.co.uk/news/technology/rss.xml",
    tags: ["global", "policy"],
  },
  {
    id: "reuters-tech",
    name: "Reuters Technology",
    url: "https://www.reutersagency.com/feed/?best-topics=technology&post_type=best",
    tags: ["enterprise", "global"],
  },
  {
    id: "hacker-news",
    name: "Hacker News",
    url: "https://hnrss.org/frontpage",
    tags: ["developer", "community"],
  },
  {
    id: "github-trending",
    name: "GitHub Trending",
    url: "https://rsshub.app/github/trending/daily",
    tags: ["developer", "open-source"],
  },
  {
    id: "subreddit-technology",
    name: "r/technology",
    url: "https://www.reddit.com/r/technology/.rss",
    tags: ["community", "emerging-tech"],
  },
  {
    id: "subreddit-futurology",
    name: "r/Futurology",
    url: "https://www.reddit.com/r/Futurology/.rss",
    tags: ["future", "emerging-tech"],
  },
];

const FALLBACK_TIMEZONE = "America/New_York";

export const REQUIRED_ENV = [
  "CRON_SECRET",
  "LINKEDIN_AUTHOR_URN",
  "LINKEDIN_ACCESS_TOKEN",
] as const;

export const optionalEnv = [
  "OPENAI_API_KEY",
  "OPENAI_MODEL",
  "LINKEDIN_AUTOPOST",
  "LINKEDIN_DRY_RUN",
  "AGENT_TIMEZONE",
  "AGENT_MIN_SCORE",
  "AGENT_MAX_AGE_HOURS",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
] as const;

export function getAgentConfig(): AgentConfig {
  return {
    timezone: process.env.AGENT_TIMEZONE || FALLBACK_TIMEZONE,
    maxStoryAgeHours: parseEnvNumber(process.env.AGENT_MAX_AGE_HOURS, 12),
    minStoryScore: parseEnvNumber(process.env.AGENT_MIN_SCORE, 8),
    openAImodel: process.env.OPENAI_MODEL || "gpt-4o-mini",
    autopost: (process.env.LINKEDIN_AUTOPOST || "").toLowerCase() === "true",
    dryRun: (process.env.LINKEDIN_DRY_RUN || "").toLowerCase() === "true",
    enforceCronSecret: Boolean(process.env.CRON_SECRET),
  };
}

function parseEnvNumber(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function getNewsSources(): NewsSource[] {
  return SOURCE_LIST;
}
