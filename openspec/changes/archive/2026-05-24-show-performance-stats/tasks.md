## 1. Settings & State Infrastructure

- [x] 1.1 Add `showStats` boolean to `SettingsContext` and persist to `localStorage` in `src/hooks/use-settings.tsx`.
- [x] 1.2 Add "Show Performance Stats" toggle switch to `src/components/settings-modal.tsx` (Behavior tab).
- [x] 1.3 Define `TurnStats` interface in `src/hooks/use-speech.ts` for tracking latencies.

## 2. Telemetry Implementation

- [x] 2.1 Initialize stats measurement (capture $T_0$) at the start of `sendAudioToBackend` in `src/hooks/use-speech.ts`.
- [x] 2.2 Calculate and store `sttDuration` after the `only_stt=true` fetch completes.
- [x] 2.3 Calculate and store `ttfw` (Time-to-First-Word) when the first audio-containing `text` event is processed.
- [x] 2.4 Calculate and store `aiTotalDuration` when the `final` stream event is received.
- [x] 2.5 Implement cumulative voice duration tracking by summing `audioBuffer.duration` during queue processing.

## 3. UI Display

- [x] 3.1 Create a `PerformanceStats` component in `src/components/voice-interface.tsx` to render the metrics.
- [x] 3.2 Conditionally render the `PerformanceStats` footer if `showStats` is enabled, showing ONLY the most recent turn's data.

## 4. Verification

- [x] 4.1 Verify that stats reset correctly when starting a new recording.
- [x] 4.2 Verify that stats are only displayed when the setting is enabled.
- [x] 4.3 Verify the accuracy of the durations (STT + AI + TTFW).
