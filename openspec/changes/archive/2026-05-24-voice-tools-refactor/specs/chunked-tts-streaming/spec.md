## MODIFIED Requirements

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
