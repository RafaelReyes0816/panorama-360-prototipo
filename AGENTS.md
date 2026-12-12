# AGENTS.md

Client-only Vite + React 19 SPA ("Probador AR"): target-image editor → fake `.mind` compiler → simulated 360°/Portal AR camera. No backend, no router, no tests, no CI. `CLAUDE.md` has deeper detail; keep both in sync when commands or architecture change.

## Commands

- `pnpm install` — use this. `node_modules` is a pnpm tree (`pnpm@11`), and `pnpm-lock.yaml` + `pnpm-workspace.yaml` (which disables build scripts via `allowBuilds`) are authoritative.
- Plain `npm install` FAILS (verified): root `esbuild@^0.25` conflicts with `vite@8.4.2`'s optional peer `esbuild@^0.27 || ^0.28`. Only if npm is forced: `npm install --legacy-peer-deps`.
- `pnpm dev` — Vite on `http://localhost:3000`, host `0.0.0.0`.
- `pnpm dev:https` / `pnpm start` — same plus a self-signed TLS cert via `vite --mode https` (plugin `@vitejs/plugin-basic-ssl`). Camera access from another device requires this (or any trusted HTTPS), not plain HTTP.
- `./start.sh` / `start.bat` — cross-platform launchers: install deps if `node_modules` is missing, then start HTTPS dev. Pass `--prod` to build and serve the preview on `https://localhost:3443`.
- `pnpm lint` — `tsc --noEmit` only. This is the sole automated check; no test framework, ESLint, Prettier, or single-test command exists.
- `pnpm build` → `dist/`; `pnpm preview` serves it on port 4173; `pnpm preview:https` on 3443; `pnpm clean` removes `dist` (and a nonexistent `server.js`).

## Architecture

- `src/App.tsx` owns **all** state: `screen: 'editor' | 'loading' | 'camera'`, targets, compiled bundle, status banner. Props + callbacks only; no context/global store.
- Persisted to `localStorage` key `probador_ar_state_v1`. Bump the suffix when changing the persisted shape. Quota errors are swallowed intentionally.
- `markDirty()` invalidates the compiled bundle on add/remove/restore-defaults but **not** on editing `title`/`subtitle` — that asymmetry is intentional.
- `LoadingView` runs real `analyzeTargetFeatures` per target interleaved with fake delays; its bottom tab strip manually overrides the compile phase.
- `CameraView` uses `simMode: target | scan | err` tabs. `is360Immersive` toggles **Vista 360°** vs **Portal AR**. Real `getUserMedia` only starts from "Activar cámara real" in the Guía tab, and media tracks are stopped on unmount. In Vista 360° an "Activar movimiento" button enables gyroscope panning via `hooks/useDeviceOrientation.ts` (iOS permission prompt + `deviceorientation` deltas smoothed into `panX`/`panY`); it disables pointer drag while active and falls back to touch if unsupported/denied.
- `utils/mindCompiler.ts` is fake: real 128×128 canvas gradient analysis for `featurePoints`/`contrastScore`, but bundle size is estimated (~224 kB/target) and `downloadMindFile` writes JSON tagged `probador-ar-mind-v2`, not a real MindAR binary. Importing a genuine binary `.mind` is accepted with empty descriptors.

## UI / design rules

- `src/index.css` is the design source of truth: Tailwind v4 `@theme`, dark-only (`<html class="dark">` in `index.html`). Use `dark-*` tokens; never raw palette classes like `bg-gray-800`/`text-white`.
- Use semantic tokens, not framework defaults: `p-gutter-md`, `gap-gutter-sm`, `text-headline-lg-mobile`, `duration-state-change`. Numeric utilities (`p-4`, `text-lg`) are not the house style.
- Icons are always Material Symbols: `<span className="material-symbols-outlined" aria-hidden="true">name</span>`. Do not use `lucide-react` (declared but unused) or inline SVGs.
- All user-facing copy is Spanish; identifiers and comments are English. Layout is a mobile-first `max-w-lg` column. Preserve 44 px touch targets (`min-h-11`, `w-11`) and `aria-label` on icon-only buttons.
- `design/*.html` are standalone Stitch mockups and the visual source of truth per screen (`Editor_de_Im_genes.html`, `Vista_de_Carga.html`, `C_mara_AR.html`). Diff against them when changing UI.

## Gotchas

- Render every `<img>` through `ResilientImage` so broken third-party URLs fall back to a placeholder. Sample targets and the simulated camera scene are hotlinked from `lh3.googleusercontent.com` and fail intermittently. CSS `background-image`s (360 panorama, AR sphere) cannot use it.
- The 360° effect is CSS-only, not three.js/WebGL: `.pano-360-viewport` pans `backgroundPosition` on pointer drag, azimuth is `((panX % 100) + 100) % 100 * 3.6`, and `.pano-sphere-orb` animates background position. Both animations are disabled under `prefers-reduced-motion`.
- `vite.config.ts`'s custom `copy-unbundled-src-assets` plugin copies `src/assets` → `dist/src/assets` on build; `src/assets` does not exist so it currently no-ops. Do not remove it. The `@` alias maps to the project root. `DISABLE_HMR=true` disables HMR and file watching — do not change that block.
- `package.json` declares `@google/genai`, `express`, `dotenv`, `motion`, `lucide-react`, and `tsx`, but none are imported in `src/`. There is no server and no Gemini call; `.env.example` / `GEMINI_API_KEY` are AI Studio leftovers — do not assume they are wired.
- `README.md` is generic AI Studio boilerplate (it says `npm install` and set `GEMINI_API_KEY`). Trust `package.json`, this file, and the code over it.
- `dist/` is generated build output; do not edit it. Vite 8 warns that `__dirname` in `vite.config.ts` is unsupported under the future native config loader — harmless today.
