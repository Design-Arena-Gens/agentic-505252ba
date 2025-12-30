import { NextRequest, NextResponse } from "next/server";
import { runAgent } from "@/lib/agent";
import { getAgentConfig } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getSecretFromRequest(request: NextRequest) {
  const header = request.headers.get("x-cron-secret");
  if (header) return header;
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    return auth.slice("Bearer ".length).trim();
  }
  const { searchParams } = new URL(request.url);
  return searchParams.get("secret");
}

async function handler(request: NextRequest) {
  const config = getAgentConfig();
  if (config.enforceCronSecret) {
    const provided = getSecretFromRequest(request);
    if (!provided || provided !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const result = await runAgent();
    return NextResponse.json({
      status: result.status,
      message: result.message,
      autoPosted: result.autoPosted,
      linkedInUrn: result.linkedInUrn,
      runId: result.runId,
      draftedPost: result.draftedPost,
      stories: result.stories.map((story) => ({
        title: story.title,
        url: story.url,
        score: story.score,
        publishedAt: story.publishedAt,
        source: story.source.name,
      })),
    });
  } catch (error) {
    console.error("Agent cron failure", error);
    return NextResponse.json(
      {
        status: "failed",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: NextRequest) {
  return handler(request);
}

export async function POST(request: NextRequest) {
  return handler(request);
}
