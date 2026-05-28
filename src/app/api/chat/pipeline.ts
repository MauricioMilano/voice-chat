import type { AppConfig } from "./config";
import type { Message, MCPServerConfig } from "@/lib/message-types";
import { synthesizeText } from "./sidecar";
import { buildToolRegistry, executeTool, type ToolDefinition } from "./tools/index";

/**
 * Sanitizes text for TTS by removing Markdown markers and normalizing spaces.
 */
function sanitizeForTTS(text: string): string {
  return text
    .replace(/(\*\*|\*|__|_|#|`|\[.*?\]\(.*?\))/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

interface LLMIterationResult {
  type: "stop" | "tool_calls";
  toolCalls?: Array<{ id: string; name: string; args: Record<string, unknown> }>;
}

async function consumeLLMStream(
  llmResponse: Response,
  controller: ReadableStreamDefaultController,
  produceTTS: boolean,
  sidecarUrl: string,
  voiceProfile?: string
): Promise<LLMIterationResult> {
  const reader = llmResponse.body!.getReader();
  const decoder = new TextDecoder();
  let llmBuffer = "";
  let currentChunk = "";
  // Accumulated tool call fragments: indexed by tool call index
  const toolCallMap: Record<
    number,
    { id: string; name: string; argsRaw: string }
  > = {};

  const flush = async () => {
    if (!currentChunk.trim()) return;
    const text = sanitizeForTTS(currentChunk);
    if (!text) return;
    if (produceTTS) {
      try {
        const { audio, timings } = await synthesizeText(text, sidecarUrl, voiceProfile);
        controller.enqueue(JSON.stringify({ type: "text", text, audio, timings }) + "\n");
      } catch {
        controller.enqueue(JSON.stringify({ type: "text", text, audio: "", timings: [] }) + "\n");
      }
    } else {
      controller.enqueue(JSON.stringify({ type: "text", text, audio: "", timings: [] }) + "\n");
    }
    currentChunk = "";
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    llmBuffer += decoder.decode(value, { stream: true });
    const lines = llmBuffer.split(/\r?\n/);
    llmBuffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim() || !line.startsWith("data: ")) continue;
      const data = line.slice(6).trim();
      if (data === "[DONE]") break;
      let json: any;
      try {
        json = JSON.parse(data);
      } catch {
        continue;
      }

      const choice = json.choices?.[0];
      if (!choice) continue;

      const delta = choice.delta ?? {};
      const finishReason: string | null = choice.finish_reason ?? null;

      // Accumulate content tokens (final text phase)
      if (delta.content) {
        if (produceTTS) {
          currentChunk += delta.content;
          const hasHardBreak = /[.!?\n]/.test(delta.content);
          const hasSoftBreak = /[,;:—]/.test(delta.content) && currentChunk.length > 50;
          const hasFallbackBreak = /\s/.test(delta.content) && currentChunk.length > 100;
          if (hasHardBreak || hasSoftBreak || hasFallbackBreak) {
            await flush();
          }
        }
      }

      // Accumulate tool call tokens
      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0;
          if (!toolCallMap[idx]) {
            toolCallMap[idx] = { id: "", name: "", argsRaw: "" };
          }
          if (tc.id) toolCallMap[idx].id = tc.id;
          if (tc.function?.name) toolCallMap[idx].name += tc.function.name;
          if (tc.function?.arguments) toolCallMap[idx].argsRaw += tc.function.arguments;
        }
      }

      if (finishReason === "stop") {
        await flush();
        return { type: "stop" };
      }

      if (finishReason === "tool_calls") {
        const toolCalls = Object.values(toolCallMap).map((tc) => {
          let args: Record<string, unknown> = {};
          try {
            args = JSON.parse(tc.argsRaw);
          } catch {}
          return { id: tc.id, name: tc.name, args };
        });
        return { type: "tool_calls", toolCalls };
      }
    }
  }

  // Process remaining buffer
  if (llmBuffer.trim().startsWith("data: ")) {
    const data = llmBuffer.trim().slice(6).trim();
    if (data && data !== "[DONE]") {
      try {
        const json = JSON.parse(data);
        const content = json.choices?.[0]?.delta?.content || "";
        if (content && produceTTS) currentChunk += content;
      } catch {}
    }
  }

  await flush();
  return { type: "stop" };
}

export async function runAgenticPipeline(
  config: AppConfig,
  history: Message[],
  allowedTools: string[] | "*",
  mcpServers: MCPServerConfig[],
  maxLoop: number,
  memory: Record<string, any> = {},
  voiceProfile?: string,
  produceTTS: boolean = true
): Promise<ReadableStream> {
  const { tools, mcpServers: resolvedMcpServers } = await buildToolRegistry(
    allowedTools,
    mcpServers
  );

  const toolSchemas = tools.map((t) => t.schema);
  const toolServerMap = new Map<string, string>();
  for (const t of tools) {
    if (t.serverName) {
      const name = (t.schema as any)?.function?.name;
      if (name) toolServerMap.set(name, t.serverName);
    }
  }

  // Working copy of messages for this pipeline run
  const messages: Message[] = [...history];

  return new ReadableStream({
    async start(controller) {
      try {
        for (let iteration = 0; iteration < maxLoop; iteration++) {
          const isFinalIteration = iteration === maxLoop - 1;
          // Only produce TTS on a "stop" iteration — we don't know yet, so we
          // use a flag that we flip after detecting finish_reason
          const llmBody: Record<string, unknown> = {
            model: config.model,
            messages,
            stream: true,
          };
          if (toolSchemas.length > 0) {
            llmBody.tools = toolSchemas;
            llmBody.tool_choice = "auto";
          }

          const llmResponse = await fetch(config.apiUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${config.apiKey}`,
            },
            body: JSON.stringify(llmBody),
          });

          if (!llmResponse.ok || !llmResponse.body) {
            controller.enqueue(
              JSON.stringify({ type: "error", message: "LLM request failed" }) + "\n"
            );
            controller.close();
            return;
          }

          // On the last allowed iteration we suppress tool_choice to force a stop
          const result = await consumeLLMStream(
            llmResponse,
            controller,
            produceTTS,
            config.sidecarUrl,
            voiceProfile
          );

          if (result.type === "stop") {
            break;
          }

          if (result.type === "tool_calls" && result.toolCalls) {
            // Append assistant tool_calls message
            messages.push({
              role: "assistant",
              content: null,
              tool_calls: result.toolCalls.map((tc) => ({
                id: tc.id,
                type: "function",
                function: {
                  name: tc.name,
                  arguments: JSON.stringify(tc.args),
                },
              })),
            });

            for (const tc of result.toolCalls) {
              const mcpServer = toolServerMap.get(tc.name);
              controller.enqueue(
                JSON.stringify({
                  type: "tool_call",
                  id: tc.id,
                  name: tc.name,
                  args: tc.args,
                  ...(mcpServer ? { mcpServer } : {}),
                }) + "\n"
              );

              const start = Date.now();
              let toolResult = "";
              let isError = false;
              try {
                const { result: r, mcpServer: ms, isMemory } = await executeTool(
                  tc.name,
                  tc.args,
                  resolvedMcpServers,
                  memory
                );
                toolResult = r;

                // If it was a memory write, emit a specific event for the UI to capture
                if (isMemory && tc.name === "write_memory") {
                  controller.enqueue(
                    JSON.stringify({
                      type: "memory_write",
                      key: tc.args.key,
                      value: tc.args.value,
                    }) + "\n"
                  );
                }

                // Treat results containing "error":" as errors for UI telemetry
                if (r.includes('"error":"') || r.startsWith("Error:")) {
                  isError = true;
                }
              } catch (err) {
                toolResult = `Error: ${(err as Error).message}`;
                isError = true;
              }
              const durationMs = Date.now() - start;

              controller.enqueue(
                JSON.stringify({
                  type: "tool_result",
                  id: tc.id,
                  name: tc.name,
                  result: toolResult,
                  durationMs,
                  isError,
                }) + "\n"
              );

              messages.push({
                role: "tool",
                tool_call_id: tc.id,
                name: tc.name,
                content: toolResult,
              });
            }
          }

          if (isFinalIteration) break;
        }

        controller.enqueue(JSON.stringify({ type: "final" }) + "\n");
        controller.close();
      } catch (err) {
        console.error("Pipeline error:", err);
        try {
          controller.enqueue(
            JSON.stringify({ type: "error", message: (err as Error).message }) + "\n"
          );
          controller.close();
        } catch {}
      }
    },
  });
}
