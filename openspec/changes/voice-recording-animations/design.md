## Context

The current `VoiceInterface` handles recording and speech processing using `useSpeech` which exposes `isRecording` and `isProcessing` states. The UI, while functional, lacks organic, Pinterest-style feedback. We want the user to *feel* the system listening and processing through fluid animations. `animejs` is chosen because it allows precise timeline control, staggering, and morphing interpolation with physics-like easings (e.g. spring).

## Goals / Non-Goals

**Goals:**
- Introduce a visual feedback layer representing `isRecording` and `isProcessing` states organically.
- Seamlessly transition between idle, recording, and processing states using `animejs`.
- Respect the Pinterest aesthetic: soft creams (`#f6f6f3`), pure whites, and the primary accent red (`#e60023`) gracefully applied dynamically to active elements.

**Non-Goals:**
- Audio-reactive (FFT) waveforms mapping literal frequencies; we want an abstracted organic pulse/wave instead of complex WebAudio frequency analysis for this MVP.
- Complex migrations of other UI elements outside the `VoiceInterface` controls.

## Decisions

- **Use Anime.js for UI Animations:**
  - *Rationale*: Anime.js provides robust easing functions (`spring(1, 80, 10, 0)`), excellent support for morphing properties like `borderRadius`, `transform`, and `opacity`, and is lighter-weight and simpler to integrate than Framer Motion for highly specific, multi-step timeline orchestrations.
  - *Alternative considered*: Framer Motion (but would add heavy runtime React specific context just for one button effect) or raw CSS Keyframes (hard to stagger and dynamically pause/interpolate naturally).
- **Encapsulate Animation Logic:**
  - *Rationale*: Instead of polluting `voice-interface.tsx` with ref-heavy `useEffect` blobs, we will wrap the Mic button in a local wrapper or `useEffect` scoped purely to the `animeRef` elements to avoid constant React re-renders interfering with the timeline.
- **Morphing Border-Radius for "Organic Wave":**
  - *Rationale*: We achieve the "blob" visual by alternating the `borderRadius` CSS parameter (e.g., from `32px` to a 4-value varied border radius string like `60% 40% 30% 70%`) which is standard practice in CSS blob animations. 

## Risks / Trade-offs

- **Risk: Next.js SSR vs Anime.js runtime.** → *Mitigation*: Ensure `animejs` imports and instantiations operate inside `useEffect` logic so it strictly runs client-side.
- **Risk: Re-render disruptions on Anime timeline.** → *Mitigation*: Bind the morphing dots/waveform layers strictly via standard HTML `ref` and isolate their state variables so they are mutated only by `animejs` during `isProcessing`/`isRecording`.
