## Why

The current voice API is a ~200-line monolith that handles config, STT, LLM streaming, chunk detection, TTS, and response encoding in a single file — with no conversation memory and no way to take actions. This change evolves the app from a single-turn voice interface into a capable voice agent: one that remembers the conversation, can call tools (web search, calculator, time/date, MCP servers), and is extensible via UI-configurable settings.

## What Changes

- **Refactor** `src/app/api/chat/route.ts` into focused modules: `config.ts`, `sidecar.ts`, `pipeline.ts`, and a `tools/` directory
- **Add** a tool registry with four built-in tools: `time_date`, `calculator`, `web_search` (DuckDuckGo), and dynamically-discovered MCP tools
- **Add** an agentic loop in the pipeline: LLM → tool calls (if any) → LLM → … → final text response, with a configurable maximum iteration count (default 20)
- **Add** conversation history: the frontend tracks the full message thread (including tool call/result pairs) in `localStorage` and sends it with each request
- **Add** MCP connection manager supporting stdio, SSE, and Streamable HTTP transports, configured via the settings UI
- **Update** the NDJSON stream protocol to include `tool_call` and `tool_result` event types alongside the existing `text` type
- **Update** `use-speech.ts` to send history and settings with each request, and handle new stream event types
- **Update** `settings-modal.tsx` with new tabs: MCP Connections, Tools, and Behavior (max loop control)
- **Add** `tool-call-row.tsx`: a collapsible UI component showing tool name, arguments, result, and duration per tool call
- **Constrain TTS** to only the final LLM text output — tool calls, tool results, and thinking states are UI-only, never synthesized

## Capabilities

### New Capabilities

- `tool-registry`: Built-in tool definitions (time/date, safe calculator via mathjs, DuckDuckGo web search) plus a dynamic loader for MCP-discovered tools; each tool exposes an OpenAI-compatible function schema
- `agentic-loop`: Multi-iteration pipeline that runs the LLM with tools, executes any requested tool calls, appends results to the message thread, and loops until `finish_reason = "stop"` or the max iteration limit is reached
- `conversation-history`: Full message history (user, assistant, tool_call, tool_result roles) persisted in `localStorage` and transmitted to the API on each turn; capped at a configurable message count
- `mcp-connections`: UI-driven MCP server registry stored in `localStorage`; server-side manager connects on demand (module-level cache) via stdio, SSE, or Streamable HTTP using `@modelcontextprotocol/sdk`
- `tool-call-ui`: Collapsible conversation row showing per-tool-call details (name, args, result, duration); rendered for every `tool_call`/`tool_result` event pair in the stream

### Modified Capabilities

- `chunked-tts-streaming`: TTS synthesis now only runs during the final LLM text phase (when `finish_reason = "stop"`), not during tool-call iterations; the pipeline must skip TTS entirely when the LLM emits `tool_calls` deltas

## Impact

- **New npm dependencies**: `mathjs` (safe expression evaluation), `duck-duck-scrape` (DuckDuckGo results), `@modelcontextprotocol/sdk` (MCP client)
- **Files modified**: `route.ts`, `use-speech.ts`, `use-settings.ts`, `settings-modal.tsx`, `voice-interface.tsx`
- **Files added**: `api/chat/config.ts`, `api/chat/sidecar.ts`, `api/chat/pipeline.ts`, `api/chat/tools/index.ts`, `api/chat/tools/time-date.ts`, `api/chat/tools/calculator.ts`, `api/chat/tools/web-search.ts`, `api/chat/tools/mcp-manager.ts`, `components/tool-call-row.tsx`, `lib/message-types.ts`
- **API contract change**: POST `/api/chat` body expands from `{ text }` to `{ text, history[], mcpServers[], maxLoop, enabledTools[] }`; response stream adds `tool_call` and `tool_result` event types
- **No breaking changes to voice UX**: audio output behavior is preserved; changes are additive
