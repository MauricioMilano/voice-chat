## 1. Setup and Dependencies

- [x] 1.1 Install `animejs` and `@types/animejs` via package manager (e.g. `pnpm install animejs` and `pnpm install -D @types/animejs`).

## 2. Component Structure

- [x] 2.1 Refactor the Microphone button in `src/components/voice-interface.tsx`. Extract or wrap the button logic with a new `relative` container designed to hold the animation layers behind the main button.
- [x] 2.2 Create the DOM elements for the "recording blob" and the "processing dots" inside the wrapper, applying foundational Tailwind classes (e.g., `bg-primary/20` for blob, standard reds for dots) with `opacity-0` and `hidden` properties as defaults.

## 3. Organic Recording State

- [x] 3.1 Initialize an `animejs` instance for the organic wave state using `useEffect`.
- [x] 3.2 Bind the `isRecording` state to trigger the wave timeline: smoothly fading it in and morphing the `borderRadius` dynamically in an infinite alternate loop.
- [x] 3.3 Ensure the transition gracefully halts and resets `opacity` to 0 when `isRecording` switches to false.

## 4. Processing state transition

- [x] 4.1 Initialize an `animejs` instance for the processing state dots loader.
- [x] 4.2 Bind the `isProcessing` state to trigger the loading morph: shifting the wave's container into a resting state while staggering the bounce animation of the 3 dots inside the wrapper.
- [x] 4.3 Ensure the entire wrapper cleanly fades out and resets back to pure idle when `isProcessing` goes false without a subsequent `isRecording` trigger.

## 5. Polish and Verification

- [x] 5.1 Verify that transitions between Idle, Recording, and Processing are visually seamless with no harsh jumps.
- [x] 5.2 Validate that the new wrapper does not break the click targets or accessibility dimensions of the actual Microphone button.