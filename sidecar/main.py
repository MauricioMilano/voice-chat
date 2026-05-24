import io
import os
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
from fastapi import FastAPI, UploadFile, File
from fastapi.responses import StreamingResponse
from stt import Transcriber
from tts import Synthesizer

app = FastAPI()

# Initialize models
stt_engine = Transcriber()
tts_engine = Synthesizer()

@app.post("/stt")
async def speech_to_text(audio: UploadFile = File(...)):
    audio_bytes = await audio.read()
    if not audio_bytes or len(audio_bytes) < 100:
        return {"text": ""}
    text = stt_engine.transcribe(audio_bytes)
    if text:
        print(f"STT TRANSCRIPTION: {text}")
    else:
        print(f"STT: No speech detected in audio ({len(audio_bytes)} bytes)")
    return {"text": text}

@app.post("/tts")
async def text_to_speech(data: dict):
    text = data.get("text", "")
    if not text:
        return {"error": "No text provided"}, 400
    
    audio_stream = tts_engine.synthesize(text)
    return StreamingResponse(audio_stream, media_type="audio/wav")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
