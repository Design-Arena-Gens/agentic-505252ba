import { DraftSection, RankedNewsItem } from "./types";
import { markUrlPosted } from "./storage";

const ACCESS_TOKEN = process.env.LINKEDIN_ACCESS_TOKEN;
const AUTHOR_URN = process.env.LINKEDIN_AUTHOR_URN;

function ensureEnv() {
  if (!ACCESS_TOKEN) {
    throw new Error("Missing LINKEDIN_ACCESS_TOKEN");
  }
  if (!AUTHOR_URN) {
    throw new Error("Missing LINKEDIN_AUTHOR_URN");
  }
}

export function buildLinkedInPost(draft: DraftSection): string {
  const sections = [
    draft.headline.trim(),
    ...draft.paragraphs.map((p) => p.trim()),
    draft.insight.trim(),
    draft.cta.trim(),
    draft.hashtags.map((tag) =>
      tag.startsWith("#") ? tag.trim() : `#${tag.replace(/[^a-z0-9]+/gi, "")}`,
    ).join(" "),
    draft.sourceLine.trim(),
    draft.disclaimer?.trim() ?? "",
  ].filter(Boolean);

  return sections.join("\n\n");
}

export async function postToLinkedIn(
  draft: DraftSection,
  stories: RankedNewsItem[],
): Promise<string> {
  ensureEnv();
  const text = buildLinkedInPost(draft);

  const response = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author: AUTHOR_URN,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: {
            text,
          },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    }),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(
      `LinkedIn API error ${response.status}: ${response.statusText} ${message}`,
    );
  }

  const data = (await response.json()) as { id?: string };

  await Promise.all(stories.map((story) => markUrlPosted(story.url)));

  return data.id ?? "";
}
