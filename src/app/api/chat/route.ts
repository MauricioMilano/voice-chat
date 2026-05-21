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
      }),
    });

    if (!llmResponse.ok) {
      throw new Error("LLM failed");
    }

    const llmResult = await llmResponse.json();
    const assistantText = llmResult.choices[0].message.content;

    // 3. TTS: Get audio from Python sidecar
    const ttsResponse = await fetch(`${SIDECAR_URL}/tts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: assistantText }),
    });

    if (!ttsResponse.ok) {
      throw new Error("TTS failed");
    }

    const audioBlob = await ttsResponse.blob();
    const audioArrayBuffer = await audioBlob.arrayBuffer();
    const audioBase64 = Buffer.from(audioArrayBuffer).toString("base64");

    return NextResponse.json({
      userText,
      assistantText,
      audio: audioBase64,
    });
  } catch (error) {
    console.error("Chat Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
