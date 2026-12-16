---
description: Anti-slop UI rules and required skills for every frontend change in Bangalore Bikes
trigger: always_on
---

When building, redesigning, or styling any page or component in this repository:
1. Activate and follow `.agents/skills/design-taste-frontend/SKILL.md`, `.agents/skills/frontend-design/SKILL.md`, and `.github/skills/impeccable/SKILL.md`.
2. Respect `PRODUCT.md` and `DESIGN.md`:
   - Fonts: `Archivo` (`--font-display`), `Figtree` (`--font-sans`), and `Source Serif 4` (`--font-serif`, `.post-body` long-form reading only). Never introduce `Space Grotesk`, `Newsreader`, `Inter`, or italic serif highlight spans inside headlines.
   - Surface colors: Light ground `#ffffff` / Dark ground `#141414` (`--color-charcoal-900`) with Dixie amber (`--color-dixie-400` `#ffdb1e`, `--color-dixie-500` `#fcbc04`). Never use purple/indigo gradients or generic glowing shadows.
   - Banned AI tells: NO ALL-CAPS tracked eyebrow labels above headings, NO middle-dot meta strips above hero titles, NO floating `backdrop-blur` badges over photos, NO hero-metric KPI strips when real interactive sections exist below, NO plain unstyled `<input>` / `<select>` elements instead of `@/components/ui/*`.
3. Before finishing any UI edit, run `.github/skills/impeccable/scripts/impeccable.cmd detect --json --changed` (or `detect` on changed files) and verify no `overused-font`, `side-tab`, contrast, or overflow regressions exist.
