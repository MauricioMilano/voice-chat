# agentic-loop Specification

## Purpose
Defines the multi-iteration LLM agentic loop that runs within a single HTTP request, enabling tool-augmented conversations with typed NDJSON stream events.

## Requirements

### Requirement: Multi-iteration LLM Tool Loop
The system SHALL run the LLM repeatedly within a single HTTP request until `finish_reason = "stop"` is received or the maximum iteration count is reached, appending tool results to the message thread between iterations.

#### Scenario: Single tool call resolved in one iteration
- **WHEN** the LLM responds with `finish_reason = "tool_calls"` on iteration 1
- **THEN** the system SHALL execute the requested tools, append the results to `messages`, and call the LLM again on iteration 2

#### Scenario: Final text response after tool calls
- **WHEN** the LLM responds with `finish_reason = "stop"` after one or more tool iterations
- **THEN** the system SHALL stop looping and finalize the NDJSON stream with the text output from that final iteration

#### Scenario: Max iteration limit enforced
- **WHEN** the loop reaches the client-specified `maxLoop` value (default 20) without receiving `finish_reason = "stop"`
- **THEN** the system SHALL close the stream and SHALL NOT make further LLM calls

### Requirement: Tool-phase TTS Suppression
The system SHALL NOT invoke TTS synthesis during tool-call iterations. TTS SHALL only run during the final text-output phase.

#### Scenario: Tool call iteration is silent
- **WHEN** the LLM emits `delta.tool_calls` tokens on any iteration
- **THEN** the system SHALL accumulate tool call arguments but SHALL NOT enqueue any audio in the NDJSON stream

#### Scenario: Final response is synthesized
- **WHEN** the LLM emits `delta.content` tokens on a `finish_reason = "stop"` iteration
- **THEN** the system SHALL apply the existing chunked-TTS-streaming pipeline to produce audio

### Requirement: Typed NDJSON Stream Events
The system SHALL emit typed NDJSON events that allow the client to distinguish text chunks from tool activity.

#### Scenario: Text event structure
- **WHEN** a text chunk is synthesized and enqueued
- **THEN** the event SHALL be `{ "type": "text", "text": "...", "audio": "<base64>" }`

#### Scenario: Tool call event structure
- **WHEN** a tool call begins execution
- **THEN** the system SHALL enqueue `{ "type": "tool_call", "id": "...", "name": "...", "args": {...} }` before calling the tool

#### Scenario: Tool result event structure
- **WHEN** a tool call completes
- **THEN** the system SHALL enqueue `{ "type": "tool_result", "id": "...", "name": "...", "result": "...", "durationMs": <number>, "isError": <boolean> }`

#### Scenario: Final event
- **WHEN** the pipeline completes successfully
- **THEN** the last event SHALL be `{ "type": "final" }`
