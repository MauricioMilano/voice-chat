import io
import logging
import os
import sys

logging.basicConfig(level=logging.INFO)
_log = logging.getLogger(__name__)


def _add_nvidia_dll_dirs():
    """On Windows, register nvidia CUDA DLL directories so they can be found.

    Uses both os.add_dll_directory() (Python loader) and os.environ["PATH"]
    (ctranslate2's own LoadLibrary calls) so DLLs are found during lazy
    CUDA initialisation that happens on the first inference call.
    Searches sys.path so it works inside virtual environments too.
    """
    if sys.platform != "win32":
        return
    dll_dirs = []
    seen = set()
    for path_dir in sys.path:
        if not path_dir or path_dir in seen:
            continue
        seen.add(path_dir)
        nvidia_dir = os.path.join(path_dir, "nvidia")
        if not os.path.isdir(nvidia_dir):
            continue
        _log.info(f"Found nvidia package dir: {nvidia_dir}")
        for lib_name in os.listdir(nvidia_dir):
            bin_dir = os.path.join(nvidia_dir, lib_name, "bin")
            if os.path.isdir(bin_dir) and bin_dir not in seen:
                seen.add(bin_dir)
                dll_dirs.append(bin_dir)
    if dll_dirs:
        for bin_dir in dll_dirs:
            os.add_dll_directory(bin_dir)
            _log.info(f"Registered DLL directory: {bin_dir}")
        os.environ["PATH"] = os.pathsep.join(dll_dirs) + os.pathsep + os.environ.get("PATH", "")
        _log.info(f"Prepended {len(dll_dirs)} nvidia bin dir(s) to PATH")
    else:
        _log.warning("No nvidia bin directories found — cublas64_12.dll may not be loadable")


_add_nvidia_dll_dirs()

from faster_whisper import WhisperModel

logger = logging.getLogger(__name__)

class Transcriber:
    def __init__(self, model_size="large-v3-turbo", device=None, compute_type=None):
        self.model_size = model_size
        
        # Detect device if not provided
        if device is None:
            # Check if CUDA is actually available via environment or presence of driver files
            # This avoids the "CUDA version insufficient" crash before it happens
            cuda_is_likely_available = os.path.exists("/proc/driver/nvidia/version") or \
                                     os.path.exists("/dev/nvidia0")
            
            self.device = "cuda" if cuda_is_likely_available else "cpu"
        else:
            self.device = device
            
        if compute_type is None:
            self.compute_type = "float16" if self.device == "cuda" else "int8"
        else:
            self.compute_type = compute_type
            
        self.model = None
        self._initialize_model()

    def _initialize_model(self):
        try:
            logger.info(f"Initializing WhisperModel (device={self.device}, compute_type={self.compute_type})")
            self.model = WhisperModel(self.model_size, device=self.device, compute_type=self.compute_type)
            logger.info(f"WhisperModel ready on {self.device}.")
        except Exception as e:
            if self.device == "cuda":
                logger.warning(f"CUDA initialization failed, retrying on CPU: {e}")
                self._fallback_to_cpu()
            else:
                logger.error(f"Failed to initialize WhisperModel on CPU: {e}")
                raise e

    def _fallback_to_cpu(self):
        logger.info("Falling back to CPU initialization.")
        self.device = "cpu"
        self.compute_type = "int8"
        try:
            self.model = WhisperModel(self.model_size, device="cpu", compute_type="int8")
            logger.info("WhisperModel initialized successfully on CPU.")
        except Exception as e:
            logger.error(f"Critical failure: Could not initialize WhisperModel even on CPU: {e}")
            raise e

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
                word_timestamps=True,
            )
            
            all_words = []
            segment_texts = []
            for segment in segments:
                segment_texts.append(segment.text)
                if segment.words:
                    for w in segment.words:
                        all_words.append({
                            "word": w.word.strip(),
                            "start": round(w.start, 3),
                            "end": round(w.end, 3),
                            "probability": round(w.probability, 2)
                        })
            
            text = " ".join(segment_texts).strip()
            return {"text": text, "words": all_words}
        except Exception as e:
            logger.error(f"Transcription error: {e}")
            if self.device == "cuda":
                logger.info("Error occurred using CUDA. Switching to CPU for future requests.")
                self._fallback_to_cpu()
                # Retry once with CPU
                return self.transcribe(audio_bytes)
            return {"text": "", "words": []}
