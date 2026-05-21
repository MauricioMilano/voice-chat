import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const SIDECAR_URL = process.env.SIDECAR_URL || "http://localhost:8000";

/**
 * Sanitizes text for TTS by removing Markdown markers and normalizing spaces.
 */
function sanitizeForTTS(text: string): string {
  return text
    .replace(/(\*\*|\*|__|_|#|`|\[.*?\]\(.*?\))/g, "") // Remove common markdown
    .replace(/\s+/g, " ") // Normalize whitespace
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const apiUrl = cookieStore.get("api_url")?.value || process.env.OPENAI_API_URL || "https://api.openai.com/v1/chat/completions";
    const apiKey = cookieStore.get("api_key")?.value || process.env.OPENAI_API_KEY;
    const model = cookieStore.get("api_model")?.value || process.env.LLM_MODEL || "gpt-3.5-turbo";

    // Ensure apiUrl is the completions endpoint if it's just the base v1
    const finalApiUrl = apiUrl.endsWith("/chat/completions") ? apiUrl : `${apiUrl.replace(/\/$/, "")}/chat/completions`;

    let userText = "";
    const url = new URL(req.url);
    const onlyStt = url.searchParams.get("only_stt") === "true";

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const audioFile = formData.get("audio") as Blob;

      if (!audioFile) {
        return NextResponse.json({ error: "No audio provided" }, { status: 400 });
      }

      // 1. STT: Send audio to Python sidecar
      const sttFormData = new FormData();
      sttFormData.append("audio", audioFile, "audio.webm");

      const sttResponse = await fetch(`${SIDECAR_URL}/stt`, {
        method: "POST",
        body: sttFormData,
      });

      if (!sttResponse.ok) {
        throw new Error("STT failed");
      }

      const sttResult = await sttResponse.json();
      userText = sttResult.text;
      console.log(`[STT] User said: "${userText}"`);

      if (onlyStt) {
        return NextResponse.json({ userText });
      }
    } else if (contentType.includes("application/json")) {
      const body = await req.json();
      userText = body.text;
    }

    if (!userText) {
      return NextResponse.json({ text: "", response: "I couldn't hear you clearly.", audio: null });
    }

    // 2. LLM: Get response from OpenAI
    const llmResponse = await fetch(finalApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { 
            role: "system", 
            content: "Você é um assistente de IA conversacional prestativo e amigável. Responda sempre em Português (Brasil).\n\n" +
                     "### REGRAS CRÍTICAS PARA VOZ:\n" +
                     "1. NUNCA use Markdown (sem negrito, itálico, listas com símbolos ou hashtags).\n" +
                     "2. Responda em texto simples e fluido, como se estivesse falando.\n" +
                     "3. Para listas, use palavras de transição como 'primeiro', 'em seguida', 'por fim', em vez de números ou pontos.\n" +
                     "4. Escreva números e símbolos por extenso quando for mais natural para a leitura (ex: '20 por cento' em vez de '20%')."
          },
          { role: "user", content: userText },
        ],
        stream: true,
      }),
    });

    if (!llmResponse.ok || !llmResponse.body) {
      throw new Error("LLM failed or returned empty body");
    }

    const reader = llmResponse.body.getReader();
    const decoder = new TextDecoder();
    let currentChunk = "";
    let llmBuffer = "";

    const stream = new ReadableStream({
      async start(controller) {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            llmBuffer += decoder.decode(value, { stream: true });
            const lines = llmBuffer.split(/\r?\n/);
            llmBuffer = lines.pop() ?? "";

            for (const line of lines) {
              if (line.trim() === "") continue;
              if (line.startsWith("data: ")) {
                const data = line.slice(6).trim();
                if (data === "[DONE]") break;
                try {
                  const json = JSON.parse(data);
                  const content = json.choices[0]?.delta?.content || "";
                  if (content) {
                    currentChunk += content;

                    // Criteria for natural chunking:
                    // 1. Hard break: . ! ? or newline
                    // 2. Soft break: , ; : or — AND accumulated length > 50
                    // 3. Fallback: space AND accumulated length > 100
                    const hasHardBreak = /[.!?\n]/.test(content);
                    const hasSoftBreak = /[,;:—]/.test(content) && currentChunk.length > 50;
                    const hasFallbackBreak = /\s/.test(content) && currentChunk.length > 100;

                    if (hasHardBreak || hasSoftBreak || hasFallbackBreak) {
                      const textToSynthesize = sanitizeForTTS(currentChunk);
                      
                      if (textToSynthesize) {
                        try {
                          const ttsResponse = await fetch(`${SIDECAR_URL}/tts`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ text: textToSynthesize }),
                          });

                          if (ttsResponse.ok) {
                            const audioBlob = await ttsResponse.blob();
                            const audioArrayBuffer = await audioBlob.arrayBuffer();
                            const audioBase64 = Buffer.from(audioArrayBuffer).toString("base64");
                            
                            controller.enqueue(JSON.stringify({
                              text: textToSynthesize,
                              audio: audioBase64,
                              isFinal: false
                            }) + "\n");
                          }
                        } catch (err) {
                           console.error("TTS fetch failed during stream", err);
                        }
                      }
                      currentChunk = "";
                    }
                  }
                } catch (e) {
                  // Ignore JSON parse errors for incomplete lines
                }
              }
            }
          }

          if (llmBuffer.trim().startsWith("data: ")) {
            const data = llmBuffer.trim().slice(6).trim();
            if (data && data !== "[DONE]") {
              try {
                const json = JSON.parse(data);
                const content = json.choices[0]?.delta?.content || "";
                if (content) {
                  currentChunk += content;
                }
              } catch (e) {
                console.error("Failed to parse final buffered SSE chunk", e);
              }
            }
          }

          // Handle any remaining text
          if (currentChunk.trim()) {
            try {
              const textToSynthesize = sanitizeForTTS(currentChunk);
              const ttsResponse = await fetch(`${SIDECAR_URL}/tts`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text: textToSynthesize }),
              });
              if (ttsResponse.ok) {
                const audioBlob = await ttsResponse.blob();
                const audioArrayBuffer = await audioBlob.arrayBuffer();
                const audioBase64 = Buffer.from(audioArrayBuffer).toString("base64");
                controller.enqueue(JSON.stringify({
                  text: textToSynthesize,
                  audio: audioBase64,
                  isFinal: true
                }) + "\n");
              } else {
                controller.enqueue(JSON.stringify({ isFinal: true }) + "\n");
              }
            } catch (err) {
              console.error("TTS fetch failed for final chunk", err);
              controller.enqueue(JSON.stringify({ isFinal: true }) + "\n");
            }
          } else {
            controller.enqueue(JSON.stringify({ isFinal: true }) + "\n");
          }

          controller.close();
        } catch (error) {
          console.error("Stream reader error:", error);
          controller.error(error);
        }
      }
    });

    return new Response(stream, {
      headers: { 
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive"
      },
    });
  } catch (error) {
    console.error("Chat Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
