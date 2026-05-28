# Proposal: Word-by-Word Text Highlighting

## Problem
Currently, when the AI agent speaks (TTS) or the user speaks (STT), the text is displayed as a static block. There is no visual feedback indicating which specific word is being processed or spoken in real-time. This lack of synchronization makes the interface feel less interactive and harder to follow, especially for longer responses.

## Solution
Implement a real-time word-level highlighting system. This involves extracting word-level timestamps from the Speech-to-Text (STT) engine and estimating word durations for the Text-to-Speech (TTS) engine. The frontend will then use these timings to highlight the current word using the Pinterest brand colors (Red background, White text).

## Goals
- **Real-time STT Highlighting**: Show the user's spoken words appearing in sync with their speech.
- **Synchronized TTS Highlighting**: Highlight the AI's response word-by-word as it is played back.
- **Pinterest Aesthetic**: Use `bg-[#e60023]` (Pinterest Red) and `text-white` for the active word highlight.
- **Low Latency**: Ensure the timing metadata does not block the audio stream or the UI.

## User Experience
- As the user speaks, their transcription appears with the current word highlighted.
- When the assistant responds, a "follow-along" highlight moves through the text, making it easy to read while listening.
- Smooth transitions between words for a polished, high-end feel.
