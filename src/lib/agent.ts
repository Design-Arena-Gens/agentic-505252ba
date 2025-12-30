import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { differenceInHours } from "date-fns";
import { fetchRankedStories } from "./news";
import { craftLinkedInDraft } from "./writer";
import { buildLinkedInPost, postToLinkedIn } from "./linkedin";
import { appendRunLog } from "./storage";
import { fetchArticleBody } from "./article";
import { getAgentConfig } from "./config";
import { AgentRunResult, RankedNewsItem } from "./types";

function enrichWithArticle(
  story: RankedNewsItem,
  body: string | null,
): RankedNewsItem {
  return {
    ...story,
    content: body ?? story.content ?? story.summary ?? "",
  };
}

async function attachArticleBodies(stories: RankedNewsItem[]) {
  return Promise.all(
    stories.map(async (story) => {
      const body = await fetchArticleBody(story.url);
      return enrichWithArticle(story, body);
    }),
  );
}

export interface RunAgentOptions {
  forcePost?: boolean;
  previewOnly?: boolean;
}

export async function runAgent(
  options: RunAgentOptions = {},
): Promise<AgentRunResult> {
  const start = performance.now();
  const config = getAgentConfig();
  const runId = randomUUID();

  try {
    const ranked = await fetchRankedStories();
    if (!ranked.length) {
      const result: AgentRunResult = {
        runId,
        timestamp: Date.now(),
        stories: [],
        status: "skipped",
        message: "No qualifying news within the timeframe.",
        autoPosted: false,
        tookMs: performance.now() - start,
      };
      await appendRunLog(result);
      return result;
    }

    const freshStories = ranked.filter((story) => {
      if (!story.publishedAt) return true;
      return differenceInHours(new Date(), story.publishedAt) <= config.maxStoryAgeHours;
    });

    const selected = freshStories.slice(0, 2);
    const enriched = await attachArticleBodies(selected);
    const draft = await craftLinkedInDraft(enriched);
    const postText = buildLinkedInPost(draft);

    const shouldPost =
      (options.forcePost ?? config.autopost) && !config.dryRun && !options.previewOnly;

    let linkedInUrn: string | undefined;
    if (shouldPost) {
      linkedInUrn = await postToLinkedIn(draft, enriched);
    } else if (config.dryRun || options.previewOnly) {
      console.info("Dry-run mode active. Skipping LinkedIn publish.");
    }

    const result: AgentRunResult = {
      runId,
      timestamp: Date.now(),
      stories: enriched,
      draftedPost: {
        ...draft,
        headline: draft.headline,
        paragraphs: draft.paragraphs,
        insight: draft.insight,
        cta: draft.cta,
        hashtags: draft.hashtags,
        disclaimer: draft.disclaimer,
        sourceLine: draft.sourceLine,
      },
      renderedPost: postText,
      linkedInUrn,
      status: shouldPost ? "posted" : "drafted",
      message: shouldPost
        ? "Post published to LinkedIn."
        : config.dryRun
          ? "Draft created in dry-run mode."
          : "Draft created for review.",
      autoPosted: shouldPost,
      tookMs: performance.now() - start,
    };

    await appendRunLog(result);
    return result;
  } catch (error) {
    const result: AgentRunResult = {
      runId,
      timestamp: Date.now(),
      stories: [],
      status: "failed",
      message: error instanceof Error ? error.message : "Unknown agent error",
      autoPosted: false,
      tookMs: performance.now() - start,
    };
    await appendRunLog(result);
    throw error;
  }
}
