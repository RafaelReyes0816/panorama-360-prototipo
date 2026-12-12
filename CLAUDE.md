# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

"Probador AR" — a Spanish-language AR prototype: target-image editor → `.mind` compiler → 360°/Portal AR camera viewer. Scaffolding originates from Google AI Studio (see `metadata.json`, `README.md`); it is a **client-only Vite SPA** with no backend.

The "compile" and "AR detection" stages are **simulated**, not real. Feature extraction is genuine canvas pixel analysis, but there is no MindAR, WebGL, or WASM integration, and no real target detection.

## Commands

```bash
pnpm install         # pnpm is the real package manager; plain `npm install` FAILS
pnpm dev             # vite dev server on http://localhost:3000, host 0.0.0.0
pnpm dev:https       # same over HTTPS (self-signed cert), needed for camera on other devices
pnpm lint            # tsc --noEmit (type check only)
pnpm build           # vite build -> dist/
pnpm preview         # serve the production build (port 4173)
pnpm preview:https   # serve it over HTTPS on port 3443
pnpm clean           # rm -rf dist server.js
```

`./start.sh` (Linux/macOS) and `start.bat` (Windows) install dependencies if needed and launch HTTPS; pass `--prod` to build and serve the preview. HTTPS comes from `vite --mode https` + `@vitejs/plugin-basic-ssl`; it is disabled in the default HTTP mode.

Plain `npm install` fails with an ERESOLVE conflict: the root devDependency `esbuild@^0.25.0` is too old for `vite@8.4.2`, whose optional peer wants `esbuild@^0.27 || ^0.28`. Use pnpm, or `npm install --legacy-peer-deps` as a fallback.

There is **no test framework, no test script, and no ESLint/Prettier config**. `npm run lint` is TypeScript only — it is the sole automated check, and it currently passes clean. `server.js` referenced by `clean` does not exist; there is no server.

## Architecture

### Screen state machine (no router)

`src/App.tsx` owns a single `screen` state of type `AppScreen = 'editor' | 'loading' | 'camera'` (`src/types/ar.ts`) and conditionally renders exactly one of three screens. There is no React Router, no context, and no global store — `App` holds all state and passes props + callbacks down.

### App state and persistence

`App` holds `targets`, `isCompiled`, `compiledLabel`, `compiledBundle`, and `statusBanner`, and mirrors them into `localStorage` under key `probador_ar_state_v1`. Bump the key suffix when changing the persisted shape.

`markDirty()` invalidates the compiled bundle (resets `isCompiled`/`compiledLabel`/`compiledBundle`). It fires on add/remove/restore-defaults but **not** on editing a target's `title`/`subtitle` — that asymmetry is intentional; preserve it unless asked.

### The three screens

- **`EditorView.tsx`** — add images (file picker + drag-and-drop), edit title/subtitle inline, remove, "Cargar ejemplos" restore defaults, import `.mind`, download `.mind`, and start compilation.
- **`LoadingView.tsx`** — staged pipeline `prep → feat → track → done` (`CompilePhase`). On mount it runs the *real* `analyzeTargetFeatures` per target, interleaved with fixed delays for the animated feel. It also has a prototype state switcher (the 4-tab strip at the bottom) that manually overrides the phase; when the user picks `done` it fires `onCompilationDone` with a fallback bundle. `manualOverride` gates auto-advance and completion.
- **`CameraView.tsx`** — simulated AR camera. `simMode` is `{kind: 'target' | 'scan' | 'err'}`; the bottom tab strip switches between individual targets, "Guía" (scanning banner), and "Error" (permission-denied card). `is360Immersive` toggles between **Vista 360°** (panorama drag) and **Portal AR** (framed target + textured sphere). In Vista 360° an "Activar movimiento" button switches to gyroscope panning via `useDeviceOrientation`: it requests iOS 13+ permission on the gesture, feeds signed `alpha`/`beta` deltas into a smoothed `panX`/`panY` target (0.2 lerp per animation frame, `panY` clamped 15–85), disables pointer drag, and reverts to touch on denial, missing sensor, or a 1.5 s no-event timeout. Real device camera via `navigator.mediaDevices.getUserMedia` is available only behind the "Activar cámara real" button in the Guía state, and is torn down on unmount via the stream-track cleanup effect.

### The 360° effect is CSS-only

No three.js/WebGL. A panorama is a CSS background with `background-size: auto 135%` and `background-repeat: repeat-x`, panned by mutating `backgroundPosition` percentages in a pointer-drag handler. Azimuth is derived as `((panX % 100) + 100) % 100 * 3.6` degrees. The Portal AR sphere is `.pano-sphere-orb`, a `background-position` keyframe animation over the same image.

### `utils/mindCompiler.ts` — the fake compiler

- `processImageFile` — loads the file, downscales to max 1000 px on the long edge via canvas, exports a JPEG data URL, derives the title from the filename.
- `analyzeTargetFeatures` — downsamples to 128×128, computes luminance-gradient edge energy, and maps density to `featurePoints` / `contrastScore`. External (CORS-restricted) images fall back to a deterministic dimension-based estimate.
- `buildMindBundle` — synthesizes a `CompiledMindBundle` whose size is an *estimate* (~224 kB per target).
- `downloadMindFile` — writes a JSON blob tagged `probador-ar-mind-v2` as `targets.mind`.
- `parseImportedMindFile` — parses a JSON `.mind`; a genuine binary MindAR file is accepted gracefully and yields an empty-descriptor bundle.

### Images

`ResilientImage.tsx` is the shared image component: it falls back to a Material-Symbol placeholder on load error. Render **all** `<img>` content through it — remote image URLs in this project are third-party and fail intermittently. (The 360° panorama and the AR sphere are CSS `background-image`s and cannot use it; they degrade to the camera-scene image underneath.)

Sample targets and the simulated camera background are hotlinked from `lh3.googleusercontent.com` in `src/data/defaultTargets.ts`.

## Design system

`src/index.css` is the source of truth: a Tailwind v4 `@theme` block with a Material-3-derived token set.

- Colors are prefixed — use `dark-surface-container`, `dark-on-surface-variant`, `dark-outline-variant`, `dark-primary-container`, etc. **Never use raw Tailwind palette colors** (`bg-gray-800`, `text-white`); the whole app is dark-only (`<html class="dark">` in `index.html`), so the `light-*` tokens are unused.
- Spacing scale is semantic, not numeric: `gutter-xs/sm/md/lg/xl`, `page-margin`, `section`. There is no `p-4` style usage in this codebase — reach for `p-gutter-md`.
- Type scale: `display-lg`, `display-lg-mobile`, `headline-lg`, `headline-lg-mobile`, `headline-sm`, `title-md`, `body-md`, `body-sm`, `label-lg`, `label-sm`, `mono-md`, `mono-sm`, each paired with a `font-*` role (`font-display`, `font-headline`, `font-title`, `font-body`, `font-label`, `font-mono`).
- Icons are Material Symbols, always as `<span className="material-symbols-outlined" aria-hidden="true">name</span>` — never an SVG or the `lucide-react` package (it is installed but unused).
- Fonts load from Google Fonts in `index.html`: Space Grotesk (display/headline), Geist (title/body/label), Geist Mono (mono).
- Custom classes defined in `index.css`: `.orbit-ring` (loading spinner), `.pano-360-viewport` (panorama drag surface), `.pano-sphere-orb` (animated AR sphere). The two animated ones are disabled under `prefers-reduced-motion`.

## Conventions

- **All user-facing UI copy is in Spanish.** Keep new strings Spanish to match. Code identifiers and code comments are English.
- Layout is a mobile-first `max-w-lg` column, centered, with side borders on `md+` screens.
- Icon-only buttons carry an `aria-label`; decorative icons get `aria-hidden="true"`.
- Touch targets are `min-h-11` / `w-11` / `h-11` (44 px) — preserve that.
- Prefer the `font-mono` + `tabular-nums` treatment for counters, sizes, percentages, and azimuth readouts.

## `design/` — visual source of truth

Three standalone Stitch-generated HTML mockups with the Tailwind CDN config, one per screen:

| File | Screen | React component |
|---|---|---|
| `design/Editor_de_Im_genes.html` | Image editor | `EditorView` |
| `design/Vista_de_Carga.html` | Compilation / loading | `LoadingView` |
| `design/C_mara_AR.html` | 360° / Portal AR camera | `CameraView` |

`design/prompt.txt` holds the original build prompt. The React app is a re-implementation of these mockups; when changing UI, diff against the corresponding HTML file.

## Gotchas

- `vite.config.ts` contains a custom plugin `copy-unbundled-src-assets` that copies `src/assets` → `dist/src/assets` after build so root-relative `/src/assets/...` URLs resolve in production. Do not remove it. (`src/assets` does not currently exist, so the plugin no-ops.)
- Vite 8 warns on every `dev`/`build` that `__dirname` in `vite.config.ts` is unsupported under the future native config loader. Harmless today; `import.meta.dirname` is the eventual replacement.
- The `@` alias points at the project root in both `vite.config.ts` and `tsconfig.json`.
- `DISABLE_HMR=true` disables HMR and file watching (used by AI Studio during agent edits). The config comments say not to modify it.
- `package.json` declares `@google/genai`, `express`, `dotenv`, `motion`, `lucide-react`, and `tsx`, but **none of them are imported anywhere in `src/`**. There is no server and no Gemini call. `.env.example` documents `GEMINI_API_KEY` / `APP_URL` for the AI Studio host — do not assume these are wired up.
- State is persisted as data URLs in `localStorage`; large image sets can exceed the quota (silently caught in `App.tsx`).
