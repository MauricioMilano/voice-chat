import { NextRequest, NextResponse } from "next/server";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { MCPServerConfig } from "@/lib/message-types";

export interface ProbeResult {
  ok: boolean;
  tools: Array<{ name: string; description?: string }>;
  error?: string;
}

export async function POST(req: NextRequest): Promise<NextResponse<ProbeResult>> {
  let config: MCPServerConfig;
  try {
    config = await req.json();
  } catch {
    return NextResponse.json({ ok: false, tools: [], error: "Invalid request body" }, { status: 400 });
  }

  // Only support network transports for probing (stdio requires a local process)
  if (config.transport === "stdio") {
    return NextResponse.json({
      ok: false,
      tools: [],
      error: "stdio servers are tested at conversation time (no network probe available)",
    });
  }

  if (!config.url) {
    return NextResponse.json({ ok: false, tools: [], error: "URL is required" }, { status: 400 });
  }

  const client = new Client({ name: "voice-agent-probe", version: "1.0.0" });
  try {
    const transport =
      config.transport === "sse"
        ? new SSEClientTransport(new URL(config.url))
        : new StreamableHTTPClientTransport(new URL(config.url));

    await client.connect(transport);
    const result = await client.listTools();
    const tools = result.tools.map((t) => ({ name: t.name, description: t.description }));
    return NextResponse.json({ ok: true, tools });
  } catch (err) {
    return NextResponse.json({ ok: false, tools: [], error: (err as Error).message });
  } finally {
    try { await client.close(); } catch {}
  }
}
