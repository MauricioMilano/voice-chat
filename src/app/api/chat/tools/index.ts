import type { MCPServerConfig } from "@/lib/message-types";
import { timeDateSchema, execute as executeTimeDate } from "./time-date";
import { calculatorSchema, execute as executeCalculator } from "./calculator";
import { webSearchSchema, execute as executeWebSearch } from "./web-search";
import { getMCPToolSchemas, executeMCPTool } from "./mcp-manager";

const BUILTIN_NAMES = ["time_date", "calculator", "web_search"] as const;

export interface ToolDefinition {
  schema: unknown;
  serverName?: string;
}

export async function buildToolRegistry(
  enabledTools: string[],
  mcpServers: MCPServerConfig[]
): Promise<{ tools: ToolDefinition[]; mcpServers: MCPServerConfig[] }> {
  const tools: ToolDefinition[] = [];

  if (enabledTools.includes("time_date")) {
    tools.push({ schema: timeDateSchema });
  }
  if (enabledTools.includes("calculator")) {
    tools.push({ schema: calculatorSchema });
  }
  if (enabledTools.includes("web_search")) {
    tools.push({ schema: webSearchSchema });
  }

  const mcpSchemas = await getMCPToolSchemas(mcpServers);
  for (const mcp of mcpSchemas) {
    tools.push({ schema: mcp.schema, serverName: mcp.serverName });
  }

  return { tools, mcpServers };
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  mcpServers: MCPServerConfig[]
): Promise<{ result: string; mcpServer?: string }> {
  if (name === "time_date") {
    return { result: await executeTimeDate() };
  }
  if (name === "calculator") {
    return { result: await executeCalculator(args.expression as string) };
  }
  if (name === "web_search") {
    return { result: await executeWebSearch(args.query as string) };
  }

  // Try MCP tools
  const { result, serverName } = await executeMCPTool(name, args, mcpServers);
  return { result, mcpServer: serverName };
}
