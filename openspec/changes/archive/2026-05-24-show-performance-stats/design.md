## Context

The current voice interface handles recording, transcription (STT), streaming AI response (LLM), and audio playback (TTS). However, there is no instrumentation to measure the latency of these steps, making it hard to evaluate performance improvements or identify bottlenecks.

## Goals / Non-Goals

**Goals:**
- Provide real-time latency metrics for the most recent conversation turn.
- Measure Time-to-First-Word (TTFW), STT decoding time, total AI response time, and total cumulative voice duration.
- Allow users to toggle this feature via Settings.

**Non-Goals:**
- Historical analytics/persistence of stats across sessions.
- Detailed breakdown of individual tool call latencies (this is already partially handled in `ToolCallRow`, but aggregate turn stats will be new).
- Measuring network round-trip time separately from processing.

## Decisions

### 1. Stats State Management
We will introduce a `TurnStats` interface and state in `useSpeech`.
**Rationale:** `useSpeech` already coordinates the entire pipeline. It is the natural place to capture timestamps for start, STT resolution, first audio receipt, and completion.

### 2. High-Precision Timing
Use `performance.now()` instead of `Date.now()`.
**Rationale:** Provides sub-millisecond precision, which is essential for measuring fast STT/TTS operations.

### 3. Voice Duration Calculation
Calculate voice duration by summing `buffer.duration` of every `AudioBuffer` decoded by `audioContext.decodeAudioData`.
**Rationale:** This gives the actual acoustic length of the speech, regardless of playback speed or system buffering.

### 4. Component Architecture
Create a `PerformanceStats` component in `src/components/voice-interface.tsx`.
**Rationale:** Keeping it as a separate functional component makes it easier to style and hide/show based on the `showStats` setting.

## Risks / Trade-offs

- **[Risk]** Overlapping Turns → **Mitigation**: Reset stats at the start of every `sendAudioToBackend` or `sendTextToBackend` call.
- **[Risk]** Measurement Overhead → **Mitigation**: `performance.now()` call is extremely cheap; no impact on performance.
- **[Risk]** Accuracy with Review Mode → **Mitigation**: As per user request, we focus on the "hit button" to "heard response" flow, skipping review mode logic for now (assuming it's disabled or the timer starts after confirmation).
