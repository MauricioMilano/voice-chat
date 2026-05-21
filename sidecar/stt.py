import io
from faster_whisper import WhisperModel

class Transcriber:
    def __init__(self, model_size="tiny", device="cuda", compute_type="float16"):
        # We use tiny for speed as requested. 
        # Device is cuda for RTX 3060.
        self.model = WhisperModel(model_size, device=device, compute_type=compute_type)

    def transcribe(self, audio_bytes):
        audio_file = io.BytesIO(audio_bytes)
        segments, info = self.model.transcribe(audio_file, beam_size=5)
        text = " ".join([segment.text for segment in segments]).strip()
        return text
