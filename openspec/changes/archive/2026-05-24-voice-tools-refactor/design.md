## Context

The app is a Next.js voice assistant with a Python sidecar (FastAPI) for STT (Whisper) and TTS (Piper). The current API layer is a single `route.ts` (~200 lines) that owns the full request lifecycle: config resolution, audio transcription, LLM streaming, chunk detection, TTS synthesis per chunk, and NDJSON response encoding. There is no conversation memory — each request is a fresh single-turn exchange. The frontend hook (`use-speech.ts`) tracks message history for UI display only; it never sends it back to the API.

The existing chunked-TTS streaming pipeline (per `chunked-tts-streaming` spec) is the core performance feature: LLM tokens accumulate until a sentence boundary is detected, then TTS is called immediately for that chunk. This behavior must be preserved for the final LLM response. Tool call iterations must bypass this pipeline entirely.

## Goals / Non-Goals

**Goals:**
- Split `route.ts` into single-responsibility modules
- Add an agentic tool-calling loop (OpenAI function calling protocol)
- Four built-in tools: time/date, calculator, web search, MCP
- MCP connections managed via UI; server configs stored in `localStorage` and sent per request
- Conversation history in `localStorage`; full message thread (including tool call/result pairs) sent with each API request
- Collapsible tool-call rows in the conversation UI
- Settings UI additions: MCP Connections tab, Tools tab, Behavior tab (max loop slider, default 20)
- TTS applies only to final LLM text output; tool-call iterations are silent

**Non-Goals:**
- Server-side session persistence (history is client-owned)
- Streaming tool results back to the LLM before synthesis (tools are always awaited fully)
- Multi-user or production deployment hardening of MCP stdio connections
- Voice synthesis of tool results or thinking state

## Decisions

### Decision 1 — Module split for `route.ts`

**Choice:** Four colocated modules under `src/app/api/chat/` plus a `tools/` subdirectory.

```
src/app/api/chat/
├── route.ts          ← HTTP handler: parse input, call pipeline, return stream
├── config.ts         ← resolveConfig(req): cookies + env → { apiUrl, apiKey, model, sidecarUrl }
├── sidecar.ts        ← transcribeAudio(blob) → string, synthesizeText(text) → base64
├── pipeline.ts       ← runAgenticPipeline(config, messages, tools) → ReadableStream
└── tools/
    ├── index.ts      ← buildToolRegistry(enabledTools, mcpServers) → ToolDefinition[]
    ├── time-date.ts  ← tool definition + execute()
    ├── calculator.ts ← tool definition + execute() via mathjs
    ├── web-search.ts ← tool definition + execute() via duck-duck-scrape
    └── mcp-manager.ts← connect/cache MCP clients, discover tools, execute calls
```

**Rationale:** Keeps tool logic colocated with the only route that uses them. Avoids premature abstraction into `src/lib/` since there is no second consumer. Each file has a clear, testable boundary.

**Alternative considered:** Flat files in `src/lib/` — rejected because it implies reusability that doesn't exist yet.

### Decision 2 — Agentic loop location

**Choice:** The loop lives entirely in `pipeline.ts` as an async function that owns the `ReadableStream` controller. The route just calls `runAgenticPipeline(...)` and returns the stream.

```
pipeline.ts:

async function runAgenticPipeline(config, messages, tools, maxLoop):
  controller = ReadableStream controller

  for iteration in 0..maxLoop:
    stream = callLLM(messages, tools)
    result = consumeStream(stream, controller)
      // during consume:
      //   text deltas → accumulate chunk → TTS on boundary → enqueue {type:"text", text, audio}
      //   tool_call deltas → accumulate args JSON
      //   on finish_reason="stop" → flush remaining chunk → enqueue {type:"final"}
      //   on finish_reason="tool_calls" → return tool call list

    if result.type == "stop": break

    // tool calls phase (silent — no TTS):
    for each toolCall in result.toolCalls:
      enqueue { type: "tool_call", id, name, args }
      result = await executeTool(toolCall)
      enqueue { type: "tool_result", id, name, result, durationMs }
      messages.push(assistantToolCallMsg, toolResultMsg)

  controller.close()
```

**Rationale:** The loop is an internal pipeline concern, not HTTP routing logic. Keeping it in `pipeline.ts` makes `route.ts` trivially thin and testable.

### Decision 3 — TTS applies only during `finish_reason = "stop"` phase

**Choice:** The chunk accumulator and TTS calls only run when the LLM is producing `delta.content` tokens. During tool-call iterations, `delta.tool_calls` tokens are accumulated into a separate buffer and the TTS path is never touched.

**Rationale:** Matches the user's requirement ("only AI raw output" spoken). Simplifies the pipeline state machine — instead of two modes that both involve TTS, only one does.

### Decision 4 — MCP connections: module-level cache

**Choice:** A `Map<string, Client>` at module scope in `mcp-manager.ts` caches active MCP clients keyed by server ID + config hash. On each request, the manager checks the cache and reconnects stale or missing entries.

```
mcp-manager.ts:
  const clients = new Map<string, { client: Client; tools: Tool[] }>()

  async function getOrConnect(serverConfig): { client, tools }
    key = hash(serverConfig)
    if clients.has(key) && clients.get(key).healthy: return cached
    client = new Client(...)
    await client.connect(transport(serverConfig))
    tools = await client.listTools()
    clients.set(key, { client, tools })
    return { client, tools }
```

**Transport mapping:**
- `stdio` → `StdioClientTransport({ command, args })`
- `sse` → `SSEClientTransport(new URL(url))`
- `streamable-http` → `StreamableHTTPClientTransport(new URL(url))`

**Alternative considered:** Connect per request — rejected due to 100–500ms overhead per tool use, noticeable in voice UX.

**Alternative considered:** Separate MCP proxy sidecar — rejected as over-engineering for a local dev tool.

### Decision 5 — Web search: duck-duck-scrape

**Choice:** Use the `duck-duck-scrape` npm package. Return the top 5 results (title + snippet + URL) as a JSON string for the LLM to reason over.

**Rationale:** No API key required, no quota, works offline for cached results. Scraping fragility is an acceptable tradeoff for a local tool.

**Alternative considered:** Tavily API — better results, but requires a key and quota management; adds operational friction for a local dev tool.

### Decision 6 — Calculator: mathjs safe evaluate

**Choice:** Use `mathjs`'s `evaluate()` in a limited scope. Never use `eval()` or `new Function()`.

**Rationale:** `eval()` on LLM-generated strings is a critical security risk (OWASP A03 - Injection). `mathjs.evaluate()` is sandboxed to mathematical expressions only.

### Decision 7 — History serialization format

**Choice:** The full OpenAI message array (including `tool_calls` and `tool` roles) is stored in `localStorage` as JSON under the key `voice_history`. It is sent in the POST body as `history: Message[]`. Capped at the last 100 messages to avoid payload size issues.

**Rationale:** The OpenAI format is already the wire format — no translation layer needed. Storing the raw format means the server can pass it directly to the LLM call.

### Decision 8 — NDJSON stream event schema

**Choice:** Extend the existing stream with typed events:

```typescript
type StreamEvent =
  | { type: "text";        text: string; audio: string }
  | { type: "tool_call";   id: string; name: string; args: unknown }
  | { type: "tool_result"; id: string; name: string; result: string; durationMs: number; isError: boolean }
  | { type: "final" }
  | { type: "error";       message: string }
```

**Rationale:** Typed events let the frontend render tool call rows without special-casing, and allow future event types to be added without breaking the client parser.

### Decision 9 — MCP server config storage

**Choice:** MCP server configs stored in `localStorage` under `mcp_servers` (JSON array of `MCPServerConfig`). Sent to the API with each request in `mcpServers[]`. The server never persists them.

**Rationale:** Consistent with the client-owns-state principle established for history. The server is stateless by design.

**Security note:** Sending `command` + `args` from the client to a server that spawns child processes is only safe in a local dev context. A future hardening step would whitelist allowed commands server-side.

## Risks / Trade-offs

- **MCP stdio process leaks** → The module-level cache holds client references but Next.js hot-reload may orphan child processes in development. Mitigation: add a `beforeExit` / `SIGTERM` handler in `mcp-manager.ts` to disconnect all clients.

- **duck-duck-scrape fragility** → DDG HTML structure changes could silently break search results. Mitigation: wrap in try/catch; return a structured error result to the LLM ("search unavailable") rather than throwing.

- **localStorage payload growth** → 100-message cap helps, but tool results can be large (web search snippets). Mitigation: truncate individual tool results to 2000 characters before storing in history.

- **Agentic loop infinite tool chaining** → LLM could theoretically chain tool calls up to `maxLoop`. The 20-default is intentional; UI cap of 50 prevents runaway usage.

- **mathjs expression complexity** → Very long or deeply nested expressions could be slow. Mitigation: set a timeout on `evaluate()` using `mathjs`'s `LimitedEvaluate` config.

## Open Questions

- **duck-duck-scrape package maintenance**: The package sees infrequent updates. If it breaks, the fallback plan is to switch to DuckDuckGo Instant Answers API (no full results, but no scraping). Worth a conditional import check in `web-search.ts`.
- **MCP server health check**: Currently reconnect-on-fail. Should there be an explicit `/api/mcp/status` endpoint to let the UI show live connection health without making a full chat request?
