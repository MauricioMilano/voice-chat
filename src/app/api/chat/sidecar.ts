export async function transcribeAudio(
  audioBlob: Blob,
  sidecarUrl: string
): Promise<string> {
  const formData = new FormData();
  formData.append("audio", audioBlob, "audio.webm");

  const response = await fetch(`${sidecarUrl}/stt`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error("STT failed");
  }

  const result = await response.json();
  return result.text as string;
}

export async function synthesizeText(
  text: string,
  sidecarUrl: string,
  voice?: string
): Promise<string> {
  const response = await fetch(`${sidecarUrl}/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice }),
  });

  if (!response.ok) {
    throw new Error("TTS failed");
  }

  const blob = await response.blob();
  const arrayBuffer = await blob.arrayBuffer();
  return Buffer.from(arrayBuffer).toString("base64");
}
