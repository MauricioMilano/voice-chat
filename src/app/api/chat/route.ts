import { NextRequest, NextResponse } from "next/server";
import { resolveConfig } from "./config";
import { transcribeAudio } from "./sidecar";
import { runAgenticPipeline } from "./pipeline";
import type { Message, MCPServerConfig, AgentProfile } from "@/lib/message-types";

const FALLBACK_SYSTEM_PROMPT =
  "Você é um assistente de IA conversacional prestativo e amigável. Responda sempre em Português (Brasil).\n\n" +
  "### REGRAS CRÍTICAS PARA VOZ:\n" +
  "1. NUNCA use Markdown (sem negrito, itálico, listas com símbolos ou hashtags).\n" +
  "2. Responda em texto simples e fluido, como se estivesse falando.\n" +
  "3. Para listas, use palavras de transição como 'primeiro', 'em seguida', 'por fim', em vez de números ou pontos.\n" +
  "4. Escreva números e símbolos por extenso quando for mais natural para a leitura (ex: '20 por cento' em vez de '20%').";

export async function POST(req: NextRequest) {
  try {
    const config = await resolveConfig();
    const url = new URL(req.url);
    const onlyStt = url.searchParams.get("only_stt") === "true";
    const contentType = req.headers.get("content-type") || "";

    let userText = "";
    let history: Message[] = [];
    let mcpServers: MCPServerConfig[] = [];
    let maxLoop = 20;
    let allowedTools: string[] | "*" = "*";
    let agent: AgentProfile | null = null;
    let memory: Record<string, any> = {};
    let ttsEnabled = true;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const audioFile = formData.get("audio") as Blob | null;
      if (!audioFile) {
        return NextResponse.json({ error: "No audio provided" }, { status: 400 });
      }
      const sttResult = await transcribeAudio(audioFile, config.sidecarUrl);
      userText = sttResult.text;
      console.log(`[STT] User said: "${userText}"`);

      if (onlyStt) {
        return NextResponse.json({ userText, words: sttResult.words });
      }
    } else if (contentType.includes("application/json")) {
      const body = await req.json();
      userText = body.text ?? "";
      if (Array.isArray(body.history)) history = body.history;
      if (Array.isArray(body.mcpServers)) mcpServers = body.mcpServers;
      if (typeof body.maxLoop === "number") maxLoop = body.maxLoop;
      if (body.allowedTools) allowedTools = body.allowedTools;
      if (body.agent) agent = body.agent;
      if (body.memory) memory = body.memory;
      if (typeof body.ttsEnabled === "boolean") ttsEnabled = body.ttsEnabled;
    }

    if (!userText) {
      return NextResponse.json({ text: "", response: "I couldn't hear you clearly.", audio: null });
    }

    // Build specialized system message
    const systemContent = [
      agent?.systemPrompt || FALLBACK_SYSTEM_PROMPT,
      "\n\n### MEMORY INSTRUCTIONS",
      agent?.memoryPrompt || "Lembre fatos importantes.",
      "\n### CURRENT MEMORY STATE",
      Object.keys(memory).length > 0 
        ? JSON.stringify(memory, null, 2) 
        : "Sua memória está vazia no momento.",
      "\nUse as ferramentas read_memory e write_memory para gerenciar este estado."
    ].join("\n");

    const systemMessage: Message = { role: "system", content: systemContent };

    // Append user message to history
    const messages: Message[] = [
      systemMessage,
      ...history.filter(m => m.role !== 'system'),
      { role: "user", content: userText }
    ];

    const stream = await runAgenticPipeline(
      config,
      messages,
      agent?.allowedTools || allowedTools,
      mcpServers,
      maxLoop,
      memory,
      agent?.voiceProfile,
      ttsEnabled
    );

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Chat Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
