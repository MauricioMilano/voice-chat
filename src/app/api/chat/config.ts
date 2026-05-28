import { cookies } from "next/headers";

export interface AppConfig {
  apiUrl: string;
  apiKey: string | undefined;
  model: string;
  sidecarUrl: string;
}

export async function resolveConfig(): Promise<AppConfig> {
  const cookieStore = await cookies();
  const rawApiUrl =
    cookieStore.get("api_url")?.value ||
    process.env.OPENAI_API_URL ||
    "https://api.openai.com/v1/chat/completions";
  const apiKey = cookieStore.get("api_key")?.value || process.env.OPENAI_API_KEY;
  const model =
    cookieStore.get("api_model")?.value || process.env.LLM_MODEL || "gpt-3.5-turbo";
  const sidecarUrl = process.env.SIDECAR_URL || "http://localhost:8000";

  const apiUrl = rawApiUrl.endsWith("/chat/completions")
    ? rawApiUrl
    : `${rawApiUrl.replace(/\/$/, "")}/chat/completions`;

  return { apiUrl, apiKey, model, sidecarUrl };
}
