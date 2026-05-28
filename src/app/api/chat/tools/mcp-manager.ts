import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { MCPServerConfig } from "@/lib/message-types";

interface CachedClient {
  client: Client;
  tools: Array<{ name: string; description?: string; inputSchema: unknown }>;
  serverName: string;
}

// Module-level cache: key = server ID
const clientCache = new Map<string, CachedClient>();

function makeTransport(config: MCPServerConfig) {
  if (config.transport === "stdio") {
    if (!config.command) throw new Error("stdio transport requires a command");
    return new StdioClientTransport({
      command: config.command,
      args: config.args ?? [],
    });
  }
  if (config.transport === "sse") {
    if (!config.url) throw new Error("sse transport requires a url");
    return new SSEClientTransport(new URL(config.url));
  }
  if (config.transport === "streamable-http") {
    if (!config.url) throw new Error("streamable-http transport requires a url");
    return new StreamableHTTPClientTransport(new URL(config.url));
  }
  throw new Error(`Unknown transport: ${(config as MCPServerConfig).transport}`);
}

export async function getOrConnectMCP(config: MCPServerConfig): Promise<CachedClient> {
  const cached = clientCache.get(config.id);
  if (cached) {
    return cached;
  }

  const transport = makeTransport(config);
  const client = new Client({ name: "voice-agent", version: "1.0.0" });
  await client.connect(transport);

  const toolsResult = await client.listTools();
  const tools = toolsResult.tools.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema,
  }));

  const entry: CachedClient = { client, tools, serverName: config.name };
  clientCache.set(config.id, entry);
  return entry;
}

export async function getMCPToolSchemas(
  servers: MCPServerConfig[]
): Promise<Array<{ schema: unknown; serverName: string; toolName: string }>> {
  const results: Array<{ schema: unknown; serverName: string; toolName: string }> = [];
  for (const server of servers) {
    try {
      const { tools, serverName } = await getOrConnectMCP(server);
      for (const tool of tools) {
        results.push({
          schema: {
            type: "function",
            function: {
              name: tool.name,
              description: tool.description ?? "",
              parameters: tool.inputSchema,
            },
          },
          serverName,
          toolName: tool.name,
        });
      }
    } catch (err) {
      console.error(`Failed to connect to MCP server ${server.name}:`, err);
    }
  }
  return results;
}

export async function executeMCPTool(
  toolName: string,
  args: Record<string, unknown>,
  servers: MCPServerConfig[]
): Promise<{ result: string; serverName: string }> {
  for (const server of servers) {
    try {
      const { client, tools, serverName } = await getOrConnectMCP(server);
      const found = tools.find((t) => t.name === toolName);
      if (!found) continue;
      const response = await client.callTool({ name: toolName, arguments: args });
      const text = Array.isArray(response.content)
        ? response.content.map((c: any) => (typeof c === "string" ? c : c.text ?? JSON.stringify(c))).join("\n")
        : JSON.stringify(response.content);
      return { result: text, serverName };
    } catch (err) {
      return { result: `Error: ${(err as Error).message}`, serverName: server.name };
    }
  }
  throw new Error(`No MCP server found with tool: ${toolName}`);
}

// Cleanup on process exit
if (typeof process !== "undefined") {
  const cleanup = async () => {
    for (const { client } of clientCache.values()) {
      try { await client.close(); } catch {}
    }
  };
  process.on("beforeExit", cleanup);
  process.on("SIGTERM", cleanup);
}
