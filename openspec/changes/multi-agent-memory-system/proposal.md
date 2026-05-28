# Proposal: Multi-Agent System with Persistent Memory

## Problem
The current application uses a single, hardcoded assistant with a static system prompt. There is no way to specialize the assistant for different tasks (e.g., coding, creative writing, research) or to maintain long-term context (memory) about user preferences and past interactions in a persistent way across sessions.

## Solution
Transform the application into a multi-agent platform where users can create, manage, and switch between specialized agents. Each agent will have its own identity, behavior instructions, and a dedicated memory bucket stored in the browser's `localStorage`.

## Goals
- **Multi-Agent Management**: UI to create, edit, and delete agent profiles.
- **Customizable Identity**: Each agent can have a custom Name, System Prompt, and Memory Prompt.
- **Dynamic Toolsets**: Agents can be configured to use specific tools or all available tools (`*`).
- **Persistent Local Memory**: Implement `read_agent_memory` and `write_agent_memory` tools that sync with `localStorage`.
- **Personality Customization**: Support for specific TTS voices and UI accent colors per agent.

## Non-Goals
- Server-side database for memory (memory remains client-side/local).
- Multi-user support (profiles are local to the browser instance).
- Complex RAG (Retrieval Augmented Generation) — memory will be injected via context for now.

## User Experience
- A new "Agents" section in the settings or a dedicated sidebar.
- visual indicator of which agent is currently active.
- Seamless switching between agents during a conversation.
