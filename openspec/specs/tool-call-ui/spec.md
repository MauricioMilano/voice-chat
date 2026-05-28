# tool-call-ui Specification

## Purpose
Defines the collapsible tool call row component in the conversation UI, including in-progress state, error state, and MCP server source labeling.

## Requirements

### Requirement: Collapsible Tool Call Row
The system SHALL render a collapsible row in the conversation UI for each `tool_call`/`tool_result` event pair received from the stream, showing the tool name and execution duration in the collapsed state.

#### Scenario: Collapsed tool call row
- **WHEN** a `tool_call` event is received followed by a `tool_result` event
- **THEN** the conversation SHALL display a collapsed row showing the tool icon, tool name, and execution duration in milliseconds

#### Scenario: Expanding a tool call row
- **WHEN** the user clicks a collapsed tool call row
- **THEN** the row SHALL expand to show the full `args` as formatted JSON and the `result` as plain text

#### Scenario: Collapsing an expanded row
- **WHEN** the user clicks an expanded tool call row
- **THEN** the row SHALL collapse back to the summary view

### Requirement: In-progress Tool Indicator
The system SHALL show a loading indicator for a tool call that has been started (tool_call event received) but not yet completed (tool_result not yet received).

#### Scenario: Tool execution in progress
- **WHEN** a `tool_call` event arrives but no corresponding `tool_result` has arrived yet
- **THEN** the row SHALL display a spinner and the tool name without duration

#### Scenario: Tool execution completes
- **WHEN** the matching `tool_result` event arrives
- **THEN** the spinner SHALL be replaced by the duration label and the row SHALL become expandable

### Requirement: Error State for Failed Tools
The system SHALL visually distinguish tool calls that returned an error from those that succeeded.

#### Scenario: Failed tool result
- **WHEN** a `tool_result` event has `isError: true`
- **THEN** the row SHALL display a red error indicator and show the error message in the expanded view

### Requirement: MCP Tool Source Label
The system SHALL display the originating MCP server name for tools that come from an MCP connection, distinguishing them from built-in tools.

#### Scenario: MCP tool row label
- **WHEN** a tool result originates from an MCP server named "filesystem"
- **THEN** the collapsed row SHALL display "filesystem / read_file" rather than just "read_file"
