# Design: Multi-Agent System with Persistent Memory

## Architecture Overview

The system bridges the gap between the server-side LLM pipeline and the client-side `localStorage`.

```mermaid
graph TD
    UI[Voice Interface] --> Hook[useSpeech / useAgents]
    Hook --> API[App API /chat]
    API --> Pipeline[Agentic Pipeline]
    Pipeline --> MemoryTools[Memory Tools]
    MemoryTools -- NDJSON Event --> UI
    UI -- Update --> LocalStorage[(LocalStorage)]
```

## Data Models

### Agent Profile
```typescript
interface AgentProfile {
  id: string;
  name: string;
  avatar: string;
  systemPrompt: string;
  memoryPrompt: string;
  allowedTools: string[] | "*";
  voiceProfile: string;
  accentColor: string;
}
```

### Memory Event (NDJSON)
```typescript
{ "type": "memory_write", "key": "string", "value": "any" }
```

## Storage Strategy
- **Profiles**: `localStorage.getItem('agents_config')`
- **Memory**: `localStorage.getItem('agent_memory_${agentId}')`

## Component Changes

### 1. `message-types.ts`
Add `memory_write` to `StreamEvent` types.

### 2. `use-agents.ts` (New Hook)
Handles CRUD for profiles and tracks the `activeAgentId`.

### 3. `use-speech.ts`
- Sends `systemPrompt`, `memoryPrompt`, `allowedTools`, and the current `memory` object to the API.
- Listens for `memory_write` events in the stream to update `localStorage`.

### 4. `API Route & Pipeline`
- Dynamically build the tool registry using the `allowedTools` filter (supporting `*`).
- Implement the `memory` tools as built-in tools that return values from the injected memory object or signal a write.

## UI/UX
- **Agent Switcher**: High-radius cards in a masonry grid within the settings.
- **Visual Feedback**: The interface color (buttons, icons) will match the agent's `accentColor`.
