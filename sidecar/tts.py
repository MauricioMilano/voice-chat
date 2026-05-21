import io
import wave
import os
from piper.voice import PiperVoice

class Synthesizer:
    def __init__(self):
        # Determine the directory of the current script (sidecar/)
        self.current_dir = os.path.dirname(os.path.abspath(__file__))
        self.model_path = os.path.join(self.current_dir, "pt_BR-faber-medium.onnx")
        self.config_path = os.path.join(self.current_dir, "pt_BR-faber-medium.onnx.json")
        
        # Verify model files exist
        if not os.path.exists(self.model_path):
            print(f"CRITICAL: TTS model file not found at {self.model_path}")
            print(f"Please ensure the {os.path.basename(self.model_path)} model is in the sidecar/ directory.")
            self.voice = None
        else:
            try:
                # Load the piper voice once for better performance
                # If config_path doesn't exist, PiperVoice.load will try to find it automatically
                actual_config = self.config_path if os.path.exists(self.config_path) else None
                self.voice = PiperVoice.load(self.model_path, config_path=actual_config)
                print(f"TTS voice loaded successfully from {self.model_path}")
            except Exception as e:
                print(f"TTS Model Load Exception: {e}")
                self.voice = None

    def synthesize(self, text):
        if not self.voice:
            print("TTS synthesize failed: Voice model not loaded.")
            return io.BytesIO(b"")

        output_buffer = io.BytesIO()
        try:
            # Use the library's synthesize_wav method which is more robust than CLI on Windows
            with wave.open(output_buffer, "wb") as wav_file:
                self.voice.synthesize_wav(text, wav_file)
            
            output_buffer.seek(0)
            return output_buffer
        except Exception as e:
            print(f"TTS Synthesis Exception: {e}")
            return io.BytesIO(b"")
