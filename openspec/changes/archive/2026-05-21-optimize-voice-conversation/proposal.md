# Proposal: Optimize Voice Conversation

## Why
The current voice interaction experience has suboptimal naturalness due to:
1.  **Strict Chunking:** The system only chunks text at hard sentence boundaries (.!?), causing significant latency for long sentences.
2.  **Visual Processing for Audio:** The LLM often outputs Markdown (bolding, lists, etc.), which the Piper TTS engine tries to interpret literally, leading to unnatural reading.
3.  **Lack of Natural Pauses:** Long explanations are delivered in large blocks instead of being broken up at commas or other short pauses, reducing the "conversational" feel.

## What
Refine the chunking logic and system prompt to ensure responses are delivered as plain text and broken into natural, synthesizable segments.

- **Refined Chunking Logic:** Introduce "soft" breaks for long clauses (commas, semi-colons) when a character threshold is met.
- **Voice-Optimized Prompt:** Update the system prompt to explicitly request plain text, conversational delivery, and the avoidance of all Markdown.
- **Markdown Stripper:** Add a backend fallback to strip common Markdown symbols from chunks before sending them to the TTS engine.

## Impact
- `src/app/api/chat/route.ts`: Update chunking logic and system prompt.
- `openspec/specs/chunked-tts-streaming/spec.md`: Potential update to requirements to include soft breaks.

## Risks
- **Over-chunking:** If thresholds are too low, the speech might feel too fragmented.
- **Prompt Hallucination:** The LLM might still occasionally output Markdown despite instructions.
