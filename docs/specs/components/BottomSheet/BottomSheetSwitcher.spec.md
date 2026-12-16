---
schema_version: 3
template_version: 4
kind: component
id: component:BottomSheetSwitcher
authority: archived
archive_reason: superseded
superseded_by: component:BottomSheet
approved_by: imdreamrunner
approved_at: 2026-10-24
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/BottomSheet/BottomSheet.types.test.ts,
    packages/core/src/BottomSheet/BottomSheetStacking.test.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:overlay-dismissal]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:layer-runtime,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-002,
    spec:AST-027,
    spec:AST-017/FR26,
    spec:AST-017/FR28,
    spec:AST-017/FR29,
    spec:AST-017/FR31,
  ]
---

# BottomSheetSwitcher component contract

## Intent

BottomSheetSwitcher is removed. 0.8.0, a declared minor, removes the
component, its `BottomSheetSwitcherProps` type, and BottomSheet's `sheetId`
prop from `@astryxdesign/core` (`spec:AST-017` FR26, FR31; DEC-4, DEP-0015,
CLN-0034). A multi-step flow is one standalone `BottomSheet` per step driven
by one state value, which `component:BottomSheet` FR10 replaces in place when
the step changes from inside the open step; `component:BottomSheet` DEC-2 and
FR10 own that pattern and supersede this record. This record is archived: it
keeps the switcher's last contract, one native dialog per step coordinated by
the switcher (DEC-1), as context, and nothing in it governs implementation or
review.

## Compatibility and migration

- Released default preserved: `no`: the component, its props type, and
  `sheetId` are removed (DEC-4)
- Compatibility class: breaking, in the declared minor 0.8.0 (`spec:AST-017`
  FR28, FR31). `@astryxdesign/core` and its `BottomSheet` entry point export no
  `BottomSheetSwitcher` and no `BottomSheetSwitcherProps`, and BottomSheet
  takes no `sheetId`, so BottomSheet's `isOpen` and `onOpenChange` are always
  required (CLN-0034). A standalone sheet's behavior does not change
- Lifecycle: `removed` (DEC-4, DEP-0015, CLN-0034)
- Controlled/uncontrolled behavior: none; the component is removed
- Migration decision: DEC-3 and DEC-4; the migration is DEP-0015's, and
  CLN-0034 records why no codemod applies

Consumer migration instructions belong in consumer docs and release notes.

### DEP-0015 — Deprecate `BottomSheetSwitcher` in favour of standalone step sheets

| Field            | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id               | `DEP-0015`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| cleanup          | `CLN-0034`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| package          | `@astryxdesign/core`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| surface          | `BottomSheetSwitcher`, `BottomSheetSwitcherProps`, and the `sheetId` prop of `BottomSheet`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| old contract     | A multi-step flow is a `BottomSheetSwitcher` whose `activeSheet` names one nested `BottomSheet` by `sheetId`; stepping runs the handoff of FR2–FR3 and FR8                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| replacement      | One standalone `BottomSheet` per step with `isOpen={step === id}`, driven by one state value; closing the open step and opening the next in the same update, from a control inside the open step (or from code while focus is in it), runs the same handoff (`component:BottomSheet` FR10), for modal and `hasScrim={false}` flows alike. A step changed by a control outside the flow's sheets — a page control beside a non-modal flow, or code acting while focus is on a page control — is a close and an open with their own push and pop motion, where the switcher ran its handoff on any `activeSheet` change; code acting while focus is in the step or on the document body still runs the handoff (`component:BottomSheet` FR10's actor is inside the step, or none)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| direct authority | DEC-3 here; `component:BottomSheet` DEC-2 and FR10 own the replacement's behavior. Owners: `cixzhang`, `imdreamrunner`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| warning          | `@deprecated` on the declarations; consumer docs, templates, stories, and release notes name the replacement. No runtime warning (`spec:AST-017` FR29)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| migration        | Ordered and testable, per flow: (1) replace `activeSheet` / `onActiveSheetChange` with one `step` value; (2) give each step `isOpen={step === 'id'}` and `onOpenChange={isOpen => !isOpen && setStep(current => (current === 'id' ? null : current))}` in place of `sheetId="id"`; (3) remove the wrapper, moving its `hasScrim` onto every step; (4) keep the step controls as they are (`setStep('next')`); (5) a flow stepped by a control outside its sheets (a page control beside a non-modal flow, or code acting while focus is on a page control) gets push and pop motion in place of the handoff — move such a control into the step, or accept the motion; code acting while focus is in the step or on the body keeps the handoff; (6) the switcher's other props: `onCancel` becomes a guarded `onOpenChange` on each step — one that ignores `false` while the flow must stay open — which keeps the step's dialog role; a standalone sheet reports Escape, the platform close, the scrim tap, and the swipe all as `onOpenChange(false)` with no reason, so the guard holds the step open against all of them while it applies, where the switcher's `onCancel` vetoed only the cancel request; a veto of Escape alone has no equivalent, and the only per-path lever is `purpose` (`form` keeps Escape and blocks the scrim tap and the swipe; `required` blocks all three and exposes the step as an `alertdialog`); there is no per-event veto; a consumer `aria-label` / `aria-labelledby` becomes each step's `label`, which names its dialog; `ref`, `id`, `data-testid`, `className`, `style`, `xstyle`, and the other dialog props have no dialog-level equivalent — a standalone sheet's `ref` and base props reach its panel `<div>` and its dialog is implementation — so a test or an anchor that needs the dialog queries the panel's `closest('dialog')`, and dialog-level styling is dropped |
| codemod          | None; the rewrite moves state the caller owns and is short enough to read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| downstream       | The maintained published surfaces migrate in the deprecation patch (`spec:AST-017` FR29c): the CLI block templates and the stories. `@astryxdesign/lab` is marked `private` and is published to npm only under the `@canary` dist-tag, never as a stable `latest` release; `spec:AST-017` calls it "the private canary-only Lab package" (FR27), lists private packages among its non-goals, puts them outside the published compatibility promise (FR2), and says canary-only surfaces carry no stable compatibility promise, which this record reads as FR29c's "maintained Astryx packages" not reaching Lab, so Lab's migration is optional under it; Lab has no switcher consumer, so no maintained surface uses the switcher. Whether `spec:AST-017` is read that way is its owner's to settle. The switcher's own stories remain as its labelled reference.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| transition       | no prior transition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| state            | `removed`: 0.8.0 removes the surface (DEC-4, CLN-0034)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| open decision    | None: DEC-4 removes the surface in 0.8.0, with no renamed compatibility export                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| target plan      | `CLN-0034` in 0.8.0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### CLN-0034 — Remove `BottomSheetSwitcher` and BottomSheet's `sheetId`

| Field       | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id          | `CLN-0034`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| lifecycle   | `DEP-0015`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| authority   | DEC-4; `component:BottomSheet` DEC-2 and FR10 own the replacement. Owners: `cixzhang`, `imdreamrunner`                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| delta       | `@astryxdesign/core` and its `BottomSheet` entry point export no `BottomSheetSwitcher` and no `BottomSheetSwitcherProps`, and BottomSheet takes no `sheetId`. BottomSheet's `isOpen` and `onOpenChange` are required on every sheet, and a sheet renders one host, its own native dialog. The private switcher context, the step host, and the stack and toast-outlet entry points that only the switcher called are removed; the stack keeps its shared protocol, so a flow from another copy of the package on the same page still takes part |
| replacement | One standalone `BottomSheet` per step with `isOpen={step === id}` and an `onOpenChange` that clears the step only while it is still that step, driven by one state value (DEP-0015's migration; `component:BottomSheet` FR10)                                                                                                                                                                                                                                                                                                                   |
| codemod     | None: the rewrite moves the open step from the switcher's `activeSheet` into state the caller owns, and a guarded `onOpenChange` per step depends on how the caller names and changes its steps, so a codemod cannot prove an equivalent flow; the migration is short enough to read and apply by hand                                                                                                                                                                                                                                          |
| rollback    | Restore the component, its context and props type, `sheetId`, and the step host from the final-patch baseline                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| state       | `complete`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Ownership boundary

**Owns**

- The presentation lifecycle of every directly nested BottomSheet child's native
  dialog: which is presented, retained during a handoff, or closed.
- Which child sheet is active, retained during a handoff, or hidden.
- Which sheet dialog hosts the flow (its ref, `id`, and dismissal
  registration) and which paints the flow's one scrim, plus
  Escape/platform-close routing and final focus return for the flow. Focus
  containment is the native modal dialog's; the flow's one page scroll lock is
  held for the whole modal flow (DEC-1).
- The flow wrapper: the isolated surface that orders non-modal sheet dialogs
  locally (`spec:AST-027` FR2).

**Does not own / non-goals**

- A child sheet's panel, content, handle, height, snap points, swipe mechanics, or
  local visual styling — owned by `component:BottomSheet`.
- Page-level stacking or clipping escape — owned by
  `architecture:layer-runtime` and `spec:AST-027`.
- The stack of presented sheets, its order, its one visible scrim, and the
  replace handoff between standalone sheets — owned by `component:BottomSheet`
  DEC-2. A switcher flow takes part as one level (FR10 here, FR12 there); it
  does not order itself against other sheets.

## Public concepts

| Concept             | Closed values or states                              | Meaning                                                                                                                                                                                                      | Availability by variant/orientation/state                                      | Default                                | Owner                                                                     | Stability          | Invalid-value behavior                                                                     |
| ------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------ |
| Active sheet        | `null` or one nested BottomSheet `sheetId`           | Selects the only interactive child, or closes the flow                                                                                                                                                       | All presentations                                                              | `null` is closed; the prop is required | `component:BottomSheetSwitcher`                                           | removed (DEP-0015) | A non-matching or duplicate id is not given a safe public fallback by the current contract |
| Shared presentation | `true` / `false` through `hasScrim`                  | Selects the current modal scrim-backed host or non-modal no-scrim host                                                                                                                                       | Entire flow                                                                    | `true`                                 | `component:BottomSheetSwitcher`                                           | removed (DEP-0015) | Boolean only                                                                               |
| Child identity      | Non-empty `sheetId` on each direct BottomSheet child | Associates controlled selection, labeling, purpose, and transition state with a child                                                                                                                        | Direct nested BottomSheet children                                             | none                                   | `component:BottomSheet`                                                   | removed (DEP-0015) | Empty ids warn and stay hidden; duplicate-id behavior is not specified                     |
| Dismissal request   | `onActiveSheetChange(null)`                          | Reports an allowed implicit close without taking control from the caller                                                                                                                                     | Escape/platform close, scrim click, or swipe according to active child purpose | none                                   | `component:BottomSheetSwitcher`; `family:overlay-dismissal` owns ordering | removed (DEP-0015) | The caller may retain its controlled value                                                 |
| Dialog surface      | inherited dialog props plus `ref` and `onCancel`     | Dialog props and handlers, `onCancel` included, reach every sheet dialog; `ref`, `id`, and `data-testid` resolve to the host dialog, which is never null for an object ref while a sheet is mounted (DEC-2). | Entire flow                                                                    | none                                   | `component:BottomSheetSwitcher`                                           | removed (DEP-0015) | Component-owned semantics and handlers retain precedence                                   |

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Basis                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| FR1  | Zero or one child sheet is interactive for each controlled `activeSheet` value; all other children are hidden or retained inert and `aria-hidden` during a transition.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current source, docs, and tests                                  |
| FR2  | Each child sheet owns one native dialog. Opening a sheet presents its dialog once; a handoff presents the entering sheet's dialog above the retained one and closes the retained dialog only after its panel has faded. Returning to a sheet whose dialog is still open beneath a newer one re-presents it so the interactive sheet is the topmost layer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | DEC-1                                                            |
| FR3  | During a handoff, the entering sheet is above the retained sheet. A taller retained sheet aligns down to a shorter entering sheet, and the retained sheet fades only after required transform motion completes. Under reduced motion the handoff follows `design:reduced-motion`: no transform motion runs, and the sheets cross-fade under every pointer (DR2) in the same order. FR3 gap: under a fine primary pointer they change at once.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and transition tests; `design:reduced-motion` DR2 |
| FR4  | Closing retains the outgoing sheet through its exit, then closes the dialog. A modal flow restores focus to the element captured when that modal flow opened.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and focus tests                                   |
| FR5  | `hasScrim=true` uses `showModal()`, a native backdrop, and native focus containment, and locks page scroll: the page does not scroll while a modal flow is presented, and pull-to-refresh and the page's bounce stop behind it, because a scroll lock under a modal holds the page (`spec:AST-094` FR19), as behind a UIKit modal presentation; the lock is held continuously across a handoff, never released and re-acquired between steps; it still holds beneath a `Dialog` opened from a step; it is released after the flow's exit (DEC-1). `hasScrim=false` uses `show()` without a backdrop or scroll lock and leaves the page interactive. In a non-modal flow the sheet dialogs order themselves with local values inside the switcher's isolated flow wrapper (DEC-1); the page-level value that wrapper carries remains a `spec:AST-027` conformance gap.                                                                                                                                              | DEC-1; `spec:AST-027` FR2, FR4, FR8                              |
| FR6  | The active child purpose governs implicit dismissal: `info` allows Escape, scrim click, and swipe; `form` allows Escape; `required` blocks all three and exposes `alertdialog`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current BottomSheet docs and switcher tests                      |
| FR7  | While visible, the switcher participates in `family:overlay-dismissal`; one Escape or platform close request reaches only the topmost present layer, and descendants receive a deeper logical layer scope.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `family:overlay-dismissal` and the audit regression test         |
| FR8  | One backdrop paints the flow's scrim at a time: the retained sheet's dialog keeps it through a handoff and the entering dialog takes it over without a fade when the retained dialog closes. A stale gesture from an outgoing sheet cannot change the flow's scrim, and unmounting a retained sheet cannot keep its dialog open or the flow's modal layer held.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | DEC-1; current tests                                             |
| FR10 | Presented while other modal sheets are open, a modal switcher flow is one level of the `component:BottomSheet` stack: the active step's dialog is the level and keeps the flow's place across the flow's own handoffs; when covered, the flow's dialogs recede and are blocked as covered sheets are, its backdrop is transparent while a lower sheet owns the one scrim, and its dismissal registration stands down; when it closes over a lower sheet, focus returns into that sheet by `component:BottomSheet` FR9. A modal flow's host dialog is a passive global outlet for toasts like a standalone scrim sheet's, following each handoff and ranked among sheets by the stack (`component:BottomSheet` FR13). Under reduced motion a flow's steps move as `component:BottomSheet` FR15 says, the same panel motion as standalone sheets (FR3). A standalone sheet rendered in a step's content stacks above the flow and leaves with the step. A step is never paired in a replace with a standalone sheet. | `component:BottomSheet` DEC-2, FR12                              |
| FR9  | The switcher forwards neutral dialog attributes, styling inputs, and composed handlers, `onCancel` included, to every sheet dialog, so a handler fires for whichever sheet dialog raises the event; renders `id` and `data-testid` on the host dialog only, so each appears once in the document; attaches its ref to the host dialog; and preserves its owned ARIA and dismissal behavior. An object ref's `current` is never `null` while a sheet is mounted. A callback ref follows React's semantics on a handoff: a cleanup it returned runs when it detaches from the old host; a callback ref without a cleanup is called with `null` on detach, then with the new host.                                                                                                                                                                                                                                                                                                                                    | DEC-1, DEC-2; `architecture:public-component-api` INV8           |

### Allowed variation

- **AV1 — Child content and panel geometry.** Child content, height, snap points,
  and panel styling vary under `component:BottomSheet` without changing the
  switcher's one-active-child protocol.
- **AV2 — Transition timing.** Theme motion tokens may vary timing while preserving
  the ordering and inertness in FR3.

### Representative states

| State      | Required invariant                                                                                                                                                                                                                                                                                  | Allowed variation                                                                        |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Closed     | Every sheet dialog is closed and no child is interactive.                                                                                                                                                                                                                                           | Child panels may remain mounted but hidden.                                              |
| First open | Matching child is visible and interactive in its own dialog.                                                                                                                                                                                                                                        | Child-owned height and content.                                                          |
| Handoff    | Entering child is interactive in its own dialog; retained child's dialog stays open, inert, and hidden from accessibility APIs until it fades, and keeps painting the one scrim when the flow owns it — transparent while a lower sheet owns the stack's scrim (FR10, `component:BottomSheet` FR6). | Alignment offset depends on measured panel geometry.                                     |
| Closing    | Outgoing child is retained inert while exit motion completes; modal focus and scroll ownership remain until close.                                                                                                                                                                                  | Theme-controlled duration.                                                               |
| Modal      | Native modal host, backdrop, native focus containment, and the page scroll lock are active.                                                                                                                                                                                                         | Active child's `purpose` controls implicit dismissal.                                    |
| Non-modal  | Native non-modal host has no backdrop or scroll lock and background content remains interactive.                                                                                                                                                                                                    | The current clipping/stacking limitation is a conformance gap, not an allowed exception. |
| Stacked    | The flow is covered by, or covers, standalone modal sheets: as a covered level its dialogs recede and are blocked and one scrim is visible for the whole stack (FR10).                                                                                                                              | Recede geometry under `component:BottomSheet` DEC-2.                                     |

### Transformation and precedence order

- **ORD1 — Handoff completion.** Select next child → mark previous child retained
  and inert → start entering transform and any required retained alignment → wait
  for both transforms → fade retained child → hide it. Under reduced motion the
  transform steps are skipped and the entering and retained children cross-fade under every pointer (`design:reduced-motion` DR2), keeping this order (FR3 gap: a fine pointer changes them at once).
- **ORD2 — Label precedence.** Consumer `aria-label` wins; otherwise consumer
  `aria-labelledby` wins; otherwise the active or retained child label names the
  dialog.

### Performance and resources

- **PR1 — One painted scrim.** In a modal flow, at rest exactly one sheet
  dialog is presented; during a handoff two are, with one backdrop painted.
  Native modality holds across a modal flow's child handoffs because a sheet
  dialog is modal throughout, and the one page scroll lock is held for the
  whole flow rather than per step. A non-modal flow paints no backdrop and
  holds no lock.
- **PR2 — Stable child registration.** Parent rerenders and changing consumer ref
  identities do not unregister a mounted child or cancel an active handoff.

## Accessibility contract

- **AR1 — Dialog semantics.** Modal presentations expose `aria-modal`; a required
  child changes the implicit dialog role to `alertdialog`; every visible flow has
  a consumer-provided or active-child-derived accessible name.
- **AR2 — Focus and inertness.** Modal focus remains inside the dialog, retained
  children are inert and `aria-hidden`, and focus returns after the final exit.
- **AR3 — Ordered dismissal.** Escape and platform close follow
  `family:overlay-dismissal`, including IME protection and topmost-layer ordering.

## Design relationships

| Anatomy or state | Design requirement                                                                                                         | Representation authority                                         | Hierarchy role | Component contract |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | -------------- | ------------------ |
| Sheet dialogs    | Transparent per-sheet hosts; the active sheet's is the flow's interaction and accessibility boundary (DEC-1)               | Current source and public docs; DEC-1 for the per-sheet clause   | Structural     | FR2, FR5, AR1      |
| Sheet panels     | Delegate visible panel, content, handle, and gesture presentation to BottomSheet                                           | `component:BottomSheet` as observational context                 | Prominent      | FR1, FR3           |
| Scrim            | Optional native backdrop that dims and blocks the page in modal presentation; one sheet dialog paints it at a time (DEC-1) | Current source and public docs; DEC-1 for the one-painter clause | Supporting     | FR5, FR8           |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Sheet dialogs": {
    "none": {
      "reason": "intentional: The transparent dialogs are hosting, positioning, event, and focus machinery rather than a stable painted part."
    }
  },
  "Sheet panels": {
    "delegatesTo": {"owner": "component:BottomSheet", "target": "bottom-sheet"}
  },
  "Scrim": {
    "none": {
      "reason": "reachability-gap: The native backdrop of the sheet dialog that owns the scrim paints it but has no current public theming target."
    }
  }
}
```

## Family and system relationships

- `family:overlay-dismissal` owns topmost Escape and platform-close ordering; the
  switcher adopts that shared owner while visible.
- `architecture:layer-runtime` owns native dialog behavior and current hosting.
- `architecture:component-theming-surface` owns anatomy qualification and target
  disposition.
- `architecture:public-component-api` and `spec:AST-002` own the released prop,
  DOM, ref, and compatibility surface.
- `spec:AST-027` identifies the non-modal `show()` plus page-level `z-index` path
  as a migration gap, not an exception. The standalone sheet's non-modal path
  is hosted in the top layer (`component:BottomSheet` FR11), and with the
  switcher removed (DEC-4) no flow wrapper carries a page-level value.
- `spec:AST-017` FR26, FR28, FR29, and FR31 govern the lifecycle state, the
  deprecation patch, the no-runtime-warning rule that DEP-0015 follows, and
  the declared minor that removes the surface (CLN-0034).
- `component:BottomSheet` DEC-2 and FR10 own the stack and the replacement
  pattern, one standalone sheet per step, that supersede this record.

## Verification map

| Contract           | Verification                                                                    | Representative states                                                                                                                                                        | Mutation or failure expectation                                                                                                                                                                                        | Audit section                   |
| ------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| DEP-0015, CLN-0034 | `BottomSheet.types.test.ts`; the export check in `BottomSheetStacking.test.tsx` | The package root and the `BottomSheet` entry point; a sheet given `sheetId`; a sheet without `isOpen` and `onOpenChange`; one standalone sheet per step, modal and non-modal | `BottomSheetSwitcher`, `BottomSheetSwitcherProps`, or `sheetId` type-checks, either entry point exports the switcher at runtime, a sheet without its open state type-checks, or a standalone step fails to type-check. | `audit:BottomSheetSwitcher/api` |

FR1–FR10, AR1–AR3, and the theming anatomy have no verification of their own:
the component they describe is removed (DEC-4). `component:BottomSheet`'s
verification map covers the replacement.

## Decision log

### DEC-1 — Each step owns its native dialog; the switcher coordinates

**Reference:** `component:BottomSheetSwitcher/DEC-1`
**Decider:** imdreamrunner, 2026-10-20

A switcher step is a BottomSheet with its own native dialog, presented and
closed like a standalone sheet, so one DOM shape serves standalone sheets and
switcher steps alike and the browser supplies modality per step: an inert
page, focus containment, `cancel` for Escape and the platform close, and the
backdrop. The switcher owns only what no single dialog can decide: which dialog
is presented, retained, or closed; the one scrim handed from the retained
dialog to the entering one without a fade; re-presenting a sheet that is still
open beneath a newer one when the flow returns to it; focus kept in the active
sheet when a retained dialog closes; focus returned to the flow's opener;
`cancel` gated by the active step's `purpose` through the shared dismissal
stack; and the flow's one page scroll lock, held from the moment a modal flow
is presented until after its exit, so a handoff between two open dialogs never
releases and re-acquires it. The switcher's one element is a flow wrapper with
no box in a modal flow and, in a non-modal flow, the isolated surface inside
which the sheet dialogs order themselves with local values.
Rejected: one switcher-owned dialog hosting every step as a panel, because a
step is then not a sheet and every standalone-sheet mechanism needs a second,
switcher-only implementation.
Rejected: a script focus trap on top of native containment, because the
browser already contains focus in a modal dialog and the trap fights its
inertness.
Rejected: a page-level `z-index` on a non-modal step's dialog, because
`spec:AST-027` FR4 forbids a new page band; the wrapper is the isolation owner.

### DEC-2 — The host dialog's identity is implementation, not contract

**Reference:** `component:BottomSheetSwitcher/DEC-2`
**Decider:** imdreamrunner, 2026-10-20

The `ref`, `id`, and `data-testid` of the switcher reach the dialog hosting
the flow: the active sheet's, the exiting sheet's through its exit, and, while
the flow is closed, the dialog that hosted it last or the first mounted
sheet's, so an object ref is never `null` while a sheet is mounted and the
identifying attributes appear once. Which element that is, and that it changes
on a handoff, is implementation. The released documentation (v0.7.1
`BottomSheetSwitcher.doc.mjs`) describes the ref as "Ref forwarded to the one
shared native dialog." and the switcher as "Its ref and shared DOM props
target that dialog." Code that copies `ref.current` once at mount keeps a
real `<dialog>`, but after a handoff that element may no longer be the host;
read `ref.current` at use time, or use a callback ref, to follow the flow. DOM
props and handlers given to the switcher (`className`, `style`, `onCancel`,
`onToggle`, `aria-*`, and the rest) reach every sheet dialog, with `id` and
`data-testid` on the host only, so a handler fires for whichever sheet dialog
raises the event. The owner rules this hosting — the moving host and the
per-dialog props alike — nonbreaking under `spec:AST-017` FR3 because no
visual output and no public API surface changes.
Rejected: classifying the moving ref as a breaking change, because no public
API, documented interaction, or visual output changes.

### DEC-3 — The switcher is deprecated in favour of standalone step sheets

**Reference:** `component:BottomSheetSwitcher/DEC-3`
**Decider:** imdreamrunner, 2026-10-23
**Superseded in part by:** `component:BottomSheetSwitcher/DEC-4`, 2026-12-15
(0.8.0 removes the switcher, its props type, and `sheetId`; the replacement
and the rejections stand)

A multi-step flow is written as one standalone `BottomSheet` per step driven
by one state value; closing the open step and opening the next in the same
update, from a control inside the open step or from code while focus is in
it, runs the handoff the switcher runs between its steps
(`component:BottomSheet` FR10), with no `sheetId` and no wrapper, for modal
and non-modal flows alike. The one case the replacement treats differently is
a step changed by a control outside the flow's sheets — a page control
beside a non-modal flow, or code acting while focus is on a page control —
which the switcher hands off and the standalone sheets close and open with
their own motion, because from outside the sheets a close and an open are two
sheets' own changes, not one person's move between steps; code acting while
focus is in the step or on the document body keeps the handoff
(`component:BottomSheet` FR10: the actor is inside the step, or none). The switcher therefore has no
job of its own left
and is `deprecated` (DEP-0015): it keeps working as released, every
requirement of this record stays in force, its declarations carry
`@deprecated`, maintained docs and templates teach the replacement, and no
production runtime behavior changes. The removal is a `[breaking]` change of a
future declared minor (`spec:AST-017` FR28, FR31) and is not decided here.
Rejected: keeping the switcher as the one supported flow API, because the
same handoff then needs two implementations and callers must choose between
two mental models for one UI.
Rejected: removing the switcher in the same release that ships the
replacement, because a patch cannot carry a `[breaking]` change
(`spec:AST-017` FR25, FR31) and released flows must keep working.
Rejected: a development-mode warning on render, because a whole-component
deprecation projects through its declarations and docs (`spec:AST-017` FR29).

### DEC-4 — 0.8.0 removes the switcher and `sheetId`

**Reference:** `component:BottomSheetSwitcher/DEC-4`
**Decider:** imdreamrunner, 2026-12-15

0.8.0 removes `BottomSheetSwitcher`, its exported `BottomSheetSwitcherProps`
type, and BottomSheet's `sheetId` prop from `@astryxdesign/core`, through a
`[breaking]` Changeset of that declared minor (`spec:AST-017` FR28, FR31;
CLN-0034). No renamed compatibility export precedes the removal. A multi-step
flow is one standalone `BottomSheet` per step driven by one state value, as
DEC-3 states, and `component:BottomSheet` DEC-2 and FR10 own its handoff. No
codemod rewrites a flow: the rewrite moves state the caller owns (CLN-0034).

## Open questions

None. The switcher is removed (DEC-4), so its modality, identifier, and
theming questions have no subject.

## Content boundary

This file does not duplicate consumer prop tables, audit scores, screenshots,
BottomSheet panel mechanics, shared dismissal rules, or layer-hosting migration
steps. It links to their owners.
