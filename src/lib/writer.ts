import OpenAI from "openai";
import { format } from "date-fns";
import { DraftSection, RankedNewsItem } from "./types";
import { getAgentConfig } from "./config";

const openaiKey = process.env.OPENAI_API_KEY;
const openaiClient = openaiKey
  ? new OpenAI({
      apiKey: openaiKey,
    })
  : null;

type ResponsePayload = Parameters<
  InstanceType<typeof OpenAI>["responses"]["create"]
>[0];

interface LlmResponse {
  headline: string;
  paragraphs: string[];
  insight: string;
  cta: string;
  hashtags: string[];
  disclaimer?: string;
  sourceLine: string;
}

const DEFAULT_DISCLAIMER =
  "🤖 This post was curated with AI assistance. Thoughts are my own.";

function buildSourceLine(stories: RankedNewsItem[]) {
  if (!stories.length) return "";
  if (stories.length === 1) {
    return `Source: ${stories[0].source.name} (${stories[0].url})`;
  }
  const names = stories.map((s) => s.source.name).join(", ");
  return `Sources: ${names}. Read more: ${stories
    .map((s) => `${s.source.name}: ${s.url}`)
    .join(" | ")}`;
}

function fallbackDraft(stories: RankedNewsItem[]): DraftSection {
  const top = stories[0];
  const headline = `🚀 ${top.title}`;
  const paragraphs = stories.map((story) => {
    const published = story.publishedAt
      ? `Published ${format(story.publishedAt, "MMM d, HH:mm")}. `
      : "";
    const summary =
      story.summary && story.summary.length > 220
        ? `${story.summary.slice(0, 217)}…`
        : story.summary ?? "";
    return `${story.source.name} reports that ${summary || "a new development has emerged."} ${published}Learn more: ${story.url}`;
  });

  const insight =
    "This update highlights how quickly AI and emerging tech trends are reshaping product roadmaps and competitive landscapes.";
  const cta = "How are you preparing your strategy for shifts like this?";
  const hashtags = ["#TechNews", "#Innovation", "#AI", "#EmergingTech"];
  return {
    headline,
    paragraphs,
    insight,
    cta,
    hashtags,
    disclaimer: DEFAULT_DISCLAIMER,
    sourceLine: buildSourceLine(stories),
  };
}

function formatStoriesForPrompt(stories: RankedNewsItem[]) {
  return stories.map((story) => ({
    title: story.title,
    summary: story.summary,
    url: story.url,
    publishedAt: story.publishedAt?.toISOString() ?? null,
    source: story.source.name,
    keywords: story.keywords,
  }));
}

export async function craftLinkedInDraft(
  stories: RankedNewsItem[],
): Promise<DraftSection> {
  if (!stories.length) {
    throw new Error("No stories to draft");
  }

  if (!openaiClient) {
    return fallbackDraft(stories);
  }

  const config = getAgentConfig();

  const payload = {
    model: config.openAImodel,
    stream: false,
    input: [
      {
        role: "system",
        content: [
          {
            type: "text",
            text: "You are an expert technology analyst writing compelling LinkedIn posts. You MUST respond with valid JSON matching the provided schema. Keep tone professional, curious, concise. Cite concrete impacts and avoid hype.",
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Create a LinkedIn post draft based on these tech stories. Structure with: headline (<=90 chars), 2-3 short paragraphs, an insight or question, a CTA, 3-5 relevant hashtags (kebab-case). Always end with a source line. Include the provided disclaimer if absent. Return JSON with keys headline, paragraphs, insight, cta, hashtags, disclaimer, sourceLine.`,
          },
          {
            type: "text",
            text: `Context: ${JSON.stringify({
              now: new Date().toISOString(),
              timezone: config.timezone,
              stories: formatStoriesForPrompt(stories),
            })}`,
          },
        ],
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "linkedin_post",
        schema: {
          type: "object",
          required: [
            "headline",
            "paragraphs",
            "insight",
            "cta",
            "hashtags",
            "sourceLine",
          ],
          properties: {
            headline: { type: "string" },
            paragraphs: {
              type: "array",
              items: { type: "string" },
              minItems: 1,
              maxItems: 4,
            },
            insight: { type: "string" },
            cta: { type: "string" },
            hashtags: {
              type: "array",
              items: { type: "string" },
              minItems: 3,
              maxItems: 5,
            },
            disclaimer: { type: "string" },
            sourceLine: { type: "string" },
          },
        },
      },
    },
  };

  try {
    const response = await openaiClient.responses.create(
      payload as unknown as ResponsePayload,
    );
    const text = (response as { output_text?: string }).output_text;
    if (!text) {
      console.warn("LLM returned empty response");
      return fallbackDraft(stories);
    }
    const parsed = JSON.parse(text) as LlmResponse;
    if (!parsed.disclaimer) {
      parsed.disclaimer = DEFAULT_DISCLAIMER;
    }
    if (!parsed.sourceLine) {
      parsed.sourceLine = buildSourceLine(stories);
    }
    return parsed;
  } catch (error) {
    console.error("LLM draft failed", error);
    return fallbackDraft(stories);
  }
}
