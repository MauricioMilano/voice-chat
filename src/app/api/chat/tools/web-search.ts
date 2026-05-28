import { search, SafeSearchType } from "duck-duck-scrape";

export const webSearchSchema = {
  type: "function" as const,
  function: {
    name: "web_search",
    description:
      "Searches the web using DuckDuckGo and returns up to 5 results with title, snippet, and URL.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The search query.",
        },
      },
      required: ["query"],
    },
  },
};

export async function execute(query: string): Promise<string> {
  try {
    const results = await search(query, { safeSearch: SafeSearchType.MODERATE });
    if (!results.results || results.results.length === 0) {
      return JSON.stringify({ error: "search unavailable" });
    }
    const top5 = results.results.slice(0, 5).map((r) => ({
      title: r.title,
      snippet: r.description,
      url: r.url,
    }));
    return JSON.stringify(top5);
  } catch {
    return JSON.stringify({ error: "search unavailable" });
  }
}
