export interface NewsSource {
  id: string;
  name: string;
  url: string;
  weight?: number;
  tags?: string[];
}

export interface RawNewsItem {
  id: string;
  url: string;
  source: NewsSource;
  title: string;
  summary?: string;
  content?: string;
  publishedAt?: Date;
}

export interface RankedNewsItem extends RawNewsItem {
  score: number;
  keywords: string[];
}

export interface DraftSection {
  headline: string;
  paragraphs: string[];
  insight: string;
  cta: string;
  hashtags: string[];
  disclaimer?: string;
  sourceLine: string;
}

export interface AgentRunResult {
  runId: string;
  timestamp: number;
  stories: RankedNewsItem[];
  draftedPost?: DraftSection;
  renderedPost?: string;
  linkedInUrn?: string;
  status: "skipped" | "drafted" | "posted" | "failed";
  message: string;
  autoPosted: boolean;
  tookMs: number;
}

export interface AgentConfig {
  timezone: string;
  maxStoryAgeHours: number;
  minStoryScore: number;
  openAImodel: string;
  autopost: boolean;
  dryRun: boolean;
  enforceCronSecret: boolean;
}
