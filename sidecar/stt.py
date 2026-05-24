import io
import logging
import os
from faster_whisper import WhisperModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class Transcriber:
    def __init__(self, model_size="large-v3", device="cuda", compute_type="float16"):
        self.model_size = model_size
        self.device = device
        self.compute_type = compute_type
        self.model = None
        self._initialize_model()

    def _initialize_model(self):
        try:
            logger.info(f"Attempting to initialize WhisperModel with device={self.device}, compute_type={self.compute_type}")
            self.model = WhisperModel(self.model_size, device=self.device, compute_type=self.compute_type)
            # Try a dummy transcription to force load libraries
            logger.info("WhisperModel initialized. Testing CUDA libraries...")
            # We don't actually transcribe here to avoid delay, 
            # but we'll catch the error in the first real transcription.
            logger.info("WhisperModel ready.")
        except Exception as e:
            logger.error(f"Failed to initialize WhisperModel with CUDA: {e}")
            self._fallback_to_cpu()

    def _fallback_to_cpu(self):
        logger.info("Falling back to CPU initialization.")
        self.device = "cpu"
        self.compute_type = "int8"
        self.model = WhisperModel(self.model_size, device="cpu", compute_type="int8")
        logger.info("WhisperModel initialized successfully on CPU.")

    def transcribe(self, audio_bytes):
        try:
            if self.model is None:
                self._initialize_model()
            
            audio_file = io.BytesIO(audio_bytes)
            segments, info = self.model.transcribe(
                audio_file,
                language="pt",
                beam_size=10,
                vad_filter=True,
                vad_parameters=dict(min_silence_duration_ms=500),
                condition_on_previous_text=True,
                initial_prompt="Transcrição em português brasileiro.",
            )
            text = " ".join([segment.text for segment in segments]).strip()
            return text
        except Exception as e:
            logger.error(f"Transcription error: {e}")
            if self.device == "cuda":
                logger.info("Error occurred using CUDA. Switching to CPU for future requests.")
                self._fallback_to_cpu()
                # Retry once with CPU
                return self.transcribe(audio_bytes)
            return ""
