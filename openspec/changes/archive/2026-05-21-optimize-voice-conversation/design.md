# Design: Voice Conversation Optimization

## 1. System Prompt Refinement
The LLM system prompt in `src/app/api/chat/route.ts` will be updated to:
- **Tone:** Portuguese (Brazil), helpful, conversational.
- **Strict Constraints:** 
    - No Markdown (no `**`, `*`, `#`, `-`, `1.`).
    - Use full words instead of symbols (e.g., "por cento" instead of "%").
    - Use conversational transitions (e.g., "Primeiro...", "Além disso...") instead of lists.

## 2. Refined Chunking Logic
Modify the streaming logic in `src/app/api/chat/route.ts` to implement a dual-threshold chunking system:

### Chunking Regex
- **Hard Breaks:** `/[.!?\n]/` -> Process immediately.
- **Soft Breaks:** `/[;:,—]/` -> Process if `currentChunk.length > 50`.
- **Latency Fallback:** If `currentChunk.length > 100`, process at the next space ` ` if no punctuation is found.

### Flow diagram
```mermaid
graph TD
    A[New Token Arrival] --> B{Punctuation?}
    B -- "Hard (.!?)" --> C[Clean & Synthesize]
    B -- "Soft (,;:)" --> D{Len > 50?}
    D -- Yes --> C
    D -- No --> E[Accumulate]
    B -- None --> F{Len > 100?}
    F -- Yes/Space --> C
    F -- No --> E
```

## 3. Markdown Fallback Scrubber
Implement a utility function to sanitize text before sending to Piper:
```typescript
function sanitizeForTTS(text: string): string {
  return text
    .replace(/(\*\*|\*|__|_|#|`|\[.*?\]\(.*?\))/g, "") // Remove Markdown
    .replace(/\s+/g, " ") // Normalize spaces
    .trim();
}
```
