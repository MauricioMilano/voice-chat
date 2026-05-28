# Design: Dynamic Voice Selection per Agent

## Architecture Overview

The voice selection logic spans from the UI down to the Python sidecar's synthesis engine.

```mermaid
graph TD
    UI[Settings Modal] -- GET /voices --> SidecarAPI[Sidecar /voices]
    UI -- Save voiceProfile --> LocalStorage[(LocalStorage)]
    SpeechHook[useSpeech] -- voiceProfile --> ChatAPI[Next.js API /chat]
    ChatAPI -- voice param --> SidecarAPI[Sidecar /tts]
    SidecarAPI -- Load .onnx --> Piper[Piper TTS Engine]
```

## Backend Changes (Python Sidecar)

### `sidecar/tts.py`
- Refactor `Synthesizer` to handle multiple models.
- Implement a simple `LRU cache` or a dictionary to store `PiperVoice` instances once loaded to avoid repeated disk I/O.
- The `synthesize` method will now accept a `model_id` parameter.

### `sidecar/main.py`
- Add a new GET route `/voices` that returns a list of available `.onnx` files (stripping the extension).
- Update the `/tts` POST route to accept an optional `voice` parameter in the JSON body.

## Middleware Changes (Next.js)

### `src/app/api/chat/sidecar.ts`
- Update `synthesizeText` to accept a `voice` parameter and pass it to the sidecar.

### `src/app/api/chat/pipeline.ts`
- Pass the `voiceProfile` from the agent configuration to the `synthesizeText` function.

## Frontend Changes

### `src/hooks/use-agents.ts`
- Ensure `voiceProfile` reflects the actual model name selected by the user.

### `src/components/settings-modal.tsx`
- Fetch available voices from the sidecar on component mount or when the "Agents" tab is opened.
- Replace the text input for `voiceProfile` with a `Select` component populated with the discovered voices.
