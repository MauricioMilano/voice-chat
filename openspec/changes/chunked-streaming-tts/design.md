## Context

The current system uses a monolithic request-response cycle for voice chat. The LLM generates the full text, which is then sent to a Python sidecar for TTS synthesis using Piper. This creates a delay equal to the LLM response time plus the TTS synthesis time.

## Goals / Non-Goals

**Goals:**
- Implement streaming LLM response in Next.js.
- Implement sentence-based chunking for TTS requests.
- Update the Python sidecar to support efficient sequential synthesis.
- Update the React frontend to play audio chunks seamlessly.
- Fix the `piper` invocation bug.

**Non-Goals:**
- Real-time full-duplex interruption (handling user talking over AI).
- Changing the STT implementation.
- Replacing Piper with a different TTS engine.

## Decisions

### 1. Sequential Sentence Chunking
**Decision**: Split the incoming LLM stream into sentences on the Next.js backend and fire off `fetch` requests to the sidecar for each sentence.
**Rationale**: Sentences provide a natural pause and sufficient context for high-quality TTS prosody. Streaming word-by-word to TTS would result in unnatural speech.
**Alternatives**: Fixed-length character chunks (unnatural breaks), whole response (current slow method).

### 2. Frontend Audio Playback Queue
**Decision**: Use a state-managed queue in the `useSpeech` hook. When a new audio chunk (Base64) arrives, append it to a queue. A playback loop ensures chunks are played in order.
**Rationale**: Browsers handle `AudioBufferSourceNode` well, but we need manual orchestration to ensure no gaps between sentences.
**Alternatives**: Web Audio API `AudioWorklet` (overkill for this case), consecutive `HTMLAudioElement` (harder to sync).

### 3. Sidecar Invocation via `python -m piper`
**Decision**: Change `subprocess` call to use `python -m piper`.
**Rationale**: The `piper-tts` package is installed in the Python environment, but the `piper` alias is not guaranteed in the system PATH. Using the module ensures it works within the existing `pip` environment.

## Risks / Trade-offs

- **[Risk] Out-of-order Chunks** → **Mitigation**: Simple indexing in the backend/frontend logic to ensure sentence 1 plays before sentence 2.
- **[Risk] Audio Gaps** → **Mitigation**: The playback queue will start decoding the "next" chunk while the "current" one is playing.
- **[Risk] Piper Performance** → **Mitigation**: Piper is very fast on CPU/GPU, but we should ensure the sidecar doesn't spawn too many concurrent processes.
