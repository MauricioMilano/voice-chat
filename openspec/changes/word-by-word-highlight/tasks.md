# Tasks: Word-by-Word Text Highlighting

## Phase 1: Sidecar (Python) Enhancements

- [x] **STT Timestamps**: Modify `sidecar/stt.py` to enable `word_timestamps=True` in `faster-whisper`.
- [x] **TTS Heuristic**: Implement `estimate_word_timings` in `sidecar/tts.py` to calculate word offsets based on audio duration.
- [x] **API Update**: Update `sidecar/main.py` to return the metadata.

## Phase 2: Frontend Infrastructure

- [x] **Hook State**: Add `playingWordIndex` and `currentTimings` state to `useSpeech.ts`.
- [x] **Playback Sync**: Implement the `syncLoop` using `requestAnimationFrame` to update the index based on `audioContext.currentTime`.
- [x] **NDJSON Extension**: Update the stream consumer in `useSpeech.ts` to parse the new timing data from the `text` events.

## Phase 3: UI Implementation

- [x] **Highlighter Component**: Create a `WordHighlighter` component that renders a string as a list of interactive spans.
- [x] **Styling**: Apply Pinterest Red (`#e60023`) background and white text for active states.
- [x] **Agent Integration**: Connect the assistant message display in the chat UI to the highlighting logic.

## Phase 4: Validation

- [ ] **Stress Test**: Verify timing accuracy with long sentences and different voices.
- [ ] **Visual Audit**: Ensure the `rounded-md` (16px equivalent) and shadow match the `DESIGN.md` specs.
