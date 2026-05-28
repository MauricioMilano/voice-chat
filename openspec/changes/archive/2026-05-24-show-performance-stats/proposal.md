## Why

The application currently lacks visibility into the latency of the voice interaction pipeline. Users and developers cannot easily see how long STT, LLM response generation, and TTS playback take, making it difficult to optimize the experience or diagnose slow responses.

## What Changes

- Add a "Show Performance Stats" toggle in the Settings modal.
- Track metrics for the last turn: Time-to-First-Word (TTFW), STT decoding time, total AI response time, and total speaking time.
- Display a small footer below the last assistant message containing these metrics when enabled.
- Metrics are reset or updated for each new turn (last turn only).

## Capabilities

### New Capabilities
- `performance-telemetry`: Defines the requirements for capturing and displaying turn-based performance metrics (TTFW, STT, AI total, voice duration).

### Modified Capabilities
- `tool-call-ui`: Requirements may be updated to ensure consistency with how tool durations are reported in the new performance footer.

## Impact

- `src/hooks/use-settings.tsx`: New state for `showStats`.
- `src/components/settings-modal.tsx`: UI for toggling stats.
- `src/hooks/use-speech.ts`: Logic to capture performance timestamps during the audio processing and streaming flow.
- `src/components/voice-interface.tsx`: New UI component for the stats footer.
