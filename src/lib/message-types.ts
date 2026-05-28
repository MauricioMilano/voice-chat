export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export type Message =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; name: string; content: string };

export type StreamEvent =
  | { type: "text"; text: string; audio: string; timings?: Array<{ word: string; start: number; end: number }> }
  | { type: "tool_call"; id: string; name: string; args: unknown; mcpServer?: string }
  | { type: "tool_result"; id: string; name: string; result: string; durationMs: number; isError: boolean }
  | { type: "memory_write"; key: string; value: any }
  | { type: "final" }
  | { type: "error"; message: string };

export type TimelineItem =
  | { kind: "user"; content: string }
  | { kind: "assistant"; content: string }
  | { kind: "tool"; id: string; name: string; args: unknown; mcpServer?: string; result?: string; durationMs?: number; isError?: boolean };

export interface AgentProfile {
  id: string;
  name: string;
  avatar: string;
  systemPrompt: string;
  memoryPrompt: string;
  allowedTools: string[] | "*";
  voiceProfile: string;
  accentColor: string;
}

export interface MCPServerConfig {
  id: string;
  name: string;
  transport: "stdio" | "sse" | "streamable-http";
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
}
