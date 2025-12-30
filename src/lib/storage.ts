import crypto from "node:crypto";
import { kv } from "@vercel/kv";
import { AgentRunResult } from "./types";

const hasKv =
  Boolean(process.env.KV_REST_API_URL) &&
  Boolean(process.env.KV_REST_API_TOKEN);

const IN_MEMORY_POSTED = new Set<string>();
const IN_MEMORY_LOGS: AgentRunResult[] = [];
const MAX_IN_MEMORY = 50;
const KV_POSTED_KEY = "agentic:posted-urls";
const KV_RUN_LOG_KEY = "agentic:run-log";
const KV_LOG_LIMIT = 100;

function encodeMember(value: AgentRunResult) {
  return JSON.stringify(value);
}

function decodeMember(value: string): AgentRunResult | null {
  try {
    return JSON.parse(value) as AgentRunResult;
  } catch (error) {
    console.error("Failed to parse KV payload", error);
    return null;
  }
}

export function hashUrl(url: string) {
  return crypto.createHash("sha256").update(url).digest("hex");
}

export async function wasUrlPosted(url: string): Promise<boolean> {
  const hash = hashUrl(url);

  if (IN_MEMORY_POSTED.has(hash)) {
    return true;
  }

  if (!hasKv) {
    return false;
  }

  try {
    const exists = await kv.sismember(KV_POSTED_KEY, hash);
    if (exists) {
      IN_MEMORY_POSTED.add(hash);
      return true;
    }
    return false;
  } catch (error) {
    console.error("KV lookup failed", error);
    return false;
  }
}

export async function markUrlPosted(url: string) {
  const hash = hashUrl(url);
  IN_MEMORY_POSTED.add(hash);

  if (!hasKv) return;

  try {
    await kv.sadd(KV_POSTED_KEY, hash);
    // keep set size manageable
    await kv.expire(KV_POSTED_KEY, 60 * 60 * 24 * 60); // 60 days
  } catch (error) {
    console.error("KV sadd failed", error);
  }
}

export async function appendRunLog(entry: AgentRunResult) {
  IN_MEMORY_LOGS.push(entry);
  if (IN_MEMORY_LOGS.length > MAX_IN_MEMORY) {
    IN_MEMORY_LOGS.shift();
  }

  if (!hasKv) return;

  try {
    await kv.zadd(KV_RUN_LOG_KEY, {
      score: entry.timestamp,
      member: encodeMember(entry),
    });
    const total = await kv.zcard(KV_RUN_LOG_KEY);
    if (total > KV_LOG_LIMIT) {
      await kv.zremrangebyrank(KV_RUN_LOG_KEY, 0, total - KV_LOG_LIMIT - 1);
    }
  } catch (error) {
    console.error("KV zadd failed", error);
  }
}

export async function getRunLogs(limit = 20): Promise<AgentRunResult[]> {
  const logs: AgentRunResult[] = [];

  if (hasKv) {
    try {
    const raw = (await kv.zrange(
      KV_RUN_LOG_KEY,
      0,
      limit - 1,
      { rev: true },
    )) as string[];
      for (const item of raw) {
        const parsed = decodeMember(item);
        if (parsed) {
          logs.push(parsed);
        }
      }
    } catch (error) {
      console.error("KV zrange failed", error);
    }
  }

  if (logs.length < limit) {
    const missing = limit - logs.length;
    const local = IN_MEMORY_LOGS.slice(-missing).reverse();
    logs.push(...local);
  }

  return logs.sort((a, b) => b.timestamp - a.timestamp).slice(0, limit);
}
