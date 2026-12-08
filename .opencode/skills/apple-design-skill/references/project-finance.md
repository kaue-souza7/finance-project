# Finance Project — project context

Read this before reviewing or changing this UI. These constraints take precedence over
generic suggestions in the rest of the skill.

## Product and audience

- Mobile-first PWA for monthly personal finance planning, in Brazilian Portuguese.
- Single user job on the dashboard: understand where the month stands and take the next action.
- Audience: individuals tracking a monthly spending ceiling, bills, categories, and goals.
- Stack: React 18, Vite, TypeScript, TailwindCSS, FastAPI. Not a native Apple app; apply
  Apple's principles through web/CSS vocabulary.

## Non-negotiable palette

- Do **not** replace or introduce brand hues. The project's palette is:
  - indigo: `#4F46E5` (brand-600), `#6366F1` (brand-500), `#818CF8` (brand-400)
  - violet: `#7C3AED` / `#8B5CF6` (primary gradient partner)
  - slate neutrals for surfaces, text, borders, and separators
  - semantic status: emerald (positive), rose (negative/destructive), amber (warning),
    sky (informational)
- Visual depth may use alpha variants, gradients, and tints of those existing colors only.
- Light and dark appearances must both keep the palette's meaning.

## Layer discipline

- Liquid Glass belongs only to the functional layer: top bar, sidebar/drawer, and controls
  (buttons and button-like CTAs).
- Do not add glass to content cards, form containers, lists, tables, or page backgrounds.
- The content layer uses standard opaque or lightly translucent surfaces with soft shadows.

## Current material implementation

- `src/index.css`: `.glass-bar`, `.glass-scroll-edge`, and the control glass selectors.
  Backdrop blur 22–30 px, saturation 155–160%, translucent fill, 1 px specular edge,
  ambient indigo/violet background at low alpha.
- `src/utils/glassPointer.ts`: moves the specular highlight with a fine pointer through
  `--glass-pointer-x/y`. Never required for comprehension; static fallback is intentional.
- `src/components/Topbar.tsx` and `src/components/Drawer.tsx`: the only glass bars.
- `src/components/Card.tsx`: standard content surface, no backdrop-filter.
- Fallbacks already exist for reduced transparency, increased contrast, missing
  `backdrop-filter`, and reduced motion.

## Quality floor

- 44×44 px minimum touch targets; visible keyboard focus; icon-only controls have labels.
- Preserve existing text contrast (WCAG AA) on glass and content surfaces.
- Test at 430 px and 1280 px, light and dark, with the drawer open.
- Verify with `npm run typecheck`, `npm run lint`, `npm run test:run`, and `npm run build`.
- Dev URLs: frontend `http://localhost:5173`, API `http://localhost:8100`.
