# TernaryCode — The native workspace for every coding agent

## Mission
Create implementation-ready, token-driven UI guidance for TernaryCode — The native workspace for every coding agent that is optimized for consistency, accessibility, and fast delivery across marketing site.

## Brand
- Audience: developers and technical teams
- Product surface: marketing site

## Style Foundations
- Visual style: structured, tokenized, content-first
- Main font style: `font.family.primary=Inter`, `font.family.stack=Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif`, `font.size.base=13.5px`, `font.weight.base=400`, `font.lineHeight.base=21.33px`
- Typography scale: `font.size.xs=11px`, `font.size.sm=12px`, `font.size.md=12.5px`, `font.size.lg=13px`, `font.size.xl=13.5px`, `font.size.2xl=14px`, `font.size.3xl=14.5px`, `font.size.4xl=15px`
- Color palette: `color.text.primary=#f0f0f3`, `color.text.secondary=#9d9da7`, `color.text.tertiary=#6c6c76`, `color.text.inverse=#a1a1aa`, `color.surface.base=#000000`, `color.surface.muted=#ffffff`, `color.surface.raised=#2e6be6`, `color.surface.strong=#18181c`
- Spacing scale: `space.1=4px`, `space.2=5px`, `space.3=6px`, `space.4=7px`, `space.5=8px`, `space.6=9px`, `space.7=10px`, `space.8=11px`
- Radius/shadow/motion tokens: `radius.xs=6px`, `radius.sm=7px`, `radius.md=8px`, `radius.lg=9px`, `radius.xl=11px`, `radius.2xl=12px`, `radius.step7=16px`, `radius.step8=999px` | `shadow.1=rgba(255, 255, 255, 0.11) 0px 0px 0px 1px inset`, `shadow.2=rgba(255, 255, 255, 0.07) 0px 0px 0px 1px inset, rgba(255, 255, 255, 0.06) 0px 1px 0px 0px inset`, `shadow.3=rgba(0, 0, 0, 0.08) 0px -2px 0px 0px inset, rgba(255, 247, 236, 0.28) 0px 10px 32px -8px`, `shadow.4=rgba(255, 255, 255, 0.11) 0px 0px 0px 1px inset, rgba(255, 255, 255, 0.06) 0px 1px 0px 0px inset` | `motion.duration.instant=150ms`, `motion.duration.fast=200ms`, `motion.duration.normal=250ms`, `motion.duration.slow=360ms`

## Accessibility
- Target: WCAG 2.2 AA
- Keyboard-first interactions required.
- Focus-visible rules required.
- Contrast constraints required.

## Writing Tone
Concise, confident, implementation-focused.

## Rules: Do
- Use semantic tokens, not raw hex values, in component guidance.
- Every component must define states for default, hover, focus-visible, active, disabled, loading, and error.
- Component behavior should specify responsive and edge-case handling.
- Interactive components must document keyboard, pointer, and touch behavior.
- Accessibility acceptance criteria must be testable in implementation.

## Rules: Don't
- Do not allow low-contrast text or hidden focus indicators.
- Do not introduce one-off spacing or typography exceptions.
- Do not use ambiguous labels or non-descriptive actions.
- Do not ship component guidance without explicit state rules.

## Guideline Authoring Workflow
1. Restate design intent in one sentence.
2. Define foundations and semantic tokens.
3. Define component anatomy, variants, interactions, and state behavior.
4. Add accessibility acceptance criteria with pass/fail checks.
5. Add anti-patterns, migration notes, and edge-case handling.
6. End with a QA checklist.

## Required Output Structure
- Context and goals.
- Design tokens and foundations.
- Component-level rules (anatomy, variants, states, responsive behavior).
- Accessibility requirements and testable acceptance criteria.
- Content and tone standards with examples.
- Anti-patterns and prohibited implementations.
- QA checklist.

## Component Rule Expectations
- Include keyboard, pointer, and touch behavior.
- Include spacing and typography token requirements.
- Include long-content, overflow, and empty-state handling.
- Include known page component density: links (35), buttons (14), cards (6), navigation (3), lists (2).


## Quality Gates
- Every non-negotiable rule must use "must".
- Every recommendation should use "should".
- Every accessibility rule must be testable in implementation.
- Teams should prefer system consistency over local visual exceptions.

## FormatDeck implementation notes
- Scope approved by the user: landing, dedicated Tools catalog and formatter editor; retain FormatDeck content, sections, and tool behavior.
- CSS must map these foundations to shared semantic tokens in `src/style.css`. Inter is primary; monospace remains for code and keyboard shortcuts.
- `--color-accent` uses `#2e6be6` for filled actions. `--color-link` uses `#9dbbff` for small text and focus because the filled-action blue does not meet text contrast on every dark panel.
- `#6c6c76` must not be used for small readable text on raised panels; use secondary `#9d9da7`. `#ffffff` is reserved for document preview and text on primary actions, not dark shell backgrounds.
- The supplied 4–11px spacing values must govern micro-spacing; larger section gaps use multiples of the 4px base. The supplied 11–15px type scale governs labels/body, not display headings.
- WhatsApp content and color-tool swatches retain their domain colors; they are output examples, not competing brand accents.
- Inputs and actions must provide at least 44px touch areas; catalog filters use `aria-pressed`, loading results use `aria-busy`, dialogs provide a visible close control and Escape support.
- Empty, processing, invalid-input, disabled-copy, and copy-feedback states must remain legible. Mobile editors must retain tool access through the native select.
- Editor settings must use visible labels and native selects/checks; file import must expose loading and rejection feedback, preserve input on failure, and confirm overwriting edited input. The replacement dialog must autofocus Batal and support Escape. File inputs accept one UTF-8 file up to 5 MiB.
- WhatsApp formatting actions must preserve textarea selection and return focus. Parser diagnostics must show sourced locations with a focus-and-select action; copy/download must be disabled while results are stale or processing.
- The full-page field uses a fixed dot grid with a side mask, a separate top glow, and small pixel glyphs. The grid stays dim on mobile; glyphs use opacity-only state animation with randomized run phases and disabled animation under `prefers-reduced-motion`. Theme variables provide light-surface equivalents. Keep the animated field on the home page, in Tools and in the editor. Reduce glyph density on small screens. The motion control pauses the field and the processor across route changes.

## FormatDeck home and Tools
- On the home page, the stacked SVG processor represents the selected demo format. Keep it legible on touch devices and without WebGL. Pause the illustration offscreen, expose a pause control and respect reduced motion.
- Keep the full catalog at `/#tools`. Its heading, search field, category filters and optional examples precede the tool grid. Use one column on phones, two on tablets and three on wide displays.
- Preserve the editor hash routes and the confirmation before leaving unsaved work. Use text alongside symbols so users can identify tools without relying on color.
