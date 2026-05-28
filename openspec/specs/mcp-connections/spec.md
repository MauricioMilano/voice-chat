# mcp-connections Specification

## Purpose
Defines the MCP server configuration UI, per-request server config forwarding, server-side connection management, and the supported MCP transport types.

## Requirements

### Requirement: MCP Server Configuration UI
The system SHALL provide a UI panel in the settings modal where users can add, edit, enable/disable, and remove MCP server configurations. Configurations SHALL be persisted in `localStorage` under the key `mcp_servers`.

#### Scenario: Add a new stdio server
- **WHEN** the user fills in a server name, selects `stdio` transport, provides a command and optional args, and saves
- **THEN** the config SHALL be stored in `mcp_servers` with `{ id, name, transport: "stdio", command, args, enabled: true }`

#### Scenario: Add a new SSE or Streamable HTTP server
- **WHEN** the user selects `sse` or `streamable-http` transport and provides a URL
- **THEN** the config SHALL be stored with `{ id, name, transport, url, enabled: true }`

#### Scenario: Disable a server without deleting
- **WHEN** the user toggles a server's enabled switch to off
- **THEN** `enabled` SHALL be set to `false` in localStorage and the server SHALL be excluded from the next request's `mcpServers[]` payload

### Requirement: MCP Server Configs Sent Per Request
The system SHALL include only enabled MCP server configs in every `/api/chat` POST body so the server knows which MCP connections to establish.

#### Scenario: Enabled servers included in request
- **WHEN** the user has two MCP servers configured, one enabled and one disabled
- **THEN** the POST body SHALL include only the enabled server in `mcpServers[]`

### Requirement: Server-side MCP Connection Management
The server SHALL connect to each MCP server on demand and cache the connection for reuse across requests within the same Node.js process lifetime.

#### Scenario: First connection for a server
- **WHEN** a server config appears in `mcpServers[]` for the first time
- **THEN** the server SHALL establish the connection using the appropriate transport, list available tools, and cache the result

#### Scenario: Reuse cached connection
- **WHEN** the same server config (same ID and command/URL) appears in a subsequent request
- **THEN** the server SHALL reuse the cached MCP client without reconnecting

#### Scenario: Reconnect on stale connection
- **WHEN** a cached MCP client is disconnected or unhealthy
- **THEN** the server SHALL reconnect before listing tools

### Requirement: Supported MCP Transports
The system SHALL support three MCP transport types: stdio, SSE, and Streamable HTTP, using `@modelcontextprotocol/sdk`.

#### Scenario: Stdio transport
- **WHEN** transport is `"stdio"` with a valid `command` and optional `args`
- **THEN** the server SHALL use `StdioClientTransport` to spawn and connect to the process

#### Scenario: SSE transport
- **WHEN** transport is `"sse"` with a valid `url`
- **THEN** the server SHALL use `SSEClientTransport` to connect

#### Scenario: Streamable HTTP transport
- **WHEN** transport is `"streamable-http"` with a valid `url`
- **THEN** the server SHALL use `StreamableHTTPClientTransport` to connect
