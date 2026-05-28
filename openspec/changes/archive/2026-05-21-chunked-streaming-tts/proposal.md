## Why

The current Voice AI Assistant handles TTS in a blocking manner, generating the entire audio response only after the LLM has finished generating the text. This results in significant perceived latency for users. Additionally, the existing TTS implementation is currently failing due to missing model files and incorrect binary invocation path for Piper TTS.

## What Changes

- **Streaming LLM Response**: Modify the backend chat route to stream tokens from the LLM.
- **Chunked TTS Processing**: Implement a mechanism to split streaming text into manageable chunks (e.g., sentences) and generate audio for each chunk sequentially.
- **Frontend Audio Queue**: Update the frontend to handle a stream of audio chunks and play them back seamlessly in an ordered queue.
- **Reliable Piper Invocation**: Fix the sidecar to correctly invoke Piper using `python -m piper` and ensure it handles sequential chunk synthesis efficiently.

## Capabilities

### New Capabilities
- `chunked-tts-streaming`: Ability to process text streams and convert them into sequential audio chunks for immediate playback.

### Modified Capabilities
- `voice-chat`: Update requirements to support low-latency streaming responses instead of full message-based delivery.

## Impact

- **`src/app/api/chat/route.ts`**: Will be refactored to handle streaming and chunking.
- **`sidecar/tts.py`**: Will be updated to support chunked synthesis and fix the Piper invocation.
- **`src/hooks/use-speech.ts`**: Will be updated with an audio playback queue and streaming fetch logic.
- **Sidecar API**: New streaming or sequential chunk endpoint behavior.
