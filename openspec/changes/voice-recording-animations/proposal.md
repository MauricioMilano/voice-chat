## Why

The current voice interface lacks organic visual feedback during recording and processing states. Adding fluid, Pinterest-inspired animations (like an expanding "wave" while recording and an organic morphing "loading" state) makes the application feel more alive, polished, and responsive to user interactions, thus fulfilling our core design specification.

## What Changes

- Introduce `animejs` for handling dynamic, interpolatable visual state changes.
- Add an expanding, soft-corner "wave" / "blob" effect behind the microphone button when `isRecording` is true.
- Add a smooth morphing animation transitioning the wave into a bouncy "loading" state (e.g. dots or a pulsing circle) when `isProcessing` is true.
- Expose the animations via a new dedicated component or tightly couple it to the main Mic button wrapper.

## Capabilities

### New Capabilities
- `voice-recording-feedback`: Defines the visual state requirements and feedback transitions during Voice recording and processing.

### Modified Capabilities

## Impact

- `src/components/voice-interface.tsx`: UI changes to wrap the Mic button logic with the animation elements.
- `package.json`: Addition of `animejs` (and `@types/animejs`).
