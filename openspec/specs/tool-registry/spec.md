# tool-registry Specification

## Purpose
Defines the built-in tool definitions and MCP tool proxy that compose the AI's tool registry, including time/date, calculator, web search, and dynamically loaded MCP server tools.

## Requirements

### Requirement: Built-in Tool Definitions
The system SHALL expose four built-in tools — `time_date`, `calculator`, `web_search`, and MCP-sourced tools — as OpenAI-compatible function schemas that can be passed to the LLM.

#### Scenario: Tool schema registration
- **WHEN** the pipeline builds the tool registry with all built-in tools enabled
- **THEN** each tool SHALL appear in the `tools` array sent to the LLM with a valid `name`, `description`, and `parameters` JSON schema

#### Scenario: Selective tool enabling
- **WHEN** the client sends `enabledTools: ["time_date", "calculator"]`
- **THEN** the registry SHALL only include those two tools and SHALL NOT include `web_search` or MCP tools

### Requirement: Time/Date Tool
The system SHALL provide a `time_date` tool that returns the current date and time in ISO 8601 format and the local timezone name.

#### Scenario: Successful time retrieval
- **WHEN** the LLM calls `time_date` with no arguments
- **THEN** the tool SHALL return a JSON string containing `datetime` (ISO 8601) and `timezone`

### Requirement: Safe Calculator Tool
The system SHALL provide a `calculator` tool that evaluates mathematical expressions using `mathjs.evaluate()` and SHALL NEVER use `eval()` or `new Function()`.

#### Scenario: Valid arithmetic expression
- **WHEN** the LLM calls `calculator` with `expression: "12 * (3 + 4) / 2"`
- **THEN** the tool SHALL return the numeric result as a string: `"42"`

#### Scenario: Invalid or unsafe expression
- **WHEN** the LLM calls `calculator` with a non-mathematical string (e.g., `"process.exit(1)"`)
- **THEN** the tool SHALL return an error string without executing any code and SHALL NOT throw an unhandled exception

### Requirement: Web Search Tool
The system SHALL provide a `web_search` tool that queries DuckDuckGo via `duck-duck-scrape` and returns the top 5 results as a JSON array of `{ title, snippet, url }` objects.

#### Scenario: Successful search
- **WHEN** the LLM calls `web_search` with `query: "São Paulo weather today"`
- **THEN** the tool SHALL return up to 5 results with non-empty `title` and `snippet` fields

#### Scenario: Search failure or scraping error
- **WHEN** `duck-duck-scrape` throws an error or returns no results
- **THEN** the tool SHALL return a structured error object `{ error: "search unavailable" }` without crashing the pipeline

### Requirement: MCP Tool Proxy
The system SHALL dynamically load tools from connected MCP servers and proxy their execution through the tool registry.

#### Scenario: MCP tool appears in registry
- **WHEN** an MCP server is connected and exposes a tool named `read_file`
- **THEN** the tool registry SHALL include `read_file` with the schema provided by the MCP server

#### Scenario: MCP tool execution
- **WHEN** the LLM calls an MCP-sourced tool with valid arguments
- **THEN** the tool registry SHALL route the call to the originating MCP client and return its result as a string
