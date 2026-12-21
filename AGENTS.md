# AGENTS.md

Zero-dependency Vanilla JS PacMan. No `package.json`, no install, no build step, no CI, no tests, no lint.

## How to run

Open `src/index.html` in a browser. That's it. No dev server required (file:// works).

## Entrypoint & load order (matters)

`src/index.html` loads scripts in this exact order — do not reorder:

1. `src/js/maze.js` — defines globals `MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`
2. `src/js/game.js` — state + rules; depends on maze.js globals; exposes `createGame`, `update`, `DIRS`
3. `src/js/render.js` — canvas drawing; exposes `draw`
4. `src/js/main.js` — loop, keyboard, screens; calls `createGame`/`update`/`draw`

All JS communicates via `window` globals (no modules). `game.grid` is a per-game mutable copy of `MAZE` (dots eaten set cells to 0); `MAZE` itself is pristine and never mutated.

## Maze

- 31 rows × 28 cols, cell (x, y), origin top-left, `TILE = 20` px.
- Tile chars in `MAZE_STR`: `#` wall (1), `.` dot (2), ` ` empty (0), `-` door/pen gate (3).
- `TUNNEL_ROW = 14`; `PACMAN_START = { x: 13, y: 23 }`; two ghosts start in the pen at row 14 (`hunter` chases Pac-Man, `random` picks randomly).
- Game states: `start`, `playing`, `won`, `lost`. Arrow keys move Pac-Man.

## Conventions

- README drives the approach: Spec Driven Development (the repo exists to learn that).
- `skills-lock.json` pins two skills (`spec`, `spec-impl`) from Klerith/fernando-skills; do not edit without updating the lock entry.
- CSS: `src/css/style.css`. Canvas is 560×620 (28×31 cells × 20px).

## Spec-driven workflow

The repo follows Spec Driven Development: design a spec before writing code, then implement it. Two skills are pinned in `skills-lock.json`:

- `spec` — write a spec. Produces `specs/NN-slug.md` (numbered from `01-`, kebab-case slug). Stays in `Draft` state until you manually mark it `Approved`. Valid states: Draft, In review, Approved, Implemented, Obsolete (Spanish equivalents accepted).
- `spec-impl NN-slug` — implement an approved spec. It validates the state means "Approved" (refuses otherwise), creates/switches to git branch `spec-NN-slug`, then walks the implementation plan step by step, pausing after each step for you to review the diff. Do not run it on a `Draft` spec — it will stop.

Per-feature flow:
1. Run `/spec <one-sentence feature>` to clarify and write `specs/NN-slug.md`.
2. Review the spec, then set its state to `Approved` yourself (the agent won't do it).
3. Run `/spec-impl NN-slug` to implement step by step on branch `spec-NN-slug`.
4. Verify the acceptance criteria, then set state to `Implemented` and merge the branch.

Workflow config defaults (`specs/.spec-config.yml`, or defaults if the file is missing):
- `AutoCreateBranch: true` — the branch is created automatically.
- `AutoCommitSteps: false` — steps are not committed automatically; committing is your decision.

Specs live in `specs/` at the repo root (the folder does not exist yet — create it on the first spec).

## What does not exist (do not look for it)

No test runner, no lint/typecheck config, no bundler, no transpile step, no env files, no backend, no services. Verification = open `index.html` and play.
