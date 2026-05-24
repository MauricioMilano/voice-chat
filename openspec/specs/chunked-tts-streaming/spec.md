# chunked-tts-streaming Specification

## Purpose
TBD - created by archiving change chunked-streaming-tts. Update Purpose after archive.
## Requirements
### Requirement: Chunked Text Splitting
The backend system SHALL split the incoming LLM text stream into chunks based on natural conversational boundaries. This requirement ONLY applies during the final `finish_reason = "stop"` LLM iteration. During tool-call iterations (where `delta.tool_calls` tokens are received instead of `delta.content`), the chunk accumulator SHALL NOT activate.

#### Scenario: Immediate Hard Breaks
- **WHEN** the LLM sends ". ! ? \n" during a text-output iteration
- **THEN** the system SHALL emit the chunk immediately to minimize perceived latency.

#### Scenario: Conditional Soft Breaks
- **WHEN** the LLM sends ", ; : —" AND the current chunk length exceeds 50 characters during a text-output iteration
- **THEN** the system SHALL emit the chunk to prevent excessive delay in long clauses.

#### Scenario: Length-based Fallback
- **WHEN** the current chunk exceeds 100 characters AND a space char is encountered during a text-output iteration
- **THEN** the system SHALL emit the chunk as a fallback if no other punctuation is found.

#### Scenario: Tool call iteration bypasses chunking
- **WHEN** the LLM emits `delta.tool_calls` tokens (not `delta.content`)
- **THEN** the chunk accumulator SHALL remain empty and SHALL NOT emit any chunk or TTS call

### Requirement: Plain Text Sanitization
The system SHALL remove any Markdown markers and normalize whitespace before sending chunks to the TTS engine.

#### Scenario: Markdown Removal
- **WHEN** a chunk contains "**bold text**" or "[link](url)"
- **THEN** the system SHALL strip the markers and send only the plain text "bold text" or "link" to the TTS engine.

### Requirement: Sequential Audio Delivery
The system SHALL deliver audio chunks to the frontend in the same order as the corresponding text chunks.

#### Scenario: Sequential playback
- **WHEN** audio chunks A, B, and C are generated for sentences 1, 2, and 3
- **THEN** the frontend SHALL play them in the sequence A -> B -> C without user intervention.

### Requirement: Non-blocking TTS Synthesis
The system SHALL initiate TTS synthesis for a text chunk as soon as that chunk is completed, without waiting for the entire LLM response to finish.

#### Scenario: Low latency start
- **WHEN** the first sentence of an LLM response is fully received
- **THEN** the TTS engine MUST start synthesizing audio for that sentence immediately.

