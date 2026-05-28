# Proposal: Dynamic Voice Selection per Agent

## Problem
Currently, the application uses a single, hardcoded voice model (`pt_BR-faber-medium.onnx`) for all agents. There is no way for a user to choose different voices for different agents, nor can they easily use other Piper TTS voices they might have downloaded to the sidecar directory.

## Solution
Update the system to support dynamic voice selection. The Python sidecar will be updated to discover all available `.onnx` models in its directory and allow specifying which model to use for synthesis. The frontend will fetch this list of available voices and allow users to assign a specific voice to each Agent Profile.

## Goals
- **Voice Discovery**: Sidecar automatically lists all `.onnx` models in its folder.
- **Dynamic Synthesis**: Sidecar loads and caches voice models on demand based on request parameters.
- **Agent-Voice Binding**: Each Agent Profile can store a `voiceProfile` corresponding to a specific model file.
- **UI Selection**: A dropdown menu in the Agent settings to choose from available voices.

## User Experience
- Dropdown in Agent settings showing all locally available voices (e.g., "Faber", "Leila", "Edilsom").
- Immediate voice change when switching between agents.
- Support for adding new voices simply by dropping `.onnx` and `.json` files into the `sidecar/` folder.
