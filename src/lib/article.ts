import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";

export async function fetchArticleBody(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; AgenticBot/1.0; +https://agentic-505252ba.vercel.app)",
        Accept: "text/html,application/xhtml+xml",
      },
      next: { revalidate: 0 },
    });

    if (!response.ok) {
      console.warn("Failed to fetch article", url, response.status);
      return null;
    }

    const html = await response.text();
    const dom = new JSDOM(html, { url });
    const reader = new Readability(dom.window.document);
    const parsed = reader.parse();
    if (!parsed?.textContent) {
      return null;
    }
    return parsed.textContent.trim();
  } catch (error) {
    console.error("Article fetch error", url, error);
    return null;
  }
}
