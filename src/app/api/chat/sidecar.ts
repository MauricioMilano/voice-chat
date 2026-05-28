export async function transcribeAudio(
  audioBlob: Blob,
  sidecarUrl: string
): Promise<{ text: string; words: any[] }> {
  const formData = new FormData();
  formData.append("audio", audioBlob, "audio.webm");

  const response = await fetch(`${sidecarUrl}/stt`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error("STT failed");
  }

  return await response.json();
}

export async function synthesizeText(
  text: string,
  sidecarUrl: string,
  voice?: string
): Promise<{ audio: string; timings: any[] }> {
  const response = await fetch(`${sidecarUrl}/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice }),
  });

  if (!response.ok) {
    throw new Error("TTS failed");
  }

  const result = await response.json();
  return {
    audio: result.audio,
    timings: result.timings || []
  };
}
