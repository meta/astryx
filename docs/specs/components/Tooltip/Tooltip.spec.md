---
schema_version: 3
template_version: 7
kind: component
id: component:Tooltip
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-28
owners: [cixzhang]
review_triggers: [public-api, behavior, theming, accessibility]
verified_by:
  [
    packages/core/src/InfoTip/InfoTip.pin.test.tsx,
    packages/core/src/Layer/layerDismissalFamilies.test.tsx,
    packages/core/src/Tooltip/Tooltip.test.tsx,
    packages/core/src/Layer/__tests__/TouchTrigger.a11y.chromium.spec.ts,
    packages/core/src/Tooltip/useTooltip.test.tsx,
    packages/core/src/Tooltip/useTooltip.firstLoad.test.tsx,
    packages/core/src/Tooltip/useTooltip.hoverGroup.test.tsx,
    packages/core/src/Tooltip/hoverIntent.test.ts,
    packages/core/src/Tooltip/__tests__/TooltipHoverGroup.a11y.chromium.spec.ts,
    packages/core/src/Layer/touchTriggerTargets.test.tsx,
    packages/core/src/Tooltip/__tests__/Tooltip.a11y.test.tsx,
    packages/core/src/Tooltip/__tests__/Tooltip.a11y.chromium.spec.ts,
    packages/core/src/Tooltip/__tests__/TooltipHoverBridge.a11y.chromium.spec.ts,
    packages/core/src/Tooltip/__tests__/TooltipFocusReturn.a11y.chromium.spec.ts,
    packages/core/src/Tooltip/__tests__/TooltipDescription.a11y.browser.spec.ts,
    packages/core/src/Tooltip/Tooltip.ssr.test.tsx,
    packages/core/src/Tooltip/triggerValueAliases.test.tsx,
    packages/core/src/Tooltip/triggerValues.public.test.ts,
    packages/cli/assets/codemods/transforms/next/__tests__/rename-hover-trigger-values.test.mjs,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:overlay-dismissal]
design_specs: []
architecture:
  [
    architecture:component-import-boundaries,
    architecture:component-theming-surface,
    architecture:interaction-modality,
    architecture:layer-runtime,
    architecture:public-component-api,
  ]
contributing: []
system_specs:
  [
    spec:AST-003,
    spec:AST-017,
    spec:AST-086/FR12,
    spec:AST-086/FR14,
    spec:AST-059/FR4,
  ]
---

# Tooltip component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `Tooltip` with `content`, `children` or `anchorRef`, `placement` (`above`), `alignment` (`center`), `delay` (200), `hideDelay` (0), `focusTrigger` (`auto`), `touchTrigger` (`auto`), `isEnabled`, `isOpen`, `isDefaultOpen`, `onOpenChange`, `hasHoverIndication`, and `maxWidth` (300 px); target `tooltip`. `useTooltip` takes the same `maxWidth` and `touchTrigger` and also `clickTrigger` (`none` or `toggle`, FR15), and its return includes `triggerProps` (FR14) and imperative `show` and `hide` (FR12). A tooltip pins through `clickTrigger: 'toggle'` or through a button's own `show()` and `hide()` (FR9, FR10); `<Tooltip>` has no toggle prop (DEC-1), and `component:InfoTip` pins through `show()` and `hide()`.                        |
| Behavior                | A `role="tooltip"` layer that describes its trigger. It opens on hover after `delay`, or at once while another tooltip's hover group is warm (FR3), and on keyboard focus and on a tap that `touchTrigger` allows; it stays open while the pointer moves onto it, and closes on leave, Escape, or pressing the trigger (a press that focuses a text field reopens it). With `touchTrigger="none"`, no touch or pen tap opens it. `useTooltip`'s `show()`, or a click under `clickTrigger: 'toggle'`, pins it open until `hide()` or a second click, Escape, a press outside, or focus leaving, while hover and focus still preview an unpinned tooltip (FR9, FR12, FR15). `component:InfoTip`'s button pins and closes it on a click, tap, Enter, or Space. |
| End-user impact         | Mouse, keyboard, and touch users can each reveal the hint, move onto it, and dismiss it; screen-reader users hear it as the trigger's description. Under the default `touchTrigger="auto"`, a tap on a trigger that performs an action performs only that action. When a button pins it, through `clickTrigger: 'toggle'` or through `show()` as `component:InfoTip`'s does, people on touch, keyboard, or a screen reader can keep help open to read it, and hear it once when it pins.                                                                                                                                                                                                                                                                    |
| Builder impact          | `touchTrigger` answers one question: is it safe to consume a tap to show this tooltip (DEC-1)? Keep the default `auto` on a trigger that performs an action, pass `always` where a tap only reveals the tooltip, and pass `none` where a tap must never show it. Help behind an info icon uses `component:InfoTip`; an app's own toggle-style trigger is its own button with `useTooltip`'s `clickTrigger: 'toggle'` and `triggerProps`, which carry the tooltip's `aria-describedby`, `aria-expanded` and click (DEC-3, FR14). The layer is always a scroll container (`overflow-y: auto`), so `position: sticky` and `scroll(nearest)` timelines inside its content resolve against the layer, not the page.                                              |
| Compatibility/readiness | `Tooltip` and `useTooltip` add an optional `maxWidth` (300 px by default) and `useTooltip` adds `show` and `hide` (FR12), `triggerProps` (FR14) and `clickTrigger` (FR15), additive changes. `focusTrigger` and `touchTrigger` share the values `auto`, `always`, and `none`; the released `never` and `tap` still work as deprecated aliases of `none` and `always` (DEP-0020), and both defaults stay `auto`. `<Tooltip>` gains no other prop. Eight implementation gaps (see Current-state impact).                                                                                                                                                                                                                                                      |
| Review checks           | Reject a tooltip that cannot be hovered or dismissed (WCAG 1.4.13), one that opens on a tap's focus or on pointer focus of a trigger that is not a text field, a lost `aria-describedby` link, a tap under `touchTrigger="auto"` that both performs the trigger's action and shows the tooltip, a pinned tooltip that closes on pointer leave or lets Escape pass to the layer beneath, a pinning trigger that does not behave as a button (a native button, or the button role, one Tab stop, and Enter and Space that `clickTrigger` gives) or lacks `aria-expanded`, an `aria-expanded` in `triggerProps` without `clickTrigger: 'toggle'`, or a toggle prop on `<Tooltip>`.                                                                             |
| Governing rules         | WCAG 1.4.13, 2.1.1; `family:overlay-dismissal`; `spec:AST-003` FR4; `spec:AST-017` (lifecycle); `architecture:public-component-api` INV9, INV21; `architecture:layer-runtime`; `architecture:interaction-modality`; `architecture:component-theming-surface`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

This table is a review projection; the body below is authoritative.

## Intent

Tooltip renders supplied tooltip content on an owned overlay surface associated
with a caller-owned trigger. It owns how the trigger is wired, when the tooltip
opens and closes for each input, and the surface's anatomy. Consumer usage lives
in `Tooltip.doc.mjs`.

## Compatibility and migration

- Released default preserved: yes. `focusTrigger` and `touchTrigger` keep
  their default `auto`, and their released `never` and `tap` still work with
  the same meaning as `none` and `always` (DEP-0020). A disabled control is
  not an action, so its reason opens on a tap (FR5); that restoration ships on
  its own as a patch `[fix]`
- Compatibility class: additive: `Tooltip` and `useTooltip` gain an optional
  `maxWidth` prop whose default, 300 px, is the released cap (FR1), and
  `useTooltip`'s return gains `show` and `hide` (FR12) and `triggerProps`
  (FR14), and `useTooltip` takes `clickTrigger` (FR15, default `'none'`); no
  other prop, default, DOM, or target changes; pinning (FR9, FR10) runs
  through `show()` and `hide()`, which `clickTrigger: 'toggle'` calls; one
  styling-output change, below
- Controlled/uncontrolled behavior: uncontrolled by default; `isOpen` forces the
  state, and a controlled tooltip reports close requests through
  `onOpenChange(false)` without closing itself (FR7); `show()` and `hide()` on
  a controlled tooltip report the request through `onShow` and `onHide` and do
  not change the state itself (FR12)
- Styling output: the layer is always a scroll container (`overflow-y: auto`,
  with no overscroll containment). Content that relied on the page as its
  scroll container for `position: sticky` or a `scroll(nearest)` timeline now
  resolves against the layer; such content names its timeline (for example
  `scroll(root)`) or moves the sticky element outside the tooltip. A patch
  `[fix]` styling-output change, with no prop or default change
- Migration decision: DEP-0020 deprecates `focusTrigger="never"` and
  `touchTrigger="tap"` on Tooltip, `useTooltip`, HoverCard, `useHoverCard`,
  and the `LayerTouchTrigger` type.

### DEP-0020 — Deprecate `never` and `tap` as hover-layer trigger values

| Field            | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id               | `DEP-0020`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| cleanup          | `CLN-0036`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| package          | `@astryxdesign/core`, `@astryxdesign/react-native`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| surface          | The `never` value of `focusTrigger` and the `tap` value of `touchTrigger` on `Tooltip`, `useTooltip`, `HoverCard`, and `useHoverCard`; `tap` in the `LayerTouchTrigger` type that `useTouchTrigger` takes                                                                                                                                                                                                                                                                                                                                       |
| old contract     | `focusTrigger="never"`: no focus opens the layer. `touchTrigger="tap"`: every tap opens the layer, even on a trigger that performs an action                                                                                                                                                                                                                                                                                                                                                                                                    |
| replacement      | `focusTrigger="none"` and `touchTrigger="always"`, with the same meaning, so both props take `auto`, `always`, and `none` (FR4, FR5)                                                                                                                                                                                                                                                                                                                                                                                                            |
| direct authority | `component:Tooltip/DEC-1` for the values; `component:HoverCard/DEC-1` applies them. Owner: `cixzhang`                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| warning          | Static `@deprecated` metadata on each old member names its replacement and `astryx upgrade`. Known gap: TypeScript shows it nowhere for a string-literal value, with no strike-through, hover or completion detail. A caller meets the prop's own JSDoc, which names the replacement and `astryx upgrade`; Core's consumer docs, which label each old value with `DEP-0020` and `astryx upgrade`, and React Native's, which label it with `astryx upgrade`; the release notes; and the codemod. No runtime warning (`spec:AST-017` FR29, FR29a) |
| migration        | Mechanical: a literal `focusTrigger="never"` becomes `focusTrigger="none"`, and a literal `touchTrigger="tap"` becomes `touchTrigger="always"`                                                                                                                                                                                                                                                                                                                                                                                                  |
| codemod          | An `astryx upgrade` codemod, available in the release that deprecates the values (`spec:AST-017` FR28). It rewrites a literal value on an imported `Tooltip` or `HoverCard` and in an object literal passed to an imported `useTooltip`, `useHoverCard`, or `useTouchTrigger`, and marks for the caller a computed value, a spread, or an options argument it cannot read, where the old value keeps working                                                                                                                                    |
| downstream       | In the deprecating release, Core's and React Native's docs, stories, templates, and examples teach only the new values (`spec:AST-017` FR29b)                                                                                                                                                                                                                                                                                                                                                                                                   |
| transition       | no prior transition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| state            | `proposed`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| target plan      | `CLN-0036`, no earlier than the next minor release                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### CLN-0036 — Remove `never` and `tap` from the hover-layer trigger values

| Field       | Value                                                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| id          | `CLN-0036`                                                                                                              |
| lifecycle   | `DEP-0020`                                                                                                              |
| delta       | `focusTrigger` no longer accepts `never`, and `touchTrigger` and `LayerTouchTrigger` no longer accept `tap`             |
| replacement | `focusTrigger="none"` and `touchTrigger="always"`                                                                       |
| codemod     | The releasing version's `astryx upgrade` runs DEP-0020's rewrite over any remaining site and marks what it cannot prove |
| rollback    | Restore the aliases from the final-patch baseline                                                                       |
| state       | `pending` — lands no earlier than the next minor release, with its `[breaking]` Changeset                               |

### CLN-0028 — Remove the surface registry behind `hasInteractiveAncestor`

| Field     | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id        | `CLN-0028`                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| lifecycle | No deprecation: the next-minor removal of a documented answer that `architecture:layer-runtime` INV17 replaces                                                                                                                                                                                                                                                                                                                                                   |
| delta     | The Tooltip and HoverCard surface registry (`Layer/layerSurfacePress.ts`) is removed, and the public `hasInteractiveAncestor` no longer answers true for a press inside an open Tooltip or HoverCard surface; its JSDoc sentence saying so goes with it. INV17 already keeps such a press from every bubble-phase React handler around the layer, so a caller that asks `hasInteractiveAncestor` from a native listener or a capture-phase handler sees a change |
| rollback  | Restore the registry and the JSDoc sentence from the final-patch baseline                                                                                                                                                                                                                                                                                                                                                                                        |
| state     | `pending`                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **`hasInteractiveAncestor` still asks the surface registry.** Until the
  next minor, the public `hasInteractiveAncestor` answers true for a press
  inside an open Tooltip or HoverCard surface, as its documentation states;
  Core's own containers rely on `architecture:layer-runtime` INV17 instead.
  `CLN-0028` removes the registry and that answer.
- **Escape cannot close a tooltip in another document.** Tooltip listens for
  Escape only in the page's document and its surface is a manual popover, so a
  tooltip rendered into an iframe or a Picture-in-Picture window with no layer
  beneath it is never closed by Escape. WCAG 1.4.13 requires such content to
  be dismissible (FR6).
- **The tooltip consumes Escape until AST-003 ships.** A visible, topmost
  tooltip handles Escape, as `family:overlay-dismissal` records, so the layer
  underneath it, such as a Dialog, stays open for that press. `spec:AST-003`
  FR4, accepted, makes an unpinned tooltip passive; the current tooltip does not
  follow it.
- **A changed trigger loses its wiring.** The Tooltip wires its element
  child or `anchorRef` target when it mounts. A replaced element child or
  `anchorRef` target gets no `aria-describedby` and no hover or focus opening
  until the Tooltip mounts again, and a trigger that re-renders with its own
  new `aria-describedby` loses the tooltip id (FR2, AR1).
- **Typing in another document counts as keyboard input.** The touch guard
  reads a text-entry field only in the page's own window. After a tap on the
  trigger, keys typed into a field in an iframe or a Picture-in-Picture
  window count as keyboard input, so the focus a closing dialog returns there
  opens the tooltip (FR13).
- **A host with no action of its own is not a focus stop yet.** A status dot
  or a badge with a tooltip stays out of the Tab order, so a keyboard cannot
  reach its tooltip (FR16).
- **Mixed text children get no trigger.** Text children that reach React as
  several strings, such as `Edited {when}`, take neither the text nor the
  element path: no focusable span or `aria-describedby` is added, and hover and
  focus never open the tooltip (FR2).
- **The binding runs some adopted tooltip parts as advisory.** The tooltip
  pattern binding still runs hiding when focus leaves, showing on hover, and
  hiding on leave as advisory rows, so a regression there does not fail either
  binding lane. `spec:AST-020` FR9 makes an adopted expectation required.

## Ownership boundary

**Owns**

- The rendered tooltip surface and content inside that surface (FR1).
- Trigger wiring and when the tooltip opens and closes for each input
  (FR2–FR8), including a `show()` hold and the announcement when a tooltip pins
  (FR9, FR10, FR12), and `useTooltip`'s `triggerProps` and `clickTrigger`
  (FR14, FR15).
- The trigger's description (AR1): a hidden copy of the tooltip text
  after the trigger until the layer first mounts, then the tooltip's content. A tooltip whose text is its anchor's own content turns it
  off through `TooltipDescribesContext` in `Tooltip/tooltipPresentInterest`,
  the internal trigger contract.

**Does not own / non-goals**

- The trigger element — supplied by the caller or referenced externally and
  outside Tooltip's owned anatomy.
- An arrow element — the current implementation renders none.
- The `aria-expanded` of a button that pins through `show()` and `hide()`
  without `clickTrigger: 'toggle'` — that button reports it (FR10, FR12).
  Under `'toggle'`, `triggerProps` carry it (FR14).
- Layer hosting and anchor positioning — owned by `architecture:layer-runtime`;
  shared Escape ordering — owned by `family:overlay-dismissal`.
- The rest of the `useTooltip` hook's public contract — an uncontracted
  module; this record covers Tooltip's observable behavior and the hook's
  `maxWidth` (FR1), `show` and `hide` (FR12), `triggerProps` (FR14) and
  `clickTrigger` (FR15).

## Public concepts

### Props

<!-- prettier-ignore -->
| Prop | Type | Default | The caller decides | Needs | Basis |
| --- | --- | --- | --- | --- | --- |
| `children` | content slot (`ReactNode` on the web) | none | What the tooltip explains | none | precedent: `HoverCard.children` |
| `content` | content slot (`ReactNode` on the web) | required | What the tooltip says | none | precedent: `HoverCard.content` |
| `placement` | `'above' \| 'below' \| 'start' \| 'end'` | `'above'` | The side it opens on | none | precedent: `HoverCard.placement`, same values and default |
| `alignment` | `'start' \| 'center' \| 'end'` | `'center'` | How it lines up with the trigger | none | precedent: `HoverCard.alignment`, same values and default |
| `delay` | `number` (ms) | `200` | How long a hover lasts before it opens | hover | precedent: `HoverCard.delay`, whose default is `300` |
| `hideDelay` | `number` (ms) | `0` | How long it stays once a hover ends | hover | precedent: `HoverCard.hideDelay`, whose default is `200` |
| `focusTrigger` | `'auto' \| 'always' \| 'none'`; the released `'never'` is a deprecated alias of `'none'` (DEP-0020) | `'auto'` | Whether keyboard focus opens it | keyboard | precedent: `HoverCard.focusTrigger`, same values and default. Gap: INV2, a prop that chooses a response to input is named `<thing>Behavior` |
| `touchTrigger` | `'auto' \| 'always' \| 'none'`; the released `'tap'` is a deprecated alias of `'always'` (DEP-0020) | `'auto'` | Whether a tap may open it (DEC-1) | touch | precedent: `HoverCard.touchTrigger`, same values and default. Gap: INV2, as for `focusTrigger`, and its name holds an input word |
| `isEnabled` | `boolean` | `true` | Whether input can open it (FR7) | none | precedent: `HoverCard.isEnabled`, same default |
| `isOpen` | `boolean` | none | Whether it shows, when the app controls it (FR7) | none | precedent: `HoverCard.isOpen` |
| `isDefaultOpen` | `boolean` | none | Whether it starts open | none | precedent: `HoverCard.isDefaultOpen`. Gap: API conventions, an uncontrolled default is named `defaultIsOpen` |
| `onOpenChange` | `(isOpen: boolean) => void` | none | What to do when it shows or hides | none | precedent: `HoverCard.onOpenChange` |
| `hasHoverIndication` | `'auto' \| boolean` | `'auto'` | Whether the trigger looks explainable | none | precedent: `HoverCard.hasHoverIndication`, same values and default |
| `maxWidth` | `SizeValue` | `300` | How wide it grows before its text wraps (DEC-2) | none | precedent: `Stack.maxWidth`, which has no default |

### Concepts

| Concept       | Closed values or states                                                                                        | Meaning                                                                                                                                                                                                                                                                                       | Availability by variant/orientation/state                                                                                            | Default | Owner               | Stability        | Invalid-value behavior                                                                                                                                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------- | ------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Focus trigger | `auto`, `always`, `none`                                                                                       | Whether keyboard focus opens the tooltip: on focusable triggers, judged when focus arrives (FR4), always, or on no focus. The released `never` is a deprecated alias of `none` (DEP-0020).                                                                                                    | Every trigger mode.                                                                                                                  | `auto`  | `component:Tooltip` | Stable           | TypeScript rejects other values.                                                                                                                                                                                                |
| Touch trigger | `auto`, `always`, `none`                                                                                       | Whether it is safe to consume a tap to show the tooltip (DEC-1): `auto` shows it on a tap unless the trigger itself performs an action, a disabled control excepted (FR5); `always` shows it on every tap; `none` on no tap. The released `tap` is a deprecated alias of `always` (DEP-0020). | Touch and pen without hover; on a button that pins through `show()` or under `clickTrigger: 'toggle'`, its click decides taps (FR9). | `auto`  | `component:Tooltip` | Stable           | TypeScript rejects other values.                                                                                                                                                                                                |
| Click trigger | `none`, `toggle`                                                                                               | Whether a click on the caller's own button toggles the tooltip: `none` leaves the click to the caller; `toggle` makes `triggerProps` carry the click that pins or closes the tooltip and its `aria-expanded` (FR14, FR15).                                                                    | `useTooltip` only; `<Tooltip>` takes none (DEC-1).                                                                                   | `none`  | `component:Tooltip` | Additive (DEC-3) | TypeScript rejects other values.                                                                                                                                                                                                |
| Maximum width | A positive number of pixels, or a plain positive CSS length (an unsigned number with no exponent, then a unit) | The widest the surface grows before its content wraps (FR1).                                                                                                                                                                                                                                  | Every trigger mode.                                                                                                                  | 300 px  | `component:Tooltip` | Stable           | Any other value keeps the 300 px default: a number that is not positive and finite, or a string such as a percentage, a keyword, a function, a zero or negative length, a number without a unit, or a unit the browser rejects. |

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Basis                                                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1  | The rendered tooltip contains one owned surface, `role="tooltip"`, carrying the `tooltip` target, with the supplied `content` inside; content has no separate target and there is no arrow. The surface, padding included, is at most `maxWidth` wide, or as wide as its padding when that is wider: 300 px by default; a number is pixels, and a string is a plain positive CSS length, an unsigned number with no exponent, then a unit, such as `24rem`. Any other value is ignored, and the default cap applies: a number that is not positive and finite, or a string such as a percentage, a keyword, a function (`calc()`, `var()`), a zero or negative length, a number without a unit, or a unit the browser rejects as a `max-width`.                                                                                                                                                                                                                                                                                                                                                                                                                                | Current source, docs, and tests                                                                                                                       |
| FR2  | Trigger wiring: a single string or number child is wrapped in a focusable inline span; element `children` attach to their first element; `anchorRef` attaches to that element. The trigger's `aria-describedby` names the tooltip's description (AR1), merged with and later restored to any existing value. The inline span and a `useTooltip` caller's trigger name the copy in server markup. Implementation gap: the Tooltip wires its element child or `anchorRef` target when it mounts on the client, so that trigger names the copy only from then, and a trigger element replaced after mount, or a trigger whose own `aria-describedby` changes, keeps the first wiring until the Tooltip mounts again; a copy whose content holds a component is empty in server markup and filled on the client (Current-state impact).                                                                                                                                                                                                                                                                                                                                            | Current source and tests                                                                                                                              |
| FR3  | On a hover-capable pointer, entering an idle tooltip group opens after `delay` ms; moving to another trigger in the same document while the group is warm opens it at once and closes the previous unpinned, uncontrolled tooltip. The shared hover recognizer owns this timing (`architecture:interaction-modality` INV11). Leaving closes after `hideDelay` ms and cools the group when that guard expires. Entering means the pointer moves onto the trigger; a trigger that appears or moves under a pointer that has not moved is not entered until the pointer moves. With `hideDelay` 0 a short bridge lets the pointer move onto the surface without closing it, and the surface stays open while hovered.                                                                                                                                                                                                                                                                                                                                                                                                                                                             | WCAG 1.4.13; tests                                                                                                                                    |
| FR4  | Focus that a closing menu or other layer returns to its trigger after a pointer pick is pointer focus, so it opens no tooltip on that trigger (`architecture:interaction-modality` INV1). Focus that matches `:focus-visible` opens the tooltip per `focusTrigger`: keyboard focus, programmatic focus that follows keyboard input (AR4), pointer focus on a text-entry trigger, which browsers mark focus-visible, and programmatic focus on a text-entry trigger unless a finger or pen pressed that trigger and the last input was a pointer press, and on any other trigger unless the last input was a pointer (after keyboard input, as in AR4, or before any input). Focus a tap leaves behind, and other pointer focus, does not. Focus leaving the trigger schedules the hide as a pointer leave does. Under `focusTrigger="auto"`, focus opens the tooltip on any focusable trigger, judged when focus arrives; under `always`, focus on the trigger or inside it does; under `none`, no focus does.                                                                                                                                                                 | Current source and tests                                                                                                                              |
| FR5  | On touch and pen, a completed tap opens the tooltip per `touchTrigger` when the finger lifts; a touch that becomes a scroll, or a press the browser does not count as a tap, does not open it. Under `auto`, a tap opens it unless the trigger itself performs an action; an `aria-disabled` control, or a label for a disabled control, is not an action, so a disabled control's reason opens on a tap, even inside a clickable row or card (DEC-1). Under `always`, every tap opens it; under `none`, no tap does. A tap on a text-entry control inside the trigger (input, textarea, contenteditable) focuses that control and does not open or close the tooltip. A second tap on the trigger, a tap outside, or a scroll starting outside closes it. On a button that pins through `show()` or under `clickTrigger: 'toggle'`, the button's click decides what a tap does (FR9). Whether `auto` also leaves the tooltip shut when the tap acts on a control around the trigger is open (OQ1).                                                                                                                                                                            | Current source and tests                                                                                                                              |
| FR6  | Escape closes a visible tooltip; Escape during text composition is ignored. Escape routing follows `family:overlay-dismissal`: a visible topmost tooltip in the page handles that Escape, so a layer underneath stays open for that press. Implementation gap: a tooltip rendered into another document, such as an iframe or a Picture-in-Picture window, with no layer beneath it is never closed by Escape (Current-state impact). `spec:AST-003` FR4, accepted, makes an unpinned tooltip passive and gives a pinned one Escape first; the current tooltip does not follow it (Current-state impact). Outside a `show()` hold (FR12), pressing an uncontrolled tooltip's trigger closes it; a press that focuses a text-entry trigger reopens it through FR4.                                                                                                                                                                                                                                                                                                                                                                                                              | WCAG 1.4.13; tests                                                                                                                                    |
| FR7  | `isOpen` forces the tooltip shown or hidden, and `isOpen={true}` suppresses hover and focus hiding; a controlled tooltip answers Escape by calling `onOpenChange(false)` without hiding, and is not closed by pressing the trigger. With `isOpen={false}`, focus FR4 opens on calls `onOpenChange(true)` and shows nothing. `isDefaultOpen` opens it on mount, still dismissible. `isEnabled={false}` disables triggers and drops a pending open. A trigger whose caller removes it while disabling the tooltip closes its open, uncontrolled tooltip; when it attaches again enabled, the tooltip shows only for focus FR4 would open on. A trigger that detaches and attaches again while the tooltip stays enabled keeps the tooltip as it is.                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests                                                                                                                              |
| FR8  | `onOpenChange` reports each show and hide. `hasHoverIndication` (`auto`: a single string or number child) adds a hover cue to the inline trigger.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests                                                                                                                              |
| FR9  | A tooltip held open by `useTooltip`'s `show()` (FR12) is pinned. `<Tooltip>` has no toggle prop (DEC-1). A tooltip pins from a button in two ways: under `clickTrigger: 'toggle'`, the click `triggerProps` carry calls `show()` and `hide()` (FR14, FR15); a button that calls `show()` and `hide()` itself, as `component:InfoTip`'s does, pins it the same way. A pinning trigger behaves as a button: a native button, or an element `clickTrigger` gives the button role, one Tab stop, and Enter and Space as a click (WAI-ARIA button pattern). Either way a click, a completed tap, Enter, or Space on that trigger pins the tooltip and the same press on a pinned tooltip closes it. Hover and keyboard focus still preview an unpinned tooltip per FR3 and FR4. A pinned tooltip stays open when the pointer leaves the trigger and the surface, and Tooltip's own press-to-close on the trigger leaves it open (FR6); Escape (FR6), `hide()`, such as the button's second press, a press outside the trigger and the surface, or focus moving outside them closes it. One internal owner per `useTooltip` call runs the `show()` hold and the touch trigger (FR5). | DEC-1; DEC-3; WCAG 1.4.13, 2.1.1                                                                                                                      |
| FR10 | A pinning button reports `aria-expanded`, `true` only while the tooltip is pinned. Under `clickTrigger: 'toggle'`, FR14's `triggerProps` carry it, with FR2's `aria-describedby` and the click that toggles the tooltip. Without `'toggle'`, `triggerProps` carry no `aria-expanded`: a button that pins through `show()` and `hide()`, as `component:InfoTip`'s does, reports it, beside FR2's `aria-describedby` (FR12). Tooltip writes no `aria-controls`. When the tooltip pins, its text is announced once through a polite live region; a preview announces nothing beyond the description.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | DEC-1; DEC-3; WAI-ARIA 1.2 `aria-expanded`                                                                                                            |
| FR11 | A press inside an open Tooltip surface acts only within that surface: it never activates the trigger, a clickable container around it, or the control a label names. A tooltip that renders inside a FileInput dropzone, a ClickableCard, an Item row, or a `<label>` keeps a click on its text from opening the file picker, activating the container, or toggling or focusing the labelled control. The press still reaches page-level listeners, so a menu or Typeahead inside the surface keeps working. `architecture:layer-runtime` INV17 states this stop for every layer root.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `component:InfoTip` FR2 (a pinning press stops at its button); `component:Tooltip` DEC-1 (one tap does one thing); `architecture:layer-runtime` INV17 |
| FR12 | `useTooltip`'s return includes imperative `show(): void` and `hide(): void`. `show()` opens the tooltip and keeps it open until `hide()`, Escape, a press outside, or focus leaving its trigger, as a pinned tooltip does (FR6, FR9). A `show()` hold that begins during a press on the trigger ends when that press ends off the trigger without a click; the hover rules then decide whether the tooltip stays. `hide()` closes it. Both report through the hook's `onShow` and `onHide`, which the Tooltip component maps to `onOpenChange` (FR8). While `isEnabled` is false, `show()` does nothing. Under a controlled `isOpen`, they report the request through `onShow`/`onHide` and do not override `isOpen` (FR7). `clickTrigger: 'toggle'` calls them from the click in `triggerProps` (FR14, FR15). A button that calls them itself, as `component:InfoTip`'s does, takes `aria-describedby` from `triggerProps` or `describedBy`, reports its own `aria-expanded` (FR10) and keeps its own accessible name. `describedBy` names the tooltip's text description (AR1), not the tooltip element.                                                                     | Owner decision, 2026-11-02: app control through `useTooltip`'s imperative show and hide, not a prop; DEC-3.                                           |
| FR13 | Keys typed into a text-entry field after a finger or pen pressed the trigger are text entry, not keyboard input: character keys, Backspace, Delete, Enter (an on-screen keyboard's Go key), Shift, CapsLock, Dead, Process, Unidentified, and any key during composition leave a pointer press the last input, so focus a closing dialog then returns opens no tooltip (FR4); Tab, Escape, arrow keys, and other named keys are keyboard input. Implementation gap: a field in another document, such as an iframe or a Picture-in-Picture window, is not read as a text-entry field, so typing there still opens the tooltip on the focus a closing dialog returns (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source and tests                                                                                                                              |
| FR14 | `useTooltip` returns `triggerProps`. Without `clickTrigger: 'toggle'`, or while the tooltip is disabled, it is `{ref, 'aria-describedby'}`; with it, it adds `'aria-expanded'` and `onClick`, which pins the tooltip when it is not pinned and closes it when it is (FR9, FR12). The click decides from the state before its press: a primary mouse or pen press on a showing preview holds it open until the click, and the click then pins it. On an element that is not a native button, it also adds `role: 'button'`, `tabIndex: 0`, and `onKeyDown` and `onKeyUp`, which make Enter and Space a click (FR9). `aria-describedby` is the tooltip's description ID and is present in server markup. `describedBy` stays on the return for components that merge it themselves.                                                                                                                                                                                                                                                                                                                                                                                              | DEC-3                                                                                                                                                 |
| FR15 | `useTooltip` accepts `clickTrigger?: 'none' \| 'toggle'`, default `'none'`, beside `focusTrigger` and `touchTrigger`. With `'toggle'`, a click on the button that spreads `triggerProps` toggles the tooltip (FR14); hover and focus previews keep their behavior. `<Tooltip>` takes no `clickTrigger` (DEC-1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | DEC-3                                                                                                                                                 |
| FR16 | A host with no action of its own (a status dot, a badge, an icon-only info mark) is one focus stop whose focus shows the tooltip; it has no button role and passes every pointer click to its container. A pinning trigger is a host that is a button (FR9). Implementation gap: today a status dot or badge with a tooltip is not a focus stop (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | DEC-4                                                                                                                                                 |

### Structure

<!-- prettier-ignore -->
| Part | Inside | Present when | Layout it controls |
| --- | --- | --- | --- |
| Tooltip surface | the page's top layer, beside the trigger | the tooltip is open | the tooltip's width: it fits its content, up to `maxWidth` (FR1); the layer places it by `placement` and `alignment` |
| Tooltip text | Tooltip surface | the tooltip is open | none; it wraps inside the surface |

The trigger is the caller's and is not a part. Tooltip adds no layout around it: a
string or number child sits in an inline span, and any other child keeps its own box
(FR2).

### Platforms

- **PF1 — Every platform.** Each delivers, in its own way:
  - assistive technology gets the words as the trigger's description, without opening anything (AR1);
  - where the device has hover, hover opens it, and where it has keyboard focus, focus opens it as `focusTrigger` allows (FR3, FR4);
  - under the default `touchTrigger`, a tap on a trigger with an action of its own performs only that action (FR5);
  - when the trigger has no action of its own, a person can open it with whatever input the device has, touch included, unless `touchTrigger` is `none` for touch or `focusTrigger` is `none` for keyboard focus (FR3, FR4, FR5);
  - while `isEnabled` is false, no input opens it; while `isOpen` is false, nothing shows, and keyboard focus that would open it reports the request (FR7);
  - a person can dismiss an open tooltip without activating what is beneath it (FR6), and can move a hovering pointer onto it (AR2);
  - `isOpen` decides whether it shows, and `onOpenChange` reports the change (FR7, FR8).
- **PF2 — The web's own way.** A tap as the touch input that opens it by default (FR5), the `tooltip` role and `aria-describedby` (AR1, AR5), `:focus-visible` (FR4), Escape as the way to dismiss (FR6), and `useTooltip`'s returned props (FR12, FR14).

Unsorted: FR1, FR2, FR9, FR10, FR11, FR13, FR15, FR16, ORD1, AR3, AR4, AR6.

### Web platform

<!-- prettier-ignore -->
| Props | Part they reach | Basis or exception |
| --- | --- | --- |
| `anchorRef` (`RefObject<HTMLElement \| null>`) | the caller's own element, used as the trigger | precedent: `Popover.anchorRef`, whose type leaves out `\| null`; follows INV29 |
| Base props, `ref`, and styling sets | none; Tooltip takes none, because the trigger is the caller's | the `tooltip` class is the only way to style the surface |

### Allowed variation

- Supplied content may vary without adding a Tooltip-owned child target.

### Representative states

- The owned anatomy is unchanged across wrapped-trigger and external-anchor
  modes; the trigger remains outside it.

### Transformation and precedence order

- **ORD1 — Open state.** `isOpen`, then the input triggers.

### Performance and resources

- **PR1 — Timers.** A pending show is dropped when triggers are disabled or the
  component unmounts.
- **PR2 — Layer on first show.** The tooltip's layer mounts at its first show,
  by hover, focus, tap, `isOpen`, or `show()`, in the same commit as that
  show, and then stays mounted. A tooltip that has never opened adds no layer,
  so a page with a tooltip on every row mounts none; its description (AR1) is
  in the page from the first render. The layer's code loads at the trigger's
  first intent (`architecture:component-import-boundaries` INV1, INV2). A
  first hover still counts `delay` from its first move and opens when that
  time ends or when the code has loaded, whichever is later. A first focus, a
  first tap or a first open request opens when the code has loaded. If the
  load fails, no tooltip opens, the description stays, and the next intent
  loads again.

## Accessibility contract

- **AR1 — Description.** Before the tooltip first mounts, the trigger's
  `aria-describedby` names a hidden copy of its text rendered with the trigger
  in server and client markup; once mounted, it names the tooltip's content and
  the copy is removed, so the text renders once. A truncation tooltip whose text
  is its element's own content adds no description. A Tooltip on an element child or
  an `anchorRef` target whose string or number `content`, trimmed, equals that
  element's accessible name (its
  `aria-label`, else its text content without hidden text) adds no description either, as
  `component:Button` FR12 does, so the name is not read twice; other content
  still describes the trigger, and a name from `aria-labelledby` still gets the
  description, as in `component:Button` FR12. The Tooltip reads the name when it
  wires its trigger and when its content changes; a name that changes later is
  not compared again, as with FR2's changed-trigger gap. A text-only child keeps its description: its inline span is not a named control. While `show()` pins the
  tooltip (FR9), its shown text stays readable, and FR10 announces it. Apart
  from FR2's changed-trigger and server-markup gaps.
- **AR2 — Content on hover or focus.** The tooltip is hoverable, dismissible,
  and persistent per WCAG 1.4.13 (FR3, FR6), except FR6's other-document gap.
- **AR3 — Focus modality.** Only `:focus-visible` focus opens it (FR4).
- **AR4 — Focus return.** When closing a popover from the keyboard returns
  focus to a trigger that carries a tooltip, the tooltip shows for that focus
  without an error.
- **AR5 — Tooltip pattern.** The record adopts the APG tooltip pattern's parts:
  `role="tooltip"`, the trigger's `aria-describedby`, showing on keyboard focus
  and hiding when focus leaves, Escape dismissal, and showing on hover and
  hiding on leave (FR1–FR4, FR6), with FR6's other-document gap as the exception to Escape dismissal. Hiding when focus leaves, showing on hover,
  and hiding on leave go beyond the required parts `spec:AST-020` FR15 adopts
  and are this record's named exception, kept because they ship.
- **AR6 — A pinned tooltip is a toggletip.** When a button pins the tooltip,
  under `clickTrigger: 'toggle'` or through `show()` and `hide()`, the trigger
  behaves as a named button (FR9) that reports `aria-expanded` (FR10; `component:InfoTip` keeps its own
  `aria-controls` under its record); keyboard and touch users pin and close the
  tooltip without hover (FR9); it is announced once when it pins (FR10); and it
  persists until Escape, a second press, a press outside, or focus leaving (FR9,
  WCAG 1.4.13).

## Design relationships

| Anatomy or state | Design requirement                                                                                                                                                                                                                                                                                                                                                                                   | Representation authority       | Hierarchy role | Component contract |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | -------------- | ------------------ |
| Tooltip surface  | Presents the current painted overlay surface, in the theme's inverted surface color (`--color-background-inverted`, the surface Toast paints) with the page surface color (`--color-background-surface`) as its text. The layer is always a scroll container (`overflow-y: auto`), so `position: sticky` and `scroll(nearest)` timelines inside its content resolve against the layer, not the page. | Current source and public docs | Supporting     | FR1                |
| Tooltip text     | Presents supplied content within the owned surface.                                                                                                                                                                                                                                                                                                                                                  | Current source and public docs | Prominent      | FR1                |

The trigger is caller-owned and outside this anatomy. The current implementation
has no arrow element.

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Tooltip surface": {"target": "tooltip"},
  "Tooltip text": {"inherits": "tooltip"}
}
```

## Family and system relationships

- `family:overlay-dismissal` owns Escape routing and topmost handling.
- `architecture:layer-runtime` owns hosting and positioning.
- `architecture:interaction-modality` owns the focus-visible modality FR4 uses
  and, through INV11, the hover timing source for FR3.
- `architecture:component-theming-surface` owns the `tooltip` target.

## Verification map

| Contract             | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Audit section                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| FR1                  | `Tooltip.test.tsx` role/content suite, "caps the surface at 300px by default", the "keeps the default 300px cap" cases, and "a maxWidth string, read with the CSS parser"; `TooltipMaxWidth.interaction.browser.spec.ts` (Chromium and WebKit), whose `384` and `24rem` rows measure a per-instance cap                                                                                                                                                                                                                                                                                                                              | Rendered surface and supplied content; the default cap; a per-instance cap in pixels and as a CSS length; a number that is not positive and finite, a number without a unit, a unit the parser rejects, a zero length, an overflowing number, a percentage, a keyword and a function each keeping the default cap                                                                                                                    | Removing the surface or content fails existing tooltip role and text assertions. A default cap other than 300 px, a `maxWidth` that does not reach the surface, or a value other than a plain positive length that removes or changes the cap fails.                                                                                                                                                                                                                                                                                                                         | `audit:Tooltip/anatomy`       |
| FR1 scroll container | `TooltipTallContent.a11y.browser.spec.ts` sticky case                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | A tall tooltip whose content starts with a `position: sticky` child, scrolled inside                                                                                                                                                                                                                                                                                                                                                 | The sticky child scrolls away with the content, or pins to the page instead of the tooltip                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | —                             |
| PR2                  | `Tooltip.test.tsx` "Tooltip layer mounts at its first show"; `useTooltip.firstLoad.test.tsx` (the layer code loads at the first intent and answers it)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A hundred closed tooltips; first hover after the delay; first keyboard focus; a hide and a second show                                                                                                                                                                                                                                                                                                                               | A closed tooltip that mounts a layer, a first show that mounts two tooltips or opens late, or a second show that mounts a new layer fails.                                                                                                                                                                                                                                                                                                                                                                                                                                   | —                             |
| FR2–FR8              | `Tooltip.test.tsx`; `useTooltip.test.tsx`; `triggerValueAliases.test.tsx` (`focusTrigger="none"`, and the deprecated `never` and `tap`); `triggerValues.public.test.ts` (the value types)                                                                                                                                                                                                                                                                                                                                                                                                                                            | Hover, focus, tap, Escape, controlled, default open; `auto` judged when focus arrives (roving member, `<summary>`, non-focusable wrapper)                                                                                                                                                                                                                                                                                            | Wrong open or close for an input fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `audit:Tooltip/behavior`      |
| FR3 hover group      | `useTooltip.hoverGroup.test.tsx`; `hoverIntent.test.ts`; `TooltipHoverGroup.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | A mouse moving from an open tooltip's trigger to the next trigger; an entry after every tooltip closed; a trigger that appears under a still pointer; a pinned tooltip; a tooltip that Escape closed and keyboard focus reopened; a tooltip that keyboard focus or `isDefaultOpen` opened, with the pointer resting on its trigger; a hover-opened tooltip that keyboard focus then reached; a trigger removed during the exit guard | A next tooltip that waits `delay` while another is open, an open tooltip left open after the hand-off, a hand-off without a pointer move, a pinned tooltip that the hand-off closes, a tooltip reopened by keyboard focus that a hover elsewhere closes, a keyboard- or `isDefaultOpen`-opened tooltip that starts a hand-off, or a hover-opened tooltip that keyboard focus reached that still hands off (`architecture:interaction-modality`: hover is an enhancement over keyboard paths), or a tooltip left open after its trigger goes away during the exit guard fails | `audit:Tooltip/behavior`      |
| FR4, FR7 reattach    | `useTooltip.test.tsx` detach-and-attach suite; `DropdownMenuTooltip.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | A trigger that detaches while open; keyboard and pointer focus that arrive while detached; a data menu, a compound menu and a bottom sheet: a pointer pick, a keyboard pick, and Escape                                                                                                                                                                                                                                              | A tooltip left open after its trigger detaches, a tooltip after a pointer pick, or none for returned keyboard focus, fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `audit:Tooltip/behavior`      |
| FR7 held closed      | `Tooltip.test.tsx` controlled suite; `useTooltip.test.tsx` controlled suite                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | With `isOpen={false}`, keyboard focus; with `isOpen={true}`, Escape and a pointer leave                                                                                                                                                                                                                                                                                                                                              | A held-closed tooltip that shows on focus, or reports focus other than one `onOpenChange(true)`, fails; Escape on a held-open tooltip that hides it, or a pointer leave that hides it, fails.                                                                                                                                                                                                                                                                                                                                                                                | `audit:Tooltip/behavior`      |
| AR1–AR4              | `Tooltip.a11y.test.tsx`; `Tooltip.a11y.chromium.spec.ts`; `TooltipHoverBridge.a11y.chromium.spec.ts`; `TooltipFocusReturn.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Real-browser hover bridge and focus return                                                                                                                                                                                                                                                                                                                                                                                           | A tooltip that vanishes on the way to it or strands focus fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `audit:Tooltip/accessibility` |
| AR1                  | `TooltipDescription.a11y.browser.spec.ts` (Chromium and WebKit); `Tooltip.ssr.test.tsx`; `Tooltip.test.tsx` renders-once case and "a tooltip that repeats its trigger's name" cases; `CheckboxInput.test.tsx` reason-once case; the `tooltip.trigger.described-by-copy` and `tooltip.trigger.description-from-copy` rows in `Tooltip.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                          | A wrapped Button before and after its first show; an icon tooltip that adds to the name and one that repeats it; a cut Button label; server markup                                                                                                                                                                                                                                                                                   | A description that is missing before the first show, read twice after it, sourced from anything but the hidden copy before the first show, or the tooltip's content after it, or present on the repeat or cut-label path fails.                                                                                                                                                                                                                                                                                                                                              | `audit:Tooltip/accessibility` |
| AR5                  | `Tooltip.a11y.test.tsx`; `Tooltip.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Wrapped, text, anchor, and hook triggers                                                                                                                                                                                                                                                                                                                                                                                             | A lost role, description, keyboard-focus show, or Escape dismissal fails; focus-leave hide, hover show, and leave hide run as advisory rows (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                          | `audit:Tooltip/accessibility` |
| FR5                  | `Tooltip.test.tsx` touch suite; `TouchTrigger.a11y.chromium.spec.ts` finger and pen cases; `useTouchTrigger.test.ts` and `touchTriggerTargets.test.tsx` disabled-control cases; `triggerValueAliases.test.tsx` deprecated `tap`                                                                                                                                                                                                                                                                                                                                                                                                      | Tap open, scroll, second tap, tap outside, a tap on a text field inside the trigger; `touchTrigger` `auto`, `always`, and `none`, and the deprecated `tap`; an action trigger and a trigger that performs no action; a trigger in running text; a disabled control inside a clickable row                                                                                                                                            | A tap that fails to open or close as stated, opens the tooltip on a trigger that performs an action under `auto` or on any tap under `none`, opens or closes it on a tap on a text-entry control inside the trigger, or leaves a disabled control's reason shut fails.                                                                                                                                                                                                                                                                                                       | `audit:Tooltip/behavior`      |
| FR9, FR10, AR6       | `InfoTip.pin.test.tsx`; `TouchTrigger.a11y.chromium.spec.ts` InfoTip pin and mouse cases; `layerDismissalFamilies.test.tsx` pinned Tooltip over a Dialog                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Click, Enter, Space, and tap pin; second press, press outside, focus leaving, and Escape close; pointer leave keeps the pin; a mouse or pen press on a hover preview; a pinning button inside a ClickableCard, an Item row, and a `<label>`                                                                                                                                                                                          | A press that does not pin or close as stated, a pin lost on pointer leave, a hover preview that closes and reopens on a mouse or pen press, a missing or stale `aria-expanded`, a second announcement, or a pinning press that also activates the card, row, or labelled control around the button, fails.                                                                                                                                                                                                                                                                   | `audit:Tooltip/behavior`      |
| FR11                 | `Tooltip.test.tsx` surface-press suite; `FileInputTooltipPress.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | A tooltip inside a clickable container and inside a `<label>`; FileInput compact and dropzone status tooltips, with a click on the empty dropzone as the positive control                                                                                                                                                                                                                                                            | A click on tooltip text that runs the container's click handler, checks or focuses a labelled control, or opens the file picker fails.                                                                                                                                                                                                                                                                                                                                                                                                                                       | —                             |
| FR12                 | `useTooltip.showHide.test.tsx`; `InfoTip.pin.test.tsx` press-on-a-preview cases                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | An app button calls `show()` and `hide()`; Escape, a press outside, and focus leaving close a shown tooltip; a controlled `isOpen`; `show()` while `isEnabled` is false; a `show()` hold begun during a trigger press that ends on the help or away from both                                                                                                                                                                        | A tooltip that `show()` does not open or hold, `hide()` does not close, a close path that leaves it open, a missing `onShow` or `onHide`, a `show()` that overrides a controlled `isOpen`, a disabled tooltip that `show()` opens, or a hold begun during a trigger press that outlives a press ending off the trigger fails                                                                                                                                                                                                                                                 | —                             |
| FR13                 | `Tooltip.test.tsx` focus-a-dialog-returns-after-a-tap suite; `TooltipFocusReturn.a11y.chromium.spec.ts` touch cases; `interactionModality.test.ts` text-entry suite                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | A tap, typing in a dialog's field, then Enter, Escape, Tab, or an arrow key; keys an on-screen keyboard reports as `Unidentified`; read-only, disabled, and `inputmode="none"` fields; date, time, month, and week fields                                                                                                                                                                                                            | Returned focus that opens the tooltip after only text entry since a tap, or stays shut after Tab, Escape, or an arrow key, fails; a key in a field that brings up no keyboard that counts as text entry fails.                                                                                                                                                                                                                                                                                                                                                               | `audit:Tooltip/behavior`      |
| FR14–FR15            | `useTooltip.clickTrigger.test.tsx`: trigger props with and without `clickTrigger: 'toggle'`, client and server render; a click, a keyboard click and a press on a hover preview pin, a second click and Escape close, no `aria-controls`; a span trigger gets the button role, one Tab stop, and Enter and Space, and a native button gets none of them; without the option, server markup carries only the description; `hide()` and a press outside turn `aria-expanded` false; a secondary press pins nothing; a disabled tooltip leaves no button; `Tooltip.stories.tsx` `CustomToggleTrigger` rewritten with no caller `aria-*` | A hover trigger and a click-to-toggle "?" button                                                                                                                                                                                                                                                                                                                                                                                     | `aria-describedby` missing from server markup; `aria-expanded` present without `'toggle'`, or stale after `hide()`, Escape or a press outside; a click that does not toggle; a story that writes `aria-*`                                                                                                                                                                                                                                                                                                                                                                    | `audit:Tooltip/behavior`      |
| FR16                 | Evidence gap: no test proves that a status dot or badge host is one focus stop that passes clicks to its container                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | A status dot and a badge with a tooltip                                                                                                                                                                                                                                                                                                                                                                                              | A host that captures a click, takes a button role, or is not one focus stop fails                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | —                             |
| Theming anatomy map  | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Canonical anatomy and current target                                                                                                                                                                                                                                                                                                                                                                                                 | Missing, extra, prefixed, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | `audit:Tooltip/theming`       |

Read from source, with no focused test yet:

- FR2: a single number child, and restoring a trigger's own existing
  `aria-describedby`.
- FR6: a press that focuses a text-entry trigger reopening it, and Escape in
  another document.
- FR7: `isOpen={true}` suppressing focus hiding.
- FR1: the `tooltip` target, and the absence of an arrow.
- FR4: `focusTrigger="always"`,
  programmatic focus on a text-entry trigger not opening it after a finger or pen pressed that trigger when the last input was a pointer press, pointer focus on a text field
  opening the tooltip, programmatic focus before any input, or after a pointer press onto a trigger that is not a text field, other pointer focus not opening it, and focus leaving the trigger
  hiding it.
- FR8: `hasHoverIndication`.

## Decision log

### DEC-1 — `touchTrigger` decides whether a tap may show the tooltip

**Reference:** `component:Tooltip/DEC-1`
**Decider:** `cixzhang`, `2026-10-31`; amended `2026-11-01`, `2026-11-02`, and `2026-11-03`

`touchTrigger` answers one question: is it safe to consume a tap to show this
content? A tap that shows a tooltip must not come before the tap that performs
the control's action, so one tap does one thing. `auto`, the default, shows
the tooltip on a tap only when the trigger performs no action of its own;
`always` declares that every tap may show it; `none` declares that no tap may. An
`aria-disabled` control, or a label for a disabled control, is not an action,
so its reason opens on a tap. An element that acts only through a role-less
`onClick` is a caller fix: it needs a role.

A toggle answers a different question, so it does not replace
`touchTrigger`. A toggle needs a button under the trigger that the caller did
not add, it adds interactions that are not clearly connected to the trigger,
and it does not solve the touch case. `<Tooltip>` has no public toggle prop. An
app builds a toggle-style trigger from its own button with `useTooltip`'s
`clickTrigger: 'toggle'` and `triggerProps` (DEC-3, FR14, FR15).
`component:InfoTip` builds its button on `show()` and `hide()` directly, keeps
its behavior, and reports its own `aria-expanded` (FR9, FR10).
`component:HoverCard` DEC-1 applies the same `touchTrigger` rule and has no
toggle prop; its toggle-style trigger calls `useHoverCard`'s `show()` and
`hide()`.

Rejected: a separate toggletip component, which would repeat Tooltip's and
HoverCard's previews (`architecture:public-component-api` INV21).

### DEC-2 — A tooltip's maximum width is the caller's

**Reference:** `component:Tooltip/DEC-2`
**Decider:** `nynexman4464`, `2026-12-07`

300 px keeps most tooltips at a readable measure, and is the default. Some
content needs a wider surface: a column heading that must not wrap onto
three lines, or a short formatted value list. Only the caller knows that, and a
child cannot widen its parent, so `maxWidth` sets the surface's cap per
instance. A number is pixels, as Card's and Stack's `maxWidth` are. A string
is used only when it is a plain positive length: an unsigned number with no exponent, then a unit. Any other
value keeps the default cap, so it does not leave a tooltip as wide as the page
or as narrow as its padding.

Rejected: a theme-only width, which changes every tooltip in an app.

Rejected: passing every value through to CSS, as Card and Stack do; the
browser drops a value it rejects, and the tooltip then has no cap.

### DEC-3 — `useTooltip` returns one `triggerProps`; `clickTrigger` says whether a click toggles

**Reference:** `component:Tooltip/DEC-3`
**Decider:** `cixzhang`, `2026-12-04` (a maintainer decision, option A,
amended by her note)

A custom trigger gets its tooltip wiring by spreading one returned object, as
`usePopover`'s `triggerProps` does, so an app writes no tooltip `aria-*`
(`aria-describedby`, `aria-expanded`). Whether a
click toggles the tooltip is a trigger behavior declared beside
`focusTrigger` and `touchTrigger`, and `triggerProps` follows it.

```tsx
import {useTooltip} from '@astryxdesign/core/Tooltip';

function SaveButton() {
  const tip = useTooltip({placement: 'above'});
  return (
    <>
      <button {...tip.triggerProps} type="button">
        Save
      </button>
      {tip.renderTooltip('Saves a draft')}
    </>
  );
}
```

```tsx
import {useTooltip} from '@astryxdesign/core/Tooltip';

function LimitsHelp() {
  const help = useTooltip({clickTrigger: 'toggle'});
  return (
    <>
      <button {...help.triggerProps} type="button" aria-label="About limits">
        ?
      </button>
      {help.renderTooltip('Up to 10 files')}
    </>
  );
}
```

The button's own name stays the caller's (`aria-label` here, or visible
text): naming the control is not tooltip wiring.

`clickTrigger` keeps the input word of its siblings `focusTrigger` and
`touchTrigger`. That is an exception to `architecture:public-component-api`
INV2 and INV3, which name a new input-response option `<thing>Behavior` with
no input word; that record lists it with its known deviations.

Rejected: a second `pinTriggerProps` object (the owner's note); a prop getter
that merges caller props (a new pattern in Core); render-prop children on
`<Tooltip>` with a pin prop (the headless hook would still need hand wiring,
and DEC-1 keeps a toggle off the wrapping component).

### DEC-4 — A host with no action of its own does not capture clicks

**Reference:** `component:Tooltip/DEC-4`
**Decider:** `cixzhang`, `2026-12-04`

A tooltip on a host that does nothing when pressed, such as a status dot or a
badge, gives that host one focus stop for its tooltip and no click behavior,
so a press on it reaches the row or card around it (FR16). Only a host that
is a button pins the tooltip (FR9).

Rejected: a click toggle on every tooltip host, which would take a press away
from the container around a badge.

## Open questions

- **OQ1 — Does `touchTrigger="auto"` also leave the tooltip shut when a tap
  acts on a control around the trigger, such as a truncated label inside a
  link?** (`human-api`) Today `auto` judges the trigger alone.
- **OQ2 — Can a caller let presses pass through a tooltip's surface?**
  (`human-api`) Every tooltip's surface takes pointer input, so a press over an
  open tooltip lands on the surface, not on the content under it. In a narrow
  layout, a bottom toolbar button's tooltip covers the last rows of the list
  above it; placed at the start or end, it covers the toolbar's text field.
  While it is open, the row or field under it cannot be pressed. Open: whether
  every tooltip's surface takes pointer input, or Tooltip takes an opt-in, off
  by default. Under the opt-in, the surface takes none
  (`pointer-events: none`), so presses reach the content under it. The opt-in
  gives up FR11 for that tooltip. Today a click on tooltip text inside a
  FileInput dropzone, a ClickableCard, an Item row, or a `<label>` stays
  inside the surface. It never opens the file picker, activates the
  container, or toggles or focuses the labelled control. Under the opt-in,
  that click reaches whatever the tooltip covers. Its name is open:
  `architecture:public-component-api` INV2 names a prop that chooses how
  a component responds to input `<thing>Behavior`. The tooltip stays hoverable
  by geometry (WCAG 1.4.13): while it is open, a pointer inside its box keeps
  it open. FR3's bridge from the trigger still holds. Escape still closes it
  (FR6), and a tooltip closed with Escape does not open again from the box it
  covered. Its text cannot be selected and nothing in it can be pressed, so it
  suits a label tooltip, not text meant for copying.

## Content boundary

This file does not duplicate consumer usage, examples, layer-system rules,
implementation steps, or system rules. It links to their owners.
