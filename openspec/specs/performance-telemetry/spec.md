## ADDED Requirements

### Requirement: Latency Metric Capture
The system SHALL capture performance timestamps for critical stages of the voice conversational loop.

#### Scenario: Timestamp collection
- **WHEN** the recording stops and STT starts
- **THEN** the system SHALL record the start time ($T_0$)
- **WHEN** the STT response is received
- **THEN** the system SHALL calculate the STT duration as $T_{stt} - T_0$
- **WHEN** the first audio chunk of the assistant response is received
- **THEN** the system SHALL calculate the Time-to-First-Word (TTFW) as $T_{ttfw} - T_0$
- **WHEN** the `final` event is received
- **THEN** the system SHALL calculate the Total AI Latency as $T_{final} - T_{ai\_start}$

### Requirement: Voice Duration Accumulation
The system SHALL track the cumulative duration of audio played to the user during a single assistant response.

#### Scenario: Cumulative speech tracking
- **WHEN** multiple audio chunks are played in succession
- **THEN** the system SHALL sum the duration of each decoded audio buffer and maintain a running total for the current turn

### Requirement: Performance Stats Display
The system SHALL display the performance metrics for the last turn in a small footer within the chat interface, and this display MUST be toggleable.

#### Scenario: Display performance footer
- **WHEN** "Show Performance Stats" is enabled in settings and an assistant response completes
- **THEN** a footer SHALL appear showing STT, TTFW, AI Total, and Voice duration
- **WHEN** a new turn starts
- **THEN** the previous turn stats SHALL be cleared or updated with the new turn's data
