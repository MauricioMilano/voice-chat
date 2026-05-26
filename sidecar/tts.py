import io
import wave
import os
from piper.voice import PiperVoice

class Synthesizer:
    def __init__(self):
        # Determine the directory of the current script (sidecar/)
        self.current_dir = os.path.dirname(os.path.abspath(__file__))
        self.voices_dir = os.path.join(self.current_dir, "voices")
        os.makedirs(self.voices_dir, exist_ok=True)
        self.default_model = "pt_BR-faber-medium"
        self.voices = {} # Cache for loaded PiperVoice instances

    def get_voice(self, model_name: str):
        if not model_name:
            model_name = self.default_model
        
        # Strip .onnx if provided
        if model_name.endswith(".onnx"):
            model_name = model_name[:-5]

        if model_name in self.voices:
            return self.voices[model_name]

        model_path = os.path.join(self.voices_dir, f"{model_name}.onnx")
        config_path = os.path.join(self.voices_dir, f"{model_name}.onnx.json")

        if not os.path.exists(model_path):
            print(f"TTS Error: Model file not found at {model_path}")
            # Fallback to default if possible
            if model_name != self.default_model:
                return self.get_voice(self.default_model)
            return None

        try:
            actual_config = config_path if os.path.exists(config_path) else None
            voice = PiperVoice.load(model_path, config_path=actual_config)
            self.voices[model_name] = voice
            print(f"TTS voice '{model_name}' loaded successfully.")
            return voice
        except Exception as e:
            print(f"TTS Model Load Exception for {model_name}: {e}")
            return None

    def synthesize(self, text, model_name=None):
        voice = self.get_voice(model_name)
        if not voice:
            print("TTS synthesize failed: No voice model available.")
            return io.BytesIO(b""), []

        output_buffer = io.BytesIO()
        try:
            with wave.open(output_buffer, "wb") as wav_file:
                voice.synthesize_wav(text, wav_file)
            
            output_buffer.seek(0)
            
            # Estimate word timings
            with wave.open(output_buffer, "rb") as wav_file:
                frames = wav_file.getnframes()
                rate = wav_file.getframerate()
                duration = frames / float(rate)
            
            timings = self.estimate_word_timings(text, duration)
            output_buffer.seek(0)
            return output_buffer, timings
        except Exception as e:
            print(f"TTS Synthesis Exception: {e}")
            return io.BytesIO(b""), []

    def estimate_word_timings(self, text, total_duration):
        words = text.split()
        if not words:
            return []
        
        # Clean text for calculation (remove punctuation for length but keep it for display)
        import re
        total_chars = sum(len(re.sub(r'[^\w]', '', w)) or 1 for w in words)
        
        current_time = 0
        timings = []
        
        for w in words:
            clean_w = re.sub(r'[^\w]', '', w) or w
            # Give a bit more weight to longer words
            duration = (len(clean_w) / total_chars) * total_duration
            timings.append({
                "word": w,
                "start": round(current_time, 3),
                "end": round(current_time + duration, 3)
            })
            current_time += duration
            
        return timings
