# Tasks: Pinterest Aesthetic Overhaul

## Phase 1: Global Configuration 🛠️
- [x] Update `tailwind.config.ts` with DESIGN.md color palette (primary #e60023, surface-card #f6f6f3, etc.)
- [x] Extend `borderRadius` in Tailwind: `md: '16px'`, `lg: '32px'`.
- [x] Add custom `tracking` (letter-spacing) utilities for headings (-1.2px).
- [x] Import Inter or Manrope in `layout.tsx` and set it as the primary sans font.

## Phase 2: Layout & Canvas 🖼️
- [x] Refactor `RootLayout` in `src/app/layout.tsx` to remove background constraints and set global background to `#ffffff`.
- [x] Update `src/app/page.tsx` to handle a full-width responsive grid instead of a centered container.
- [x] Implement a basic `DiscoveryCanvas` (Masonry Grid) using Tailwind `columns-*` or a flex-wrap approach.

## Phase 3: Component Redesign 🎨
- [x] **Shadcn UI Base Components**:
    - [x] Update `src/components/ui/button.tsx`: apply `rounded-2xl` (for md radius) or `rounded-full` for icon/pill variants. Set height to 40px for standard variants.
    - [x] Update `src/components/ui/card.tsx`: ensure global `rounded-2xl` (16px) or `rounded-[32px]` (32px) for lg.
    - [x] Update `src/components/ui/badge.tsx`: use `rounded-full` and proper Pinterest semantic colors.
    - [x] Update `src/components/ui/input.tsx` and `textarea.tsx`: apply `rounded-full` for search/inputs and `rounded-2xl` for textareas.
    - [x] Update `src/components/ui/dialog.tsx` and `sheet.tsx`: apply `rounded-[32px]` to content containers.
- [x] **VoiceInterface**:
    - [x] Decouple Mic from the main scroll area.
    - [x] Re-implement Mic as a floating red pill (`rounded-full`) at bottom-center.
    - [x] Update transcription review modal to use 32px radius and cream background.
- [x] **Timeline/Pins**:
    - [x] Update `TimelineItem` rendering to use 16px rounded cards with `bg-surface-card`.
    - [x] Align user/assistant messages to the masonry flow rather than left/right chat bubbles.
- [x] **ToolCallRow**:
    - [x] Update radius to 16px.
    - [x] Style errors using Pinterest-friendly deep reds (`#9e0a0a`).

## Phase 4: Polish & Performance ⚡
- [x] Ensure all hover states use `primary-pressed` (#cc001f).
- [x] Verify typography scale against DESIGN.md (Display XL/LG, Heading XL).
- [x] Add soft transition animations for "Pin" entry.
