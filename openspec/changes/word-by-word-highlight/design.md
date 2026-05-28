# Design: Word-by-Word Text Highlighting

## Architecture Overview

The highlighting system requires a tight synchronization loop between the audio playback and the UI state.

```mermaid
graph TD
    SC[Sidecar Python] -- Audio + Timings --> API[Next.js API]
    API -- NDJSON Stream --> Hook[useSpeech Hook]
    Hook -- audioContext.currentTime --> State[Active Word Index]
    State -- Highlight Info --> UI[Message Component]
    UI -- bg-[#e60023] text-white --> Screen[User Screen]
```

## Backend Changes (Python Sidecar)

### `sidecar/stt.py`
- Update `transcribe()` to use `word_timestamps=True`.
- Structure the output as a list of word objects: `{"word": str, "start": float, "end": float}`.

### `sidecar/tts.py`
- Since `piper-tts` doesn't provide word-level timings natively, implement a **Duration-Based Heuristic**:
  - Calculate the total audio duration of the generated WAV.
  - Distribute that duration across words based on character count ratios.
  - Return the estimated `word_timings`.

### `sidecar/main.py`
- Update the `/tts` endpoint to return a JSON object containing the base64 audio AND the timing metadata instead of a raw audio stream, or use a multi-part/streaming response.

## Frontend Changes

### `src/hooks/use-speech.ts`
- Add state to track `activeWordIndex`.
- Implement a `requestAnimationFrame` loop that checks the `AudioContext`'s `currentTime` against the timing list for the current playing audio block.

### Component Logic
- Wraps the assistant's message text in a component that splits the string into individual `<span>` elements.
- Applies the following Tailwind classes to the active word:
  - Base: `px-1 rounded-md transition-all duration-150`
  - Active: `bg-[#e60023] text-white shadow-md scale-105`
  - Inactive: `text-neutral-600`

## Sincronização
- For TTS streaming, we must ensure the timing metadata for each "chunk" of audio is sent along with that chunk so the frontend can queue them together.
