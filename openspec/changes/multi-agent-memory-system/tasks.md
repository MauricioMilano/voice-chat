# Tasks: Multi-Agent System with Persistent Memory

## Phase 1: Core Definitions & State
- [x] Update `src/lib/message-types.ts` with `AgentProfile` and `MemoryEvent` types.
- [x] Create `src/hooks/use-agents.ts` for managing agent profiles in `localStorage`.
- [x] Initialize a default agent profile on first load.

## Phase 2: Backend Infrastructure
- [x] Create `src/app/api/chat/tools/memory.ts` defining `read_memory` and `write_memory` schemas.
- [x] Refactor `src/app/api/chat/tools/index.ts` to:
    - Support `allowedTools: "*"` logic.
    - Support filtering tools based on agent config.
    - Register memory tools.
- [x] Update `src/app/api/chat/pipeline.ts` to capture memory tool calls and emit NDJSON events.
- [x] Update `src/app/api/chat/route.ts` to process agent-specific system/memory prompts.

## Phase 3: Frontend Integration & UI
- [x] Update `src/hooks/use-speech.ts` to:
    - Pass active agent config to the API.
    - Intercept `memory_write` events and update local state/storage.
- [x] Create an Agent Management UI (List, Create, Edit) in `src/components/settings-modal.tsx`.
- [x] Add an Agent Switcher to the main `VoiceInterface`.
- [x] Apply `accentColor` dynamically to the UI components.

## Phase 4: Testing & Polish
- [ ] Verify memory persists across page reloads for different agents.
- [ ] Test tool wildcard (`*`) vs restricted lists.
- [ ] Ensure TTS voice switching works per agent.
