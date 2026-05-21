import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const SIDECAR_URL = process.env.SIDECAR_URL || "http://localhost:8000";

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
          { role: "system", content: "Você é um assistente de IA conversacional prestativo. Responda sempre em Português (Brasil). Mantenha suas respostas concisas e amigáveis para interação por voz." },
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

    const stream = new ReadableStream({
      async start(controller) {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n");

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

                    // Check for sentence boundaries
                    if (/[.!?\n]/.test(content)) {
                      const textToSynthesize = currentChunk.trim();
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

          // Handle any remaining text
          if (currentChunk.trim()) {
            try {
              const ttsResponse = await fetch(`${SIDECAR_URL}/tts`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text: currentChunk.trim() }),
              });
              if (ttsResponse.ok) {
                const audioBlob = await ttsResponse.blob();
                const audioArrayBuffer = await audioBlob.arrayBuffer();
                const audioBase64 = Buffer.from(audioArrayBuffer).toString("base64");
                controller.enqueue(JSON.stringify({
                  text: currentChunk.trim(),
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
