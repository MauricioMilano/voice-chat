## Why

The voice interface currently always generates TTS audio for AI responses. Users have no way to disable audio output and receive only text — useful for quiet environments, testing, or preference. Adding a TTS toggle gives users control over this behavior.

## What Changes

- New `ttsEnabled` setting persisted in localStorage alongside other settings
- Toggle switch added to the **Behavior** tab in the Settings Modal
- Setting passed to the `/api/chat` endpoint per-request
- Pipeline conditionally calls `synthesizeText()` based on the `ttsEnabled` flag
- When disabled: AI responses render as plain text, no audio generation, no word highlighting

## Capabilities

### New Capabilities
- `tts-toggle`: Control to enable or disable text-to-speech synthesis for AI responses. When disabled, the pipeline skips TTS synthesis entirely and sends empty audio strings, resulting in text-only mode on the client.

### Modified Capabilities
- `chunked-tts-streaming`: No requirement changes — this change adds a control to the existing TTS behavior, not a change to the streaming behavior itself.

## Impact

- **Frontend**: `use-settings.tsx` adds `ttsEnabled` state; `settings-modal.tsx` adds switch in Behavior tab; `use-speech.ts` passes setting to API
- **API Route**: `route.ts` forwards `ttsEnabled` to `runAgenticPipeline`
- **Pipeline**: `pipeline.ts` accepts `produceTTS` as a per-request boolean instead of hardcoded `true`
- **Sidecar**: No changes — TTS synthesis is simply skipped when disabled