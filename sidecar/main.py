import io
import os
import base64
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
from fastapi import FastAPI, UploadFile, File
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from stt import Transcriber
from tts import Synthesizer

app = FastAPI()

# Add CORS support
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize models
stt_engine = Transcriber()
tts_engine = Synthesizer()

@app.post("/stt")
async def speech_to_text(audio: UploadFile = File(...)):
    audio_bytes = await audio.read()
    if not audio_bytes or len(audio_bytes) < 100:
        return {"text": "", "words": []}
    result = stt_engine.transcribe(audio_bytes)
    if result["text"]:
        print(f"STT TRANSCRIPTION: {result['text']}")
    else:
        print(f"STT: No speech detected in audio ({len(audio_bytes)} bytes)")
    return result

@app.get("/voices")
async def list_voices():
    voices = []
    current_dir = os.path.dirname(os.path.abspath(__file__))
    voices_dir = os.path.join(current_dir, "voices")
    if os.path.exists(voices_dir):
        for file in os.listdir(voices_dir):
            if file.endswith(".onnx"):
                voices.append(file[:-5])
    return {"voices": sorted(voices)}

@app.post("/tts")
async def text_to_speech(data: dict):
    text = data.get("text", "")
    voice = data.get("voice") # Optional voice override
    if not text:
        return JSONResponse({"error": "No text provided"}, status_code=400)
    
    audio_stream, timings = tts_engine.synthesize(text, model_name=voice)
    
    # Converta para base64 para enviar junto com os metadados
    audio_content = audio_stream.read()
    audio_b64 = base64.b64encode(audio_content).decode('utf-8')
    
    return {
        "audio": audio_b64,
        "timings": timings,
        "format": "wav"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
