# Device simulator

A crude web generator. It takes device capabilities, builds a simulated
device, and builds basic working components from their contract blocks
(anatomy, props, modules, outcomes) for that device. Fidelity is not the
goal: a working component on any device is.

- **Devices** are facets: inputs (pointer, touch, keys or a direction pad,
  rotary, presses with roles, voice, scanning) and outputs (display size,
  shape, colour depth, refresh; audio). No device is a named product.
- **Pairing** reads the `pairing: device-candidates` block: each offered
  slot keeps every fitting candidate (`union`) or the first that fits
  (`pick`), with a trace line for every decision. The floor (reach, commit,
  go back, or a context route through `outcome.sequential`) decides whether
  a component is usable at all.
- **Components** are drawn from their parts in drawing order: element per
  condition, role, name, fillers, marks, reflected states and theme targets.
  Each module a component uses runs as a small statechart with its timers.
  Behaviors are per module, never per component; a test checks that the
  generator's source names no component.
- **The simulator** shapes the screen by the display (size, round, gray,
  one-bit, slow refresh), turns a screenless device into a spoken
  transcript, keeps only the device's inputs live (keys remap to its
  direction pad, rotary or presses) and blocks the pointer where there is
  none.
- **Coverage** counts, per component and per device, what the generator
  turns into a working component and what it skips, and the vocabulary the
  blocks are missing. Gaps (name-only parts, modules with no behavior) show
  on the page.

## Run

    node internal/device-sim/build.mjs

Then open `internal/device-sim/__generated__/index.html`.

Rust is optional. Without `cargo`, the build extracts the blocks and token
defaults and the page shows the blocks; the components need the generator.
With `cargo`, the build also runs the generator (CLI coverage summary
printed) and, with the `wasm32-unknown-unknown` target installed, builds the
wasm module the page uses to invent devices. Nothing in `__generated__/` is
committed.

    cd internal/device-sim/generator && cargo test

## Layout

- `build.mjs` — the build step (Node only).
- `explorer.mjs` — the device explorer's resolver in Node: facets, the
  floor, and pairing through the pairing table and the axes. It writes the
  sandbox explorer's table without Rust, and `explorer.test.mjs` holds it to
  the same oracle grid as the crate's parity test.
- `generator/` — the Rust crate (no dependencies): `device` (facets),
  `resolve` (floor and pairing), `gen` (render trees), `modules` (one
  statechart per module), `coverage`, `explorer` (the device explorer's
  per-device analysis), `wasm` (entry points for the page).
- `page/` — the simulator page: `index.html`, `sim.js`, `sim.css`.
