## ADDED Requirements

### Requirement: Organic Recording State
The system SHALL display an organic, animating "wave" or "blob" feedback loop whenever the voice interface is in the recording state.

#### Scenario: User starts recording
- **WHEN** the user initiates microphone recording (`isRecording` becomes true)
- **THEN** an underlying colored element expands behind the microphone button
- **THEN** it smoothly interpolates its corner radii and scale to mimic a liquid/blob natural pulse (the "wave")

### Requirement: Fluid Processing Transition
The system SHALL display a dynamic loading state gracefully transitioning from the recording "blob" whenever transitioning to `isProcessing`.

#### Scenario: User stops recording and processing begins
- **WHEN** `isRecording` becomes false and `isProcessing` becomes true
- **THEN** the recording blob morphs into a smaller, contained form (e.g. solid circle)
- **THEN** loading indicators (such as bouncing dots or rhythmic pulses) appear inside this form to indicate activity

### Requirement: Idle State Graceful Return
The system SHALL smoothly return the UI to the resting/idle state when processing concludes.

#### Scenario: Processing completes
- **WHEN** `isProcessing` becomes false and no active recording is occurring
- **THEN** the loading indicators gracefully fade out
- **THEN** the microphone button returns to its standard resting geometry without jarring resets
