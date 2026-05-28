## Context

The voice interface has TTS always enabled — `produceTTS` is hardcoded to `true` in `pipeline.ts:201`. The `synthesizeText()` call in `flush()` happens on every text chunk regardless of user preference. Users currently cannot disable audio output.

The settings system (`use-settings.tsx`) already persists user preferences in localStorage and exposes them via React Context. The Settings Modal already has a **Behavior** tab with toggles for `showChatHistory` and `showStats`.

## Goals / Non-Goals

**Goals:**
- Add a TTS toggle to the Behavior tab in Settings Modal
- Persist `ttsEnabled` in localStorage alongside other settings
- Pass `ttsEnabled` through the request chain: settings → speech hook → API route → pipeline
- Disable TTS synthesis when the flag is false, resulting in clean text-only output

**Non-Goals:**
- Do not change TTS streaming behavior (chunking, timing, etc.)
- Do not add per-agent TTS settings — global toggle only
- Do not modify the sidecar service

## Decisions

### Decision: `produceTTS` becomes a per-request parameter, not a constant

**Chosen approach**: Pass `ttsEnabled` from the API route to `runAgenticPipeline` as the `produceTTS` argument.

**Alternative considered**: Gate TTS in the frontend by not calling `playAudio()`. This was rejected because it would still hit the sidecar `/tts` endpoint on every chunk, wasting CPU and network resources.

**Rationale**: Skipping `synthesizeText()` entirely when TTS is disabled avoids unnecessary sidecar calls.

### Decision: Settings propagation path

```
localStorage
    ↓ (read at request time)
use-speech.ts → getRequestSettings() → body JSON
    ↓
/api/chat route.ts → reads body.ttsEnabled → passes to runAgenticPipeline
    ↓
pipeline.ts → consumeLLMStream(..., ttsEnabled)
```

**Rationale**: Reuses the existing `getRequestSettings()` pattern in `use-speech.ts` which already reads localStorage at request time. No new state management needed — the setting flows through the existing request bodies.

### Decision: Behavior tab placement

The toggle goes in the **Behavior** tab alongside `showChatHistory` and `showStats`, not in the **API** tab or a new dedicated tab.

**Rationale**: TTS is a behavioral preference (like chat history visibility), not an API configuration. The Behavior tab is the natural home.

### Decision: What "text-only mode" means

When `ttsEnabled: false`:
- Pipeline sends `{ type: "text", text, audio: "", timings: [] }` — empty audio, empty timings
- Frontend's `playAudio()` queues empty audio — effectively a no-op
- `WordHighlighter` receives `playingWord: null` (since no audio plays to trigger timing updates)
- Text appears in bubbles without audio, without highlighting

**Rationale**: This is the cleanest text-only mode. No additional frontend state needed — the UI simply receives empty audio fields.

## Risks / Trade-offs

[Risk] Users who relied on TTS being always on may forget it's a setting and wonder why audio stopped.
→ **Mitigation**: The toggle should have a clear label like "Enable Voice Output" with a subtitle like "Play AI responses as audio".

[Risk] If `ttsEnabled` is not properly initialized in `use-settings.tsx`, it could be `undefined` and evaluate as `false` unintentionally.
→ **Mitigation**: Default to `true` in the useState initializer so the default behavior is unchanged.

[Risk] Cookie-based settings persistence (`document.cookie = ...`) happens in `saveSettings()` but doesn't include `ttsEnabled`.
→ **Mitigation**: Add `ttsEnabled` to the cookie setting calls in `saveSettings()` to keep cookie + localStorage in sync.

## Migration Plan

1. Add `ttsEnabled` to `SettingsContextType` and `useSettings()` state with default `true`
2. Add `setTtsEnabled` setter
3. Add `ttsEnabled` to localStorage persistence in `saveSettings()`
4. Add to cookie sync in `saveSettings()`
5. Add toggle switch to Behavior tab in `settings-modal.tsx`
6. Add `ttsEnabled` to `getRequestSettings()` in `use-speech.ts`
7. Add `ttsEnabled` to request body in `sendAudioToBackend` and `sendTextToBackend`
8. Update `route.ts` to read `body.ttsEnabled` and pass to `runAgenticPipeline`
9. Update `runAgenticPipeline` signature to accept `produceTTS: boolean`
10. Pass `produceTTS` to `consumeLLMStream` and gate `synthesizeText()` calls

No rollback needed — the default is `true` (existing behavior unchanged). Rollback is simply toggling the setting back on.

## Open Questions

- Should the toggle label say "Voice Output" or "Text-to-Speech" or something else? The existing switches use plain language — follow that pattern.
- Do we want a keyboard shortcut to toggle TTS quickly? Not in scope for this change, but worth noting for future.