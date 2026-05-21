import io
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
    text = stt_engine.transcribe(audio_bytes)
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
