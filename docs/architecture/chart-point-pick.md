---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:chart-point-pick
authority: current
archive_reason: null
superseded_by: null
approved_by: marie-lucas
approved_at: 2026-12-03
owners: [marie-lucas, cixzhang]
applies_to:
  [
    packages/charts/src/pointPick.ts,
    packages/charts/src/pointMode.tsx,
    packages/charts/src/marks/pointModeHook.ts,
    packages/charts/src/ChartContext.ts,
    packages/charts/src/ChartTooltip.tsx,
    packages/charts/src/Chart.tsx,
    packages/charts/src/marks/dot.tsx,
    packages/charts/src/marks/dotGL.tsx,
    packages/charts/src/marks/dotGLInteractive.tsx,
  ]
verified_by:
  [
    packages/charts/src/pointPick.test.ts,
    packages/charts/src/ChartTooltip.pointMode.test.tsx,
    packages/charts/src/featureAbsence.bundle.test.ts,
  ]
deciding_specs: [spec:AST-110/FR3]
---

# Chart point pick architecture

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | `module:ChartTooltip/pointMode`: the exact nearest-dot pick (FR2, FR3, FR10), the same pick across package copies and rendering resources (FR9), and demand-only pick work (PR1). `spec:AST-110` FR3: copies share coordinating state under a versioned key.                                                                                                        |
| System behavior         | Built-in dot factories register dot geometry for the exact series definitions they return. A `ChartTooltip` mounted on a chart that meets the module's FR1 series condition builds an exact index from that geometry while it is mounted and queries it on eligible point-mode moves: mouse moves and pen moves without contact.                                    |
| End-user impact         | None beyond the governing contract: people see the pick that `module:ChartTooltip/pointMode` defines.                                                                                                                                                                                                                                                               |
| Builder impact          | Chart contributors add a dot-family mark by registering its geometry; no public API carries it.                                                                                                                                                                                                                                                                     |
| Compatibility/readiness | Package-private; no public API.                                                                                                                                                                                                                                                                                                                                     |
| Review checks           | Reject geometry carried on a public field, `ChartContext` or the public `nearest`; a `type` check that qualifies a series; a module-local registry that copies cannot share; index work unless a `ChartTooltip` is mounted on a chart that meets the module's FR1 series condition; an accelerator that decides a pick the exact query has not bounded or verified. |
| Governing rules         | `spec:AST-110` FR3; `architecture:react-component-runtime` INV18.                                                                                                                                                                                                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Purpose

`module:ChartTooltip/pointMode` requires an exact pick that behaves the same
across package copies and optional pick resources and does no index or query
work unless a `ChartTooltip` is mounted on a chart that meets the module's FR1 series condition. This record owns the internal seam and mechanism
that serve those outcomes: how dot marks describe their geometry, how the
tooltip finds the nearest dot, and how Chart hands the tooltip what it needs
without changing its public surface.

## System model

1. Each built-in dot factory (`dot`, `dotGL`, `dotGLInteractive`) registers a
   capability for the exact series definition it returns.
2. Chart passes `ChartTooltip` its own series list and each move's input type
   through package-private channels.
3. A `ChartTooltip` mounted on a chart that meets the module's FR1 series condition reads the capabilities of the chart's series,
   builds an index of the eligible dots from layout, and queries it on each
   eligible point-mode move: a mouse move or a pen move without contact.
4. An optional accelerator may supply candidates to that query.

## Boundaries and invariants

- **INV1 — Geometry capability.** A built-in dot factory registers, for the
  series definition object it returns, a capability that describes the series'
  dot geometry: painted centers from layout, painted radii and the paint surface
  (the chart's SVG or its WebGL overlay). The registry is keyed by that object and lives in a realm slot that Charts' `chartsSlot` makes under a versioned key, so a copied factory and
  the package tooltip, or the reverse, read the same registry when their
  protocol versions match. The capability is never a public field, a `type` check or a global picker.
- **INV2 — Private plumbing.** Chart supplies `ChartTooltip` its own series list and each move's input type and contact through package-private channels. The public
  `ChartContext`, the `nearest` event and `onPointer` keep their shape.
- **INV3 — Demand-driven exact index.** `ChartTooltip` builds the index from the eligible dots' static geometry only while it is mounted on a chart that meets FR1's series condition (every primary series is a dot-family series), rebuilds it when layout or data change, never per pointer move, and releases it on unmount or when the chart stops meeting that condition. A query returns the nearest eligible dot
  within reach with the drawn-on-top tie, which needs no live rendering
  resource.
  Queries run only on hover moves that the module's FR1 puts in point mode: mouse moves and pen moves without contact. A touch move or a pen move in contact neither queries, rebuilds nor releases the index.
  A switch between input types leaves no stale card and rebuilds nothing.
- **INV4 — Commit-scoped optional resources.** A mark that holds an optional
  live resource serving the pick, such as a GPU pick buffer, registers it at commit and releases
  it on unmount and rebuild. A query that finds the resource absent, stale or
  lost uses the index alone.
- **INV5 — Accelerators only narrow or confirm.** An accelerator, such as a GPU
  pick, serves a pick only when the exact query bounds or verifies its
  candidates and a measured end-to-end gain justifies it. A last-drawn-disc
  readback never decides a pick on its own.

## Change coupling

A change to a dot factory's returned definition, to the registry's shape or key
version, to Chart's private channels to `ChartTooltip`, or to the index
lifecycle re-checks INV1–INV5 and the pick oracle in
`module:ChartTooltip/pointMode`.

## Owning code

- `packages/charts/src/pointPick.ts` — the registry, eligibility and the
  exact index (INV1, INV3). The registry key is version 2: a dot factory
  both registers geometry and installs point mode. A copy whose factories
  only register geometry uses version 1, so its dots are not dot-family
  series here.
- `packages/charts/src/ChartContext.ts` — the private series and input-type
  channel's shape (INV2).
- `packages/charts/src/pointMode.tsx` — the point mode that the dot
  factories install: the index lifecycle, the query and card placement per
  mounted `ChartTooltip` (INV3, INV5).
- `packages/charts/src/marks/pointModeHook.ts` — the realm slot that holds
  the installed point mode. `ChartTooltip` imports only this slot, so a page
  without a dot mark ships no point-mode code.
- `packages/charts/src/marks/dot.tsx`, `marks/dotGL.tsx`,
  `marks/dotGLInteractive.tsx` — register dot geometry and install point mode
  (INV1, INV4).
- `packages/charts/src/Chart.tsx` — private series and pointer-type channels
  (INV2).
- `packages/charts/src/ChartTooltip.tsx` — reads capabilities through the
  installed point mode and runs it while it is mounted (INV3, INV5).

## Deciding specs

- `module:ChartTooltip/pointMode` — FR2, FR3, FR9, FR10 and PR1 decide the
  observable pick this mechanism serves.
- `spec:AST-110/FR3` — state that coordinates components lives under a
  versioned key shared by package copies.

## Verification

| Invariant | Evidence                                                                                                                                                                                                                       | Failure signal                                                                                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV1      | seam tests with package and copied factories combined both ways; a def with only a `type`                                                                                                                                      | a copy reads a different registry, or a `type`-only def gains a capability                                                                                                                        |
| INV2      | public type and export checks; `onPointer` consumer tests                                                                                                                                                                      | a public type or event gains a field, or an existing consumer sees a change                                                                                                                       |
| INV3      | brute-force oracle against the query; build and query counters with and without a `ChartTooltip` mounted on a chart that meets the module's FR1 series condition, and for touch and contact-pen moves; a hover-to-touch switch | a query differs from the oracle, the index builds per move, on a touch move or on a switch from touch back to hover, it exists without a subscriber, or a card stays open after a switch to touch |
| INV4      | React StrictMode; rebuild and unmount mid-hover; a lost optional pick resource                                                                                                                                                 | a stale optional resource changes a pick or outlives its mark                                                                                                                                     |
| INV5      | real-Chrome comparison of accelerator and query when an accelerator exists; end-to-end benchmark                                                                                                                               | an accelerator pick differs from the query, or an accelerator stays without a measured gain                                                                                                       |
