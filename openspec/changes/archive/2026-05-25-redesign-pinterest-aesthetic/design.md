# Design: Pinterest Aesthetic Overhaul

## 1. Visual Foundation

### Palette (Sync with DESIGN.md)
- **Primary**: `#e60023` (Pinterest Red) - used for key actions (Mic button, main "Send").
- **Surface**: `#f6f6f3` (Warm Cream) - used for card backgrounds.
- **Canvas**: `#ffffff` (True White) - page background.
- **Ink**: `#000000` - primary text.
- **Hairline**: `#dadad3` - used for subtle dividers (no heavy borders).

### Geometry
- **Primary Radius**: `16px` (`rounded-2xl`) for most components and cards.
- **Secondary Radius**: `32px` (`rounded-[32px]`) for larger layout containers or prominent buttons.
- **Gutter**: `8px` for all grid spacing.
- **Shadows**: Remove all `shadow-sm/md/lg`. Use only soft scrims for modals. The design should feel flat and clean.

### Typography
- **Headlines**: Inter/Manrope with `font-bold` and `tracking-[-1.2px]`.
- **Text Contrast**: Use `text-ink` for high contrast and `text-mute` (#62625b) for secondary info.

## 2. Component Rethinking

### 2.1 The "Pin" Conversation Card
Currently, messages are bubbles. In the new design, each interaction turn (User + AI Response) is a "Pin" in a masonry grid.
- **Radius**: `16px`
- **Background**: `bg-surface-card` (#f6f6f3)
- **Content**: Tool calls and assistant text are nested within this primary card.
- **Borders**: Replace `border` with `border-hairline` or remove entirely where proximity handles the grouping.

### 2.2 The Floating Voice Interface
Instead of a fixed footer, the Voice Interface is a floating pill at the bottom-center.
- **Collapsed**: A red circle with a Mic icon (`rounded-full`).
- **Expanded**: A pill with "Listening..." or transcription text.
- **Container**: `bg-surface-elevated` (#ffffff) with `rounded-full` and a subtle hairline border.

### 2.3 The Masonry Grid
The main scroll area becomes a the `DiscoveryCanvas`.
- Uses `columns-1 sm:columns-2 lg:columns-3` with `gap-2` (8px).
- Every card is an `inline-block` to avoid column breaks.
- Vertical padding on cards should be tight (`p-3` or `p-4`).

## 3. Implementation Steps
1. **Config Update**: Modify `tailwind.config.ts` to include the specific colors and extensions.
2. **Global CSS**: Update `--radius` and font imports.
3. **Layout Refactor**: Modify `src/app/page.tsx` and `layout.tsx` for the full-width canvas.
4. **VoiceInterface Refactor**: Break out the Mic into a floating fixed component and make the timeline a masonry grid.
