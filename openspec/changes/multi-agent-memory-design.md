# Agent System Design: Multi-Agent and Memory Management

## Concept
We're evolving from a single-agent system to a multi-agent environment where users can create, manage, and switch between different agents. Each agent has its own identity (name) and behavior (prompts). Additionally, agents will have access to a persistent memory system.

## Visualizing the Architecture

```mermaid
graph TD
    UI[Voice Interface UI] --> Hook[useSpeech Hook]
    Hook --> Storage[(Browser LocalStorage)]
    Hook --> ChatAPI[api/chat POST]
    
    subgraph Browser Context
        Storage -- "Agents Config" --> UI
        Storage -- "Current Agent" --> Hook
    end
    
    subgraph Server Context (Next.js)
        ChatAPI --> Pipeline[Agentic Pipeline]
        Pipeline --> Tools[Tool Registry]
        Tools --> MemoryTools[Memory Read/Write Tools]
    end
    
    MemoryTools -- "Client-side Persistence" --> BrowserEvent[Browser Message/Storage Update]
```

## Data Structures

### Agent Definition
```typescript
interface AgentProfile {
    id: string;
    name: string;
    avatar?: string;
    // Intellect
    systemPrompt: string; // The "AGENT prompt"
    memoryPrompt: string; // How to use memory tools
    allowedTools: string[] | "*"; // Specifically "*" to enable all
    // Personality & Style
    voiceProfile: string; // e.g., "pt_BR-faber-medium"
    accentColor?: string; // Pinterest Red or custom
}
```

## Integration Strategy

### 1. Tool Routing & Wildcard
- If `allowedTools` is `*`, the server's `buildToolRegistry` will include all available builtin tools and all active MCP tools.
- If it's a list, only the specific tools are injected.

### 2. Memory Tools
Since the user wants memory saved to `localStorage` and managed at the "browser level", but tools run on the server in the `pipeline`, we need a bridge.
- **Approach**: The memory tools (server-side) will produce special "memory" events in the NDJSON stream. The `useSpeech` hook (client-side) will listen for these events and update `localStorage`.

### 2. Multi-Agent Management
- **UI**: A new selector in the `VoiceInterface` to switch agents.
- **Settings**: A management view to create/edit `AgentProfile` objects.
- **Persistence**: All profiles saved in `localStorage`.

### 3. Tool Implementation
- `read_memory(key)`: Returns value from the current agent's memory bucket in `localStorage`.
- `write_memory(key, value)`: Updates the agent's memory bucket.

### 4. Thinking about the "Memory Prompt"
Each agent needs guidance on *what* to remember.
- **Standard Agent**: "Remember user preferences and previous facts."
- **Researcher Agent**: "Remember sources and key findings."

## ASCII Diagram of Agent Switching

```
┌─────────────────────────────────────────┐
│ Voice Interface                         │
├─────────────────────────────────────────┤
│ [ Agent: Pin-GPT v] [ Settings ]        │
│                                         │
│  ( ( ( Hearing... ) ) )                 │
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ Memory Preview:                     │ │
│ │ - User likes coffee (Dark Roast)    │ │
│ │ - Last topic: Architecture          │ │
│ └─────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

## Risks & Considerations
- **Storage Limits**: `localStorage` has ~5MB limit. We should cap memory size per agent.
- **Context Window**: Large memory sets might need to be summarized or selectively injected.
- **Tool Routing**: The server needs to know *which* agent is talking to fetch the right initial prompts.

---
*Ready to move to implementation? Remind me to exit explore mode and create a proposal.*
