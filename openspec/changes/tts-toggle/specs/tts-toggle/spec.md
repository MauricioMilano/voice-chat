# tts-toggle Specification

## Purpose
Enables users to toggle text-to-speech synthesis on or off, switching between voice output mode and text-only mode.

## ADDED Requirements

### Requirement: TTS Toggle Setting
The system SHALL provide a user-configurable `ttsEnabled` setting that controls whether TTS audio is generated for AI responses.

#### Scenario: TTS enabled (default)
- **WHEN** `ttsEnabled` is `true`
- **THEN** the pipeline SHALL call `synthesizeText()` for each text chunk and send audio data to the frontend
- **AND** word highlighting SHALL be active during playback

#### Scenario: TTS disabled (text-only mode)
- **WHEN** `ttsEnabled` is `false`
- **THEN** the pipeline SHALL NOT call `synthesizeText()`
- **AND** all NDJSON events SHALL contain `audio: ""` and `timings: []`
- **AND** text SHALL render in bubbles without audio playback
- **AND** word highlighting SHALL be inactive

#### Scenario: Setting persistence
- **WHEN** user toggles TTS on or off
- **THEN** the setting SHALL be persisted to localStorage under `voice-ai-settings`
- **AND** the setting SHALL be included in cookie sync via `saveSettings()`

#### Scenario: Setting default
- **WHEN** the application loads and no saved preference exists
- **THEN** `ttsEnabled` SHALL default to `true` (TTS on)

#### Scenario: Setting flows through request chain
- **WHEN** user initiates a voice or text interaction
- **THEN** `ttsEnabled` SHALL be included in the request body to `/api/chat`
- **AND** the API route SHALL forward it to `runAgenticPipeline`
- **AND** `runAgenticPipeline` SHALL pass it as `produceTTS` to `consumeLLMStream`

### Requirement: TTS Toggle UI
The system SHALL expose the TTS toggle in the Settings Modal, Behavior tab.

#### Scenario: Toggle placement
- **WHEN** user opens the Settings Modal
- **THEN** the TTS toggle SHALL appear in the Behavior tab
- **AND** it SHALL be grouped with other behavioral toggles (`showChatHistory`, `showStats`)

#### Scenario: Toggle label
- **WHEN** the toggle is rendered
- **THEN** the label SHALL be "Voice Output" or similar plain-language term
- **AND** the subtitle SHALL clarify "Play AI responses as audio" or equivalent