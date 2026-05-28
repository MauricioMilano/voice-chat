## 1. Settings Layer

- [x] 1.1 Add `ttsEnabled: boolean` to `SettingsContextType` in `use-settings.tsx`
- [x] 1.2 Add `setTtsEnabled: (enabled: boolean) => void` to `SettingsContextType`
- [x] 1.3 Initialize `ttsEnabled` state with `useState(true)` (default on)
- [x] 1.4 Add `ttsEnabled` to `saveSettings()` localStorage persistence
- [x] 1.5 Add `ttsEnabled` to cookie sync in `saveSettings()` (`document.cookie`)
- [x] 1.6 Add `ttsEnabled` and `setTtsEnabled` to the Context Provider value object

## 2. Settings Modal UI

- [x] 2.1 Import `Switch` component in `settings-modal.tsx` (already imported)
- [x] 2.2 Destructure `ttsEnabled` and `setTtsEnabled` from `useSettings()`
- [x] 2.3 Add TTS toggle switch to the **Behavior** tab, below `showStats` switch
- [x] 2.4 Use label "Voice Output" with subtitle "Play AI responses as audio"
- [x] 2.5 Apply Pinterest design system styling (rounded-lg, border-hairline, spacing consistent with neighboring toggles)

## 3. Speech Hook Changes

- [x] 3.1 In `use-speech.ts`, add `ttsEnabled` to the return value of `getRequestSettings()`
- [x] 3.2 Add `ttsEnabled: boolean` to the request body in `sendAudioToBackend()`
- [x] 3.3 Add `ttsEnabled: boolean` to the request body in `sendTextToBackend()`

## 4. API Route Updates

- [ ] 4.1 In `route.ts`, extract `ttsEnabled` from `body` JSON (default `true`)
- [ ] 4.2 Pass `ttsEnabled` as argument to `runAgenticPipeline()`

## 5. Pipeline Changes

- [x] 5.1 Update `runAgenticPipeline` signature to accept `produceTTS: boolean`
- [x] 5.2 Pass `produceTTS` to `consumeLLMStream()` call at line 198
- [x] 5.3 Update `consumeLLMStream` signature to accept `produceTTS: boolean`
- [x] 5.4 Gate `synthesizeText()` call in `flush()` with `if (!produceTTS) return`
- [x] 5.5 When TTS is disabled, `flush()` still sends `{ type: "text", text, audio: "", timings: [] }`

## 6. Verification

- [x] 6.1 Run `pnpm lint` to check for linting errors
- [ ] 6.2 Test TTS enabled: speak input, verify audio plays and word highlighting works
- [ ] 6.3 Test TTS disabled: speak input, verify text appears without audio and no highlighting
- [ ] 6.4 Verify setting persists across page reload