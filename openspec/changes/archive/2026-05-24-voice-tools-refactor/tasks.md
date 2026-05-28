## 1. Dependencies & Shared Types

- [x] 1.1 Install `mathjs`, `duck-duck-scrape`, and `@modelcontextprotocol/sdk` via pnpm
- [x] 1.2 Create `src/lib/message-types.ts` with the full OpenAI-compatible `Message` union type (user, assistant with optional `tool_calls`, tool role with `tool_call_id`) and the `StreamEvent` discriminated union (`text`, `tool_call`, `tool_result`, `final`, `error`)

## 2. API Route Refactor — Modules

- [x] 2.1 Create `src/app/api/chat/config.ts` — export `resolveConfig(cookieStore)` returning `{ apiUrl, apiKey, model, sidecarUrl }`; move cookie + env resolution out of `route.ts`
- [x] 2.2 Create `src/app/api/chat/sidecar.ts` — export `transcribeAudio(blob: Blob, sidecarUrl: string): Promise<string>` and `synthesizeText(text: string, sidecarUrl: string): Promise<string>` (base64); move both fetch calls out of `route.ts`
- [x] 2.3 Slim down `src/app/api/chat/route.ts` to only: parse the request body (multipart or JSON), call `resolveConfig`, call `transcribeAudio` if audio, early-return for `only_stt`, then delegate to the pipeline and return the stream

## 3. Tool Registry

- [x] 3.1 Create `src/app/api/chat/tools/time-date.ts` — export the OpenAI function schema and an `execute()` that returns `{ datetime: ISO8601, timezone: string }`
- [x] 3.2 Create `src/app/api/chat/tools/calculator.ts` — export schema and `execute(expression: string)` using `mathjs.evaluate()` in a try/catch; never use `eval()`
- [x] 3.3 Create `src/app/api/chat/tools/web-search.ts` — export schema and `execute(query: string)` using `duck-duck-scrape`; return top 5 `{ title, snippet, url }` or `{ error: "search unavailable" }` on failure
- [x] 3.4 Create `src/app/api/chat/tools/mcp-manager.ts` — export `getOrConnectMCP(servers: MCPServerConfig[])` that builds/caches MCP clients by server ID; supports `StdioClientTransport`, `SSEClientTransport`, `StreamableHTTPClientTransport`; exports `getMCPToolSchemas()` and `executeMCPTool(name, args)`
- [x] 3.5 Create `src/app/api/chat/tools/index.ts` — export `buildToolRegistry(enabledTools: string[], mcpServers: MCPServerConfig[])` returning an array of OpenAI function tool definitions and an `executeTool(name, args)` dispatcher

## 4. Agentic Pipeline

- [x] 4.1 Create `src/app/api/chat/pipeline.ts` — export `runAgenticPipeline(config, messages, tools, maxLoop): ReadableStream`
- [x] 4.2 Implement the agentic loop in `pipeline.ts`: iterate up to `maxLoop`, call the LLM with streaming, consume the SSE stream detecting `delta.content` vs `delta.tool_calls` tokens, break on `finish_reason = "stop"`, continue on `finish_reason = "tool_calls"`
- [x] 4.3 Wire the existing chunked-TTS logic (chunk boundaries, `sanitizeForTTS`, sidecar TTS call) into the text-output phase only; enqueue `{ type: "text", text, audio }` events
- [x] 4.4 Implement tool execution phase: for each tool call, enqueue `tool_call` event, call `executeTool`, record duration, enqueue `tool_result` event, append OpenAI tool message objects to `messages`
- [x] 4.5 Enforce `maxLoop` — close the stream cleanly when the iteration limit is reached without crashing
- [x] 4.6 Add graceful error handling: on unhandled errors inside the loop, enqueue `{ type: "error", message }` and close the stream

## 5. Settings — New Tabs & Storage

- [x] 5.1 Update `src/hooks/use-settings.ts` to add `maxLoop` (number, default 20), `enabledTools` (string[], default all), and `mcpServers` (MCPServerConfig[]) to the settings state, persisted via cookies or localStorage alongside existing settings
- [x] 5.2 Add MCP Connections tab to `src/components/settings-modal.tsx` — list configured servers with name, transport badge, enabled toggle, and delete button; include an "Add Server" form with fields for name, transport selector, command/args (stdio) or URL (sse/http)
- [x] 5.3 Add Tools tab to `settings-modal.tsx` — checkboxes for enabling/disabling each built-in tool (`time_date`, `calculator`, `web_search`) and a read-only list of MCP-sourced tools per connected server
- [x] 5.4 Add Behavior tab to `settings-modal.tsx` — slider for max tool iterations (range 1–50, default 20) with current value label

## 6. Frontend Hook Updates

- [x] 6.1 Update `src/hooks/use-speech.ts` to load conversation history from `localStorage` on mount and restore the `messages` state
- [x] 6.2 Update the POST body in `sendAudioToBackend` and `sendTextToBackend` to include `history`, `mcpServers`, `maxLoop`, and `enabledTools` from settings/localStorage
- [x] 6.3 Update the NDJSON stream consumer in both send functions to handle `tool_call`, `tool_result`, and `final` event types in addition to `text`; update local `messages` state with tool pairs as they arrive
- [x] 6.4 Save the updated message thread (including tool call/result pairs) to `localStorage` after the stream completes (`final` event received)
- [x] 6.5 Enforce the 100-message cap when saving to localStorage — trim oldest non-system messages
- [x] 6.6 Expose a `clearHistory()` function that removes `voice_history` from localStorage and resets `messages` to `[]`

## 7. Tool Call UI Component

- [x] 7.1 Create `src/components/tool-call-row.tsx` — accepts `toolCall: { id, name, args, mcpServer?: string }` and `toolResult?: { result: string, durationMs: number, isError: boolean }`; renders collapsed summary with tool icon, name (with optional `mcpServer /` prefix), and duration
- [x] 7.2 Implement expand/collapse toggle in `tool-call-row.tsx` — expanded view shows formatted JSON args and plain-text result
- [x] 7.3 Implement in-progress state in `tool-call-row.tsx` — show spinner when `toolResult` is undefined
- [x] 7.4 Implement error state in `tool-call-row.tsx` — red indicator when `toolResult.isError` is true

## 8. Voice Interface Updates

- [x] 8.1 Update `src/components/voice-interface.tsx` to render `ToolCallRow` components for each `tool_call`/`tool_result` pair in the messages array, interleaved with the existing user/assistant message bubbles
- [x] 8.2 Add a "Clear conversation" button to `voice-interface.tsx` that calls `clearHistory()` from the hook
- [x] 8.3 Ensure the `Message` type used in `voice-interface.tsx` is updated to import from `src/lib/message-types.ts`

## 9. Validation & Cleanup

- [ ] 9.1 Verify end-to-end: voice input → STT → LLM → tool call (web_search) → LLM final response → TTS plays only the final text
- [ ] 9.2 Verify conversation history: send two consecutive turns and confirm the LLM receives prior context on the second turn
- [ ] 9.3 Verify MCP: configure a local stdio MCP server in settings, confirm its tools appear in the LLM call, and confirm tool execution routes correctly
- [ ] 9.4 Verify tool call UI: confirm collapsible rows appear with correct args, result, duration, and error states
- [ ] 9.5 Verify max loop: set max loop to 1 and confirm the pipeline closes cleanly if the LLM returns `tool_calls` on the first (and only allowed) iteration
- [ ] 9.6 Verify localStorage: refresh the page and confirm conversation history is restored; clear history and confirm localStorage is emptied

- [ ] 2.2 Create `src/app/api/chat/sidecar.ts` — export `transcribeAudio(blob: Blob, sidecarUrl: string): Promise<string>` and `synthesizeText(text: string, sidecarUrl: string): Promise<string>` (base64); move both fetch calls out of `route.ts`
- [ ] 2.3 Slim down `src/app/api/chat/route.ts` to only: parse the request body (multipart or JSON), call `resolveConfig`, call `transcribeAudio` if audio, early-return for `only_stt`, then delegate to the pipeline and return the stream

## 3. Tool Registry

- [ ] 3.1 Create `src/app/api/chat/tools/time-date.ts` — export the OpenAI function schema and an `execute()` that returns `{ datetime: ISO8601, timezone: string }`
- [ ] 3.2 Create `src/app/api/chat/tools/calculator.ts` — export schema and `execute(expression: string)` using `mathjs.evaluate()` in a try/catch; never use `eval()`
- [ ] 3.3 Create `src/app/api/chat/tools/web-search.ts` — export schema and `execute(query: string)` using `duck-duck-scrape`; return top 5 `{ title, snippet, url }` or `{ error: "search unavailable" }` on failure
- [ ] 3.4 Create `src/app/api/chat/tools/mcp-manager.ts` — export `getOrConnectMCP(servers: MCPServerConfig[])` that builds/caches MCP clients by server ID; supports `StdioClientTransport`, `SSEClientTransport`, `StreamableHTTPClientTransport`; exports `getMCPToolSchemas()` and `executeMCPTool(name, args)`
- [ ] 3.5 Create `src/app/api/chat/tools/index.ts` — export `buildToolRegistry(enabledTools: string[], mcpServers: MCPServerConfig[])` returning an array of OpenAI function tool definitions and an `executeTool(name, args)` dispatcher

## 4. Agentic Pipeline

- [ ] 4.1 Create `src/app/api/chat/pipeline.ts` — export `runAgenticPipeline(config, messages, tools, maxLoop): ReadableStream`
- [ ] 4.2 Implement the agentic loop in `pipeline.ts`: iterate up to `maxLoop`, call the LLM with streaming, consume the SSE stream detecting `delta.content` vs `delta.tool_calls` tokens, break on `finish_reason = "stop"`, continue on `finish_reason = "tool_calls"`
- [ ] 4.3 Wire the existing chunked-TTS logic (chunk boundaries, `sanitizeForTTS`, sidecar TTS call) into the text-output phase only; enqueue `{ type: "text", text, audio }` events
- [ ] 4.4 Implement tool execution phase: for each tool call, enqueue `tool_call` event, call `executeTool`, record duration, enqueue `tool_result` event, append OpenAI tool message objects to `messages`
- [ ] 4.5 Enforce `maxLoop` — close the stream cleanly when the iteration limit is reached without crashing
- [ ] 4.6 Add graceful error handling: on unhandled errors inside the loop, enqueue `{ type: "error", message }` and close the stream

## 5. Settings — New Tabs & Storage

- [ ] 5.1 Update `src/hooks/use-settings.ts` to add `maxLoop` (number, default 20), `enabledTools` (string[], default all), and `mcpServers` (MCPServerConfig[]) to the settings state, persisted via cookies or localStorage alongside existing settings
- [ ] 5.2 Add MCP Connections tab to `src/components/settings-modal.tsx` — list configured servers with name, transport badge, enabled toggle, and delete button; include an "Add Server" form with fields for name, transport selector, command/args (stdio) or URL (sse/http)
- [ ] 5.3 Add Tools tab to `settings-modal.tsx` — checkboxes for enabling/disabling each built-in tool (`time_date`, `calculator`, `web_search`) and a read-only list of MCP-sourced tools per connected server
- [ ] 5.4 Add Behavior tab to `settings-modal.tsx` — slider for max tool iterations (range 1–50, default 20) with current value label

## 6. Frontend Hook Updates

- [ ] 6.1 Update `src/hooks/use-speech.ts` to load conversation history from `localStorage` on mount and restore the `messages` state
- [ ] 6.2 Update the POST body in `sendAudioToBackend` and `sendTextToBackend` to include `history`, `mcpServers`, `maxLoop`, and `enabledTools` from settings/localStorage
- [ ] 6.3 Update the NDJSON stream consumer in both send functions to handle `tool_call`, `tool_result`, and `final` event types in addition to `text`; update local `messages` state with tool pairs as they arrive
- [ ] 6.4 Save the updated message thread (including tool call/result pairs) to `localStorage` after the stream completes (`final` event received)
- [ ] 6.5 Enforce the 100-message cap when saving to localStorage — trim oldest non-system messages
- [ ] 6.6 Expose a `clearHistory()` function that removes `voice_history` from localStorage and resets `messages` to `[]`

## 7. Tool Call UI Component

- [ ] 7.1 Create `src/components/tool-call-row.tsx` — accepts `toolCall: { id, name, args, mcpServer?: string }` and `toolResult?: { result: string, durationMs: number, isError: boolean }`; renders collapsed summary with tool icon, name (with optional `mcpServer /` prefix), and duration
- [ ] 7.2 Implement expand/collapse toggle in `tool-call-row.tsx` — expanded view shows formatted JSON args and plain-text result
- [ ] 7.3 Implement in-progress state in `tool-call-row.tsx` — show spinner when `toolResult` is undefined
- [ ] 7.4 Implement error state in `tool-call-row.tsx` — red indicator when `toolResult.isError` is true

## 8. Voice Interface Updates

- [ ] 8.1 Update `src/components/voice-interface.tsx` to render `ToolCallRow` components for each `tool_call`/`tool_result` pair in the messages array, interleaved with the existing user/assistant message bubbles
- [ ] 8.2 Add a "Clear conversation" button to `voice-interface.tsx` that calls `clearHistory()` from the hook
- [ ] 8.3 Ensure the `Message` type used in `voice-interface.tsx` is updated to import from `src/lib/message-types.ts`

## 9. Validation & Cleanup

- [ ] 9.1 Verify end-to-end: voice input → STT → LLM → tool call (web_search) → LLM final response → TTS plays only the final text
- [ ] 9.2 Verify conversation history: send two consecutive turns and confirm the LLM receives prior context on the second turn
- [ ] 9.3 Verify MCP: configure a local stdio MCP server in settings, confirm its tools appear in the LLM call, and confirm tool execution routes correctly
- [ ] 9.4 Verify tool call UI: confirm collapsible rows appear with correct args, result, duration, and error states
- [ ] 9.5 Verify max loop: set max loop to 1 and confirm the pipeline closes cleanly if the LLM returns `tool_calls` on the first (and only allowed) iteration
- [ ] 9.6 Verify localStorage: refresh the page and confirm conversation history is restored; clear history and confirm localStorage is emptied
