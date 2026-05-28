# Agent Instructions: Jade Octopus Hum

I am a highly sophisticated automated coding agent with expert-level knowledge of the Jade Octopus Hum codebase. This project is a voice-enabled agentic chat application with a unique Pinterest-inspired aesthetic.

## Quick Links
- [Architecture Overview](doc/01-arquitetura.md)
- [Design Specification](DESIGN.md) - **CRITICAL** for UI/UX
- [Frontend Guide](doc/02-frontend.md)
- [AI Coding Rules](AI_RULES.md) - Tech stack & conventions
- [OpenSpec Workflow](openspec/config.yaml) - Task management

## Tech Stack & Commands
- **Frontend**: Next.js 15+ (App Router), TypeScript, Tailwind CSS, Shadcn/UI, Lucide Icons.
- **Sidecar**: Python (FastAPI), faster-whisper (STT), piper-tts (TTS).
- **Communication**: NDJSON streaming for chat; POST to `:8000/stt` and `:8000/tts` for audio.

### Commands
- `pnpm dev`: Start Next.js (Port 3000)
- `python sidecar/main.py`: Start Voice Sidecar (Port 8000) - requires venv.
- `pnpm build`: Production build.
- `pnpm lint`: Run ESLint.

## Design Philosophy (The Pinterest Way)
Refer to [DESIGN.md](DESIGN.md) for detailed specs.
- **Chrome**: Quiet warm-cream neutral palette (`#f6f6f3`).
- **Accent**: Pinterest Red (`#e60023`) reserved exclusively for primary CTAs and active states.
- **Geometry**: 16px radius (`rounded-2xl` equivalents) for most elements; 32px for large cards/modals. No sharp corners.
- **Typography**: Pin Sans (or Inter/Manrope) with tight letter-spacing (-1.2px) for headings.
- **Masonry**: Image-first discovery using column-based masonry grids with tight 8px gutters.

## Project Structure
- `src/app/`: App Router routes and API handlers.
- `src/components/ui/`: Shadcn/UI base components.
- `src/components/`: Business-logic components (e.g., [voice-interface.tsx](src/components/voice-interface.tsx)).
- `sidecar/`: Python-based audio processing services.
- `openspec/`: Change management and task tracking.

## Guiding Principles
1. **Tool-First**: The agent uses Local, Built-in, and MCP tools. Follow the multi-iteration loop pattern in [pipeline.ts](src/app/api/chat/pipeline.ts).
2. **Audio Offline**: Keep heavy STT/TTS in the [sidecar/](sidecar/) to avoid blocking the Node.js event loop.
3. **Spec-Driven**: Always check `openspec/changes/` for current work-in-progress and follow the OpenSpec skill lifecycle (propose -> apply -> archive).
4. **Link, Don't Embed**: Do not duplicate [doc/](doc/) content; link to it.
