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

## Dashboard 2D/pixel-art direction

The supplied images are retained as documentation references at `docs/design-references/echoa-dashboard-primary-reference.png` and `docs/design-references/echoa-retro-supplementary-wireframe.png`. The first image governs Dashboard hierarchy and art direction. The second contributes compact retro motifs only; its player, cassette, portrait and album-art content do not belong on the Dashboard.

### Tokens and pixel rules

- Global CSS custom properties now cover navy and raised surfaces, borders and focus, cyan/blue/violet accents, semantic success/warning/danger, readable foreground tiers, a compact type scale, 4px-based spacing, panel/control/pill radii, hard pixel shadows, and fast/standard motion. `apps/web/src/app/globals.css` is the token source of truth.
- Keep a 4px visual pixel step for authored block art. Use 1px interface outlines, 4px panel corners, 2px control corners, and a 3px offset frame shadow. Avoid blurred panel shadows, repeated glow and gradients on controls.
- Keep pixel art focused on the journey landscape, mascot and selected status markers. Do not pixelate paragraphs, charts or every icon. Reserve crisp-edge/image-rendering treatment for authored pixel assets.
- Keep Arial/Helvetica for body copy and the existing bold readable heading treatment. No local display font was present in the audited checkout; do not make body copy pixel-styled or depend on an unavailable font.
- Preserve the current Echoa E/wave logo and blue companion. Do not substitute a generic robot, stock portrait or screenshot crop. New sprites must be consistent with the existing blue companion and authored for Echoa.

### Shared primitives

`apps/web/src/components/pixel-ui.tsx` and `pixel-ui.module.css` provide reusable `PixelPanel`, `PixelButton`, `PixelProgress`, `PixelBadge`, `PixelIcon`, `PixelSectionHeader`, `PixelEmptyState`, `PixelLoadingState` and `PixelErrorState`. Use them where they fit; do not wrap every content group in a card merely to apply the visual language. Keep domain-specific layout and semantics in the feature component.

- Buttons support links and native disabled/button behavior, retain keyboard focus, and use square cyan/raised navy treatments.
- Progress exposes bounded progressbar values and text labels. Only render it when real numeric progress exists.
- Empty, loading and error states announce appropriately; loading and shared transitions respect reduced motion.
- Badges include readable text, not color alone. Icons are decorative unless an accessible label is supplied.

### Dashboard data rules

- Preserve the reference's left navigation, greeting, island journey, daily plan, Echoa insight, fluency summary and six competencies. Keep Music playback and artist/album imagery in the Music module.
- In authenticated views, mark only the current value supported by learner data. Do not fabricate completed/future island scores, CEFR labels, or milestone history. The development preview may retain its example values only while it is visibly labeled illustrative.
- XP, game level and practice streak remain distinct from fluency estimates. Keep confidence and provisional-estimate caveats near the supported metric.
- At mobile widths, keep the existing compact navigation and readable single-column order. Keep the current fluency marker within the journey scene and preserve a clear text alternative through meter semantics.

### Lessons catalog slice

- `/licoes` now uses the shared frame, section header, icon, badge, action and state primitives. Skill filters and counts derive only from the published activities returned by the API. The cards retain title, introduction/objective, question preview, difficulty/practice flag and activity link.
- Per-activity learner progress is not part of the current `GET /api/v1/activities` response. The catalog links to `/evolucao` for evidence-backed progress and does not fabricate started/completed states or percentages. Add per-activity progress only alongside an explicitly owned, learner-scoped API contract.
- Empty, loading, error, unauthorized and retry states remain available. Session flow and activity endpoints are unchanged.

## Interaction and accessibility

- Make “continue today's plan” the single primary Dashboard action.
- Distinguish pending, available, in-progress and completed states with text/icon as well as color.
- Provide keyboard navigation, visible focus, landmarks, accessible names, heading order and screen-reader progress values.
- Make responsive checks at narrow mobile, tablet and desktop widths; prevent horizontal overflow and keep charts understandable without color.
- Use real-world copy and original/licensed art assets. No copyrighted artist image or lyrics in demo fixtures.

## Brand asset

The reference screenshots inform layout and treatment, but are not production assets. The clean transparent `public/brand/echoa-mark.svg` preserves the approved E/wave symbol, and `EchoaBrand`/`EchoaMark` share it across the Dashboard, auth and module headers. The authored `public/art/journey-islands.svg` is the current landscape asset. The companion is a CSS-built illustration; the public asset inventory has no character sprite sheet or separate icon atlas. Keep that inventory intentional: place authored/reviewed brand marks in `public/brand/`, original scenes/sprites in `public/art/`, and consume them through shared components. Keep Lucide as the line-icon set; do not use stock imagery or crop reference screenshots. Any new character/landscape must be original or appropriately licensed. Do not pixelate arbitrary photos into permanent assets. Storybook remains a candidate if the component set becomes substantial; it is not part of the initial scaffold.
