# Tasks: Voice Conversation Optimization

## 1. Backend: API Chat Refactoring
- [x] **1.1 Update System Prompt:** Refactor the prompt in `src/app/api/chat/route.ts` to enforce plain text and conversational style.
- [x] **1.2 Create Sanitization Helper:** Add `sanitizeForTTS` function to clean text of Markdown markers and normalization.
- [x] **1.3 Implement Advanced Chunking:** Update the streaming loop in `route.ts` to handle hard breaks, soft breaks (with threshold), and length fallbacks.

## 2. Requirements & Specs
- [x] **2.1 Update Registry Spec:** Update `openspec/specs/chunked-tts-streaming/spec.md` to reflect the refined chunking criteria (soft breaks).

## 3. Validation
- [x] **3.1 Test with Long Responses:** Verify that long explanations are chunked at commas if they exceed the character threshold.
- [x] **3.2 Verify Markdown Removal:** Force the LLM to output a bold word and ensure the TTS synthesis clean text (no "asterisk asterisk").
- [x] **3.3 Latency Check:** Ensure the first chunk starts playing as soon as a hard or soft break is reached.
