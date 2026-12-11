# Echoa design system

## Approved reference reading

- **High-fidelity visual direction:** first supplied image. Keep its midnight navy background, bright cyan interaction color, white typography, pixel-art landscape, subtle cloud/mountain decoration, crisp outlined panels, and clear 3-column desktop hierarchy. Use pixel treatment as a deliberate visual signature, not as decoration on every element.
- **Structural wireframe:** second supplied image. Preserve the persistent left navigation, greeting and next action, daily sequence, learner insight, proficiency trend, and concise status areas.
- **Explicit conflict resolved:** the wireframe contains album art and a music player. The master prompt explicitly forbids those on the Dashboard; omit them there. The Music module owns playback and artist/song artwork.
- **Identity:** preserve the E-shaped sound-wave symbol and Echoa wordmark visible in the approved reference. The small pixel-art learner/coach character is a supporting character only, never a logo substitute.

## Dashboard information hierarchy

Desktop composition: navigation rail; main column for greeting, journey and daily plan; right column for current proficiency, skill competencies and one Echoa insight/action. Mobile composition must collapse to a practical menu and a single-column reading order without hiding the next learning action. The product copy and metrics must come from real learner/profile data or clearly identified demo fixtures; do not hard-code illustrative scores as factual user results.

Recommended nav from the high-fidelity reference: Início, Lições, Músicas, Tutor IA, Vocabulário, Evolução, Conquistas and Agenda. “Música” and “Músicas” may be normalized in UI copy once the route map is established. Navigation names should not be invented beyond product scope.

## Tokens and components

Establish CSS variables for background/surface layers, primary cyan, accessible text, borders, status colors, spacing, radius, shadows and motion. Verify contrast; the image's neon colors are art direction, not proof of WCAG contrast. Build shared primitives for navigation, buttons, progress meters, competency rows, activity list states, journey milestones, focus outlines, badges, tooltips and empty/error/loading states.

Use a readable UI typeface for long text; reserve pixel display type for large headings and selected labels. Prefer a consistent icon set (Lucide is approved as a candidate) and do not mix emoji with line icons as the only status cue. Respect keyboard focus and reduced-motion preferences. Dark mode is the initial visual reference; implement light mode only after tokens and contrast are reviewed.

## Interaction and accessibility

- Make “continue today's plan” the single primary Dashboard action.
- Distinguish pending, available, in-progress and completed states with text/icon as well as color.
- Provide keyboard navigation, visible focus, landmarks, accessible names, heading order and screen-reader progress values.
- Make responsive checks at narrow mobile, tablet and desktop widths; prevent horizontal overflow and keep charts understandable without color.
- Use real-world copy and original/licensed art assets. No copyrighted artist image or lyrics in demo fixtures.

## Brand asset

The reference screenshots inform layout and treatment, but are not production assets. The clean transparent `public/brand/echoa-mark.svg` now preserves the approved E/wave symbol, and `EchoaBrand`/`EchoaMark` share it across the Dashboard, auth and module headers. Any new pixel landscape, avatar or character asset must be original or appropriately licensed. Storybook remains a candidate if the component set becomes substantial; it is not part of the initial scaffold.
