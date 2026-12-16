# Bangalore Bikes — Agent Guidelines

## Design & Anti-Slop Rules (Mandatory for All UI Work)

Before creating, redesigning, or editing any UI component or page, read the project design context and active UI skills:
- Product & visual system truth: `PRODUCT.md`, `DESIGN.md`
- Anti-slop skills installed in this repository:
  - `.agents/skills/design-taste-frontend/SKILL.md`
  - `.agents/skills/frontend-design/SKILL.md`
  - `.github/skills/impeccable/SKILL.md` (with post-edit hook `.github/hooks/impeccable.json`)

### Non-Negotiable UI Guardrails
1. **No AI-slop headers or kickers**: Never add tracked-out ALL-CAPS eyebrow labels above headings, slash-prefixed eyebrows (`/ Category`), or broadsheet metadata hairline strips (`A · B · C` joined by middle dots).
2. **No typographic clichés**: Never use `Space Grotesk`, `Newsreader`, `Inter`, `Playfair Display`, or italic serif accent highlights on a single word inside a sans headline. Use the project font system (`Archivo` display, `Figtree` UI/body, `Source Serif 4` restricted to `.post-body`).
3. **No fake hero chrome**: Never stamp blurred glass badges/pills over photographs, add redundant captions beneath hero photos, append arrows (`→`, `↗`) inside button text, or stack a generic numeric KPI strip below a hero when interactive links/tools already live directly underneath.
4. **Always use the design system**: Never use raw `<input>`, `<select>`, `<textarea>`, or ad-hoc gradient buttons when `@/components/ui/*` components exist.
5. **Run checks & inspect visually**: After UI edits, run `impeccable detect --json --changed`, `npm run lint`, `npm run typecheck`, `npm test`, and inspect rendered desktop (`1440px`/`1265px`) and mobile (`390px`) screenshots cleanly before pushing.
