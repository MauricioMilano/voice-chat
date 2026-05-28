# Tasks: Dynamic Voice Selection per Agent

## Phase 1: Sidecar (Python) Enhancements
- [x] Update `sidecar/tts.py` to support dynamic model loading and caching.
- [x] Implement `/voices` endpoint in `sidecar/main.py` to list `.onnx` files.
- [x] Update `/tts` endpoint in `sidecar/main.py` to accept a `voice` parameter.

## Phase 2: Backend (Next.js) Integration
- [x] Update `src/app/api/chat/sidecar.ts`: modify `synthesizeText` signature and implementation.
- [x] Update `src/app/api/chat/pipeline.ts`: pass `agent.voiceProfile` to the synthesis call.

## Phase 3: Frontend UI
- [x] Update `src/components/settings-modal.tsx`:
    - Add logic to fetch voices from sidecar (`localhost:8000/voices`).
    - Update Agent edit form to use a `Select` dropdown for voices.
- [x] Update `src/hooks/use-agents.ts`: verify default voice handling matches discovered voices.

## Phase 4: Verification
- [ ] Test switching agents and verify the voice changes in real-time.
- [ ] Verify that dropping a new `.onnx` file into `sidecar/` makes it appear in the UI.
