## 1. Python Sidecar Updates

- [x] 1.1 Update `sidecar/tts.py` to use `python -m piper` for reliable invocation
- [x] 1.2 Implement sequential chunk synthesis in `sidecar/main.py` if necessary or ensure `/tts` endpoint handles rapid sequential calls efficiently
- [x] 1.3 Verify model path existence and add basic error reporting for missing models

## 2. Next.js Backend (API Chat)

- [x] 2.1 Refactor `src/app/api/chat/route.ts` to support LLM streaming
- [x] 2.2 Implement sentence-based chunking logic for the incoming text stream
- [x] 2.3 Set up sequential POST requests to `${SIDECAR_URL}/tts` for each identified sentence chunk
- [x] 2.4 Update the API to return a stream of objects (e.g., `{ text, audio }`) to the frontend

## 3. Frontend Hooks and UI

- [x] 3.1 Update `src/hooks/use-speech.ts` to handle streaming fetch responses
- [x] 3.2 Implement an `audioQueue` in `use-speech.ts` to manage sequential playback
- [x] 3.3 Ensure `playAudio` works with partial chunks without cutting off previous audio
- [x] 3.4 Update `VoiceInterface.tsx` to display tokens as they arrive for better user feedback

## 4. Testing and Optimization

- [x] 4.1 Verify seamless playback with multiple sentences
- [x] 4.2 Test latency from "last user word" to "first AI word"
- [x] 4.3 Handle edge cases like very short sentences or network interruptions during streaming
