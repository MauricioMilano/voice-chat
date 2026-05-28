import type { MCPServerConfig } from "@/lib/message-types";
import { timeDateSchema, execute as executeTimeDate } from "./time-date";
import { calculatorSchema, execute as executeCalculator } from "./calculator";
import { webSearchSchema, execute as executeWebSearch } from "./web-search";
import { getMCPToolSchemas, executeMCPTool } from "./mcp-manager";
import { readMemorySchema, writeMemorySchema, executeReadMemory, executeWriteMemory } from "./memory";

export interface ToolDefinition {
  schema: unknown;
  serverName?: string;
  isMemory?: boolean;
}

export async function buildToolRegistry(
  allowedTools: string[] | "*",
  mcpServers: MCPServerConfig[]
): Promise<{ tools: ToolDefinition[]; mcpServers: MCPServerConfig[] }> {
  const tools: ToolDefinition[] = [];

  const isEnabled = (name: string) => allowedTools === "*" || allowedTools.includes(name);

  // Builtin Tools
  if (isEnabled("time_date")) {
    tools.push({ schema: timeDateSchema });
  }
  if (isEnabled("calculator")) {
    tools.push({ schema: calculatorSchema });
  }
  if (isEnabled("web_search")) {
    tools.push({ schema: webSearchSchema });
  }

  // Memory Tools (Always included if any multi-agent logic is active, but we can gate them too)
  if (isEnabled("read_memory")) {
    tools.push({ schema: readMemorySchema, isMemory: true });
  }
  if (isEnabled("write_memory")) {
    tools.push({ schema: writeMemorySchema, isMemory: true });
  }

  // MCP Tools
  const mcpSchemas = await getMCPToolSchemas(mcpServers);
  for (const mcp of mcpSchemas) {
    if (allowedTools === "*" || allowedTools.includes(mcp.toolName)) {
      tools.push({ schema: mcp.schema, serverName: mcp.serverName });
    }
  }

  return { tools, mcpServers };
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  mcpServers: MCPServerConfig[],
  memory: Record<string, any> = {}
): Promise<{ result: string; mcpServer?: string; isMemory?: boolean }> {
  if (name === "time_date") {
    return { result: await executeTimeDate() };
  }
  if (name === "calculator") {
    return { result: await executeCalculator(args.expression as string) };
  }
  if (name === "web_search") {
    return { result: await executeWebSearch(args.query as string) };
  }
  if (name === "read_memory") {
    return { result: await executeReadMemory(args.key as string, memory), isMemory: true };
  }
  if (name === "write_memory") {
    return { result: await executeWriteMemory(args.key as string, args.value), isMemory: true };
  }

  // Try MCP tools
  const { result, serverName } = await executeMCPTool(name, args, mcpServers);
  return { result, mcpServer: serverName };
}
