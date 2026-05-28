# conversation-history Specification

## Purpose
Defines client-side conversation history persistence in localStorage, per-request history forwarding to the LLM, and the conversation reset capability.

## Requirements

### Requirement: Client-side History Persistence
The system SHALL persist the full conversation message thread in `localStorage` under the key `voice_history` as a JSON-serialized array of OpenAI-format message objects.

#### Scenario: History saved after each turn
- **WHEN** the assistant's response stream completes (type = "final" received)
- **THEN** the frontend SHALL append the user message, any tool_call/tool_result message pairs, and the final assistant message to `voice_history` in localStorage

#### Scenario: History loaded on mount
- **WHEN** the VoiceInterface component mounts
- **THEN** the frontend SHALL read `voice_history` from localStorage and restore the conversation state including any prior tool call rows in the UI

#### Scenario: History cap enforced
- **WHEN** the stored history exceeds 100 messages
- **THEN** the system SHALL trim the oldest messages (preserving the system message) before saving, keeping the most recent 100

### Requirement: History Sent With Each Request
The system SHALL include the full in-memory message history in the POST body of every `/api/chat` request so the LLM has conversation context.

#### Scenario: History included in request
- **WHEN** the user sends a voice or text message
- **THEN** the POST body SHALL include `history: Message[]` containing all prior turns in OpenAI message format

#### Scenario: Tool call/result pairs in history
- **WHEN** a prior turn involved tool calls
- **THEN** the history SHALL include the `assistant` message with `tool_calls`, the `tool` role messages with `tool_call_id`, and the final `assistant` content message in correct order

### Requirement: Conversation Reset
The system SHALL allow the user to clear the conversation history from localStorage and reset the UI to an empty state.

#### Scenario: Clear conversation
- **WHEN** the user triggers the clear action
- **THEN** `voice_history` SHALL be removed from localStorage and the messages array SHALL be reset to empty
