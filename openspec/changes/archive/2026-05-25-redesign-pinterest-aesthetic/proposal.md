# Proposal: Pinterest Aesthetic Overhaul

## Problem
The current UI is a generic "chat-in-a-box" interface using standard Tailwind colors and small border radii. It fails to reflect the "Pinterest-inspired aesthetic" defined in `DESIGN.md`, which calls for high-radius cards, a specific warm-cream/white palette, and photography-first masonry layouts.

## Proposed Solution
Systematically update the global configuration and component library to align with `DESIGN.md`. This includes a full rethink of the conversation layout from a linear chat to a discovery-focused canvas.

## Key Changes
- **Theme Alignment**: Synchronize `tailwind.config.ts` with the color palette, typography, and border-radius specs from `DESIGN.md`.
- **Canvas Layout**: Transition from a centered 80vh box to a full-width masonry-style discovery board.
- **Component Refresh**: Update all UI components (Buttons, Cards, Badges) to use the 16px/32px radius and the #e60023 primary accent.
- **Typography Overhaul**: Implement Pin Sans (or Inter/Manrope fallback) with tight letter-spacing for large display headings.

## Non-Goals
- Changing the underlying AI pipeline or sidecar logic.
- Adding social features (User profiles, likes, pins).
- Full mobile app development (focus remains on responsive web).
