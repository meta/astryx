---
schema_version: 3
template_version: 7
kind: component
id: component:Toast
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-30
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Layer/LayerProvider.test.tsx,
    packages/core/src/Layer/toastHost.test.tsx,
    packages/core/src/Layer/toastHost.lateRegistration.test.tsx,
    packages/core/src/Toast/ToastViewport.test.tsx,
    packages/core/src/Toast/ToastViewport.modalHost.test.tsx,
    packages/core/src/Toast/__tests__/ToastViewport.hostMove.interaction.browser.spec.ts,
    packages/core/src/Toast/Toast.mediaFallback.test.tsx,
    packages/core/src/hooks/useAutoMediaMode.test.ts,
    scripts/check-toast-text-contrast.test.mjs,
    packages/core/src/Toast/__tests__/ToastTextContrast.a11y.chromium.spec.ts,
    packages/core/src/Toast/__tests__/ToastSafeArea.a11y.chromium.spec.ts,
    packages/core/src/Toast/__tests__/ToastSwipeScroll.interaction.browser.spec.ts,
    packages/core/src/Toast/__tests__/ToastEmptyViewport.interaction.browser.spec.ts,
    packages/core/src/Toast/__tests__/ToastAudit.a11y.chromium.spec.ts,
    packages/core/src/Toast/useToast.test.tsx,
    packages/core/src/Toast/useToast.deferredViewport.test.tsx,
    packages/core/src/Toast/useToast.plainFallback.test.tsx,
    packages/core/src/Toast/useToast.crossCopy.test.tsx,
    apps/storybook/stories/Toast.stories.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:action-groups]
design_specs: [design:bidirectionality, design:reduced-motion]
architecture:
  [
    architecture:component-theming-surface,
    architecture:layer-runtime,
    architecture:interaction-modality,
  ]
contributing: []
system_specs:
  [
    spec:AST-086,
    spec:AST-003,
    spec:AST-094,
    spec:AST-100,
    spec:AST-059,
    spec:AST-027,
    spec:AST-059/FR6,
  ]
---

# Toast component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public contract         | `useToast()` returning a show function that takes `{body, type ('info' default, 'error'), isAutoHide (true for info, false for error), autoHideDuration (5000), endContent, renderContent, uniqueID, collisionBehavior ('overwrite' default, 'ignore'), onHide}` and returns a dismiss function; `ToastViewport` with `position` (`bottomEnd`), `maxVisible` (5), `inset`, `layerInset`, and `isTopLayer` (true); `Toast`; target `toast` with `type`. |
| Behavior                | A stack of non-modal notification cards at one viewport corner. Each toast is announced once, can auto-hide (pausing while hovered, focused, touched, or the window is blurred), and dismisses by its button, a vertical swipe toward its edge, or code. F6 moves focus into the newest toast.                                                                                                                                                         |
| End-user impact         | Users get brief notices without losing their place; screen-reader users hear each toast once; keyboard users reach toast controls with F6 and land somewhere sensible after dismissing; touch users swipe toasts away.                                                                                                                                                                                                                                 |
| Builder impact          | A theme styles the close button through `toast-close` (FR15).                                                                                                                                                                                                                                                                                                                                                                                          |
| Compatibility/readiness | Records shipped behavior; no public change. Sixteen implementation gaps, listed under Current-state impact.                                                                                                                                                                                                                                                                                                                                            |
| Review checks           | Reject a toast announced more than once per show, a dismissal that drops focus to the body, an auto-hide that runs while the user is reading or interacting, or a swipe as the only way to dismiss.                                                                                                                                                                                                                                                    |
| Governing rules         | `spec:AST-086` FR1; `spec:AST-003` (modal rehosting); `spec:AST-094`; `spec:AST-100`; `spec:AST-059` FR6; `architecture:layer-runtime`; `design:bidirectionality`; `design:reduced-motion`.                                                                                                                                                                                                                                                            |

This table is a review projection; the body below is authoritative.

## Intent

Toast shows brief, non-modal notifications. This record covers the toast card
(`Toast`), the viewport that stacks, hosts, and announces toasts
(`ToastViewport`, which has no consumer doc of its own), and the behavior the
`useToast` show function drives. Consumer usage lives in `Toast.doc.mjs` (the
card) and `useToast.doc.mjs` (the show function).

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: additive; the dismiss button carries `toast-close`
  (FR15). No prop, default, or style change
- Controlled/uncontrolled behavior: toasts live in the viewport's state; the
  show function returns a dismiss function
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **The viewport builds its own top layer and exit.** ToastViewport mounts its
  own top layer and runs its own exit collapse. `architecture:layer-runtime`
  INV14 has a layer use the runtime's top-layer mounting and shared exit copy
  rather than building its own.
- **The swipe decides on net travel.** A swipe dismisses on net travel past a
  distance threshold, or on a fast flick timed by its own average speed, even
  when the finger moves back before release. `spec:AST-094` FR36–FR37 decide
  once at release on projected travel and cancel a release moving back, and
  `spec:AST-100` FR1, FR2, and FR4 take the release velocity from the shared
  tracker.
- **The swipe ignores a mouse.** Only touch and pen drags are recognized; a
  mouse drag does nothing. `spec:AST-094` FR43 attaches gestures to every
  pointer.
- **A swipe settles at theme timing.** After release the commit or snap-back
  is a CSS transition at theme timing rather than starting at the release
  velocity (`spec:AST-094` FR38).
- **A hidden toast's overwrite is announced unseen.** Overwriting, through
  `uniqueID`, a toast hidden by the cap with a plain-text body announces the
  new text while it is not shown, and nothing is announced when it surfaces.
- **Custom content without a control has only the swipe.** A `renderContent`
  toast that renders no control can be dismissed only by a swipe, and an error
  toast does not auto-hide. `spec:AST-094` FR39 keeps every drag action
  reachable without a drag.
- **Some modals supply no outlet.** A modal Lightbox or MobileNav opens
  without supplying an outlet, so toasts stay behind it; `spec:AST-003`
  FR18 rehosts globally hosted layers above every native modal. The plain
  text FR16 shows after a failed load has the same gap: inside those modals,
  and inside an app's own modal `<dialog>`, the fallback text shows outside
  the modal, and its words reach only the page.
- **An older browser keeps the plain text until reload.** In an app whose
  bundler loads chunks as native modules (Vite, Rolldown), an older supported
  browser keeps a module whose download failed until the page reloads, so
  there toasts show as plain text until reload rather than as cards (FR16).
- **esbuild loads the viewport with the page.** esbuild keeps the Toast
  entry's unused `ToastViewport` re-export, so a page that calls `useToast`
  loads the viewport, its cards and the swipe up front and renders the
  viewport before the first toast (FR16).
- **An older copy's viewport can announce a toast again.** An older copy of
  Core whose viewport registers after this copy's own download failed
  announces a waiting toast a second time; older viewports do not read the
  plain fallback's announcement (FR16).
- **A plain-text toast is announced at dispatch, not when shown.** The
  viewport announces a toast whose body is plain text when it is raised rather
  than when it appears, so a toast shown and
  dismissed in the same handler is announced although it never appears, and of
  toasts raised past `maxVisible` in one handler the older, hidden one is
  announced and nothing is announced when it later appears (FR9).
- **The action row does not track a held pointer.** A press that slides across
  the row's sibling actions does not act on the action it lifts on;
  `family:action-groups` has the row use the shared press tracking.
- **Nested viewports can show two landmarks.** An outer and an inner viewport
  that each hold a toast expose two notifications landmarks (FR11).
- **An inset edge opposite the position moves the stack.** A nonzero
  `toast.inset` edge opposite the position, such as `top` for a bottom stack,
  moves the stack to that edge.
- **The viewport sets a page-level z-index.** The viewport carries
  `z-index: 500`; `spec:AST-027` FR1 keeps z-index local only, and FR8 orders
  floating surfaces through the browser top layer.
- **A swiped toast can tint Safari's toolbar.** While other toasts remain, a
  swiped toast's exit can tint iOS Safari's bottom toolbar until the last
  toast leaves. Once the last toast's exit ends, Safari restores the toolbar's
  color about 0.25 s later.

FR4's first-move rule has two accepted tradeoffs, which are not gaps:

- **A slight first move toward the edge keeps the page still.** A touch whose
  first move goes 1 px toward the dismiss edge belongs to the swipe. If it
  then turns away from the edge, the page does not scroll for that touch.
- **A wobbly first move gives the touch to the page.** A swipe whose first
  move is sideways, diagonal, or 1 px away from the edge does not start, and
  that touch scrolls the page instead.

## Ownership boundary

**Owns**

- The card's layout, auto-hide timing, swipe dismissal, and dismiss button
  (FR1–FR5).
- The viewport's placement, stacking, collision handling, announcement, F6
  entry, focus handoff, landmark, and modal rehosting (FR6–FR12).

**Does not own / non-goals**

- Body, end content, and custom content — owned by the caller.
- The dismiss button's control behavior and anatomy — owned by
  `component:Button`. Toast owns its `toast-close` target and its text color
  (FR15).
- The shared announcement channel — owned by `spec:AST-086`; top-layer hosting —
  owned by `architecture:layer-runtime` and `spec:AST-003`.
- The `useToast` hook's module contract — uncontracted; this record covers the
  behavior it drives.

## Public concepts

| Concept            | Closed values or states                          | Meaning                                                    | Availability by variant/orientation/state | Default     | Owner             | Stability | Invalid-value behavior           |
| ------------------ | ------------------------------------------------ | ---------------------------------------------------------- | ----------------------------------------- | ----------- | ----------------- | --------- | -------------------------------- |
| Type               | `info`, `error`                                  | Announcement urgency and card treatment.                   | Every toast.                              | `info`      | `component:Toast` | Stable    | TypeScript rejects other values. |
| Position           | `topEnd`, `topStart`, `bottomEnd`, `bottomStart` | Corner the stack sits in and the edge toasts swipe toward. | Viewport.                                 | `bottomEnd` | `component:Toast` | Stable    | TypeScript rejects other values. |
| Collision behavior | `overwrite`, `ignore`                            | What a toast with an existing `uniqueID` does.             | Toasts with `uniqueID`.                   | `overwrite` | `component:Toast` | Stable    | TypeScript rejects other values. |
| Dismiss reason     | `auto`, `manual`                                 | Reported to `onHide`.                                      | Every dismissal.                          | —           | `component:Toast` | Stable    | Not applicable.                  |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: Toast
cites: [FR2, FR3, FR7, FR8, FR9, FR11, ORD1, AR1, AR3, AR4, FR4]
outcome:
  role: status
  name: unnamed
  reachable: never
  sequential: read-then-actions
parts:
  card: {}
  body: {filled_by: body}
  end content: {filled_by: endContent}
  dismiss: {}
props:
  body: {type: content, required: true, doc: The notice's text.}
  type:
    type: enum[info,error]
    required: true
    doc: Errors interrupt and never auto-hide; useToast's show sets info when unset.
  isAutoHide:
    type: boolean
    required: true
    doc: Auto-hide; on for info, off for error.
  autoHideDuration:
    type: number
    required: true
    doc: Milliseconds; a floor the person's timing may lengthen.
  isExiting:
    type: boolean
    default: false
    doc: 'Whether the toast is leaving: it plays its exit motion and stops responding to swipes. The toast viewport sets it while a toast leaves; set it only when you render Toast yourself.'
  endContent: {type: content, doc: An action; reachable by the NoticeReach axis.}
  onDismiss:
    type: callback(enum[auto,manual])
    required: true
    doc: Callback fired when the toast is dismissed.
  renderContent:
    type: function(named(ToastContentRenderProps:record{body:content,endContent?:content,type:enum[info,error],isAutoHide:boolean,autoHideDuration:number,dismiss:named(ToastDismissFn:callback())})->content)
    class: web
    doc: 'Replaces the content of this toast''s card with your own layout. Astryx keeps the card, its astryx-toast theme target and auto-hide behavior (inside a ToastViewport the viewport announces the toast, over a modal too, and the card itself is not a live region), then hands the renderer the message, endContent, resolved toast settings and a dismiss callback. The custom renderer owns every control in its layout: compose the control you want and call dismiss from it. Astryx does not inject a fallback close into custom content. Per-toast: an app shares one layout by wrapping useToast and passing it on every call, while a toast raised by library code that never passes it renders as an ordinary Astryx toast. The argument is {body, endContent, type, isAutoHide, autoHideDuration, dismiss}, where type is ''info'' | ''error''.'
offers:
  notice-reach:
    - notice-scan
    - notice-landmark
    - notice-more
    - notice-spoken
    - notice-direct
    - notice-focus-order
uses:
  live-region:
    part: card
    bind: {}
  swipe-dismiss:
    part: card
    bind: {}
axes:
  - {label: notice reach, role: notice-reach}
```

### Swipe dismiss module block

The behavior this component composes, in the vocabulary of `architecture:component-contracts`: the ports its contract binds and the host events the module takes. Only this component uses it.

```astryx
module: swipe-dismiss
ports: {}
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Basis                                                                                                                                                                                                                                                                                                                                     |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1  | A card carries `toast` with `type` and shows `body` and, on its first line, `endContent` then a dismiss Button named by `@astryx.toast.dismiss`; long body text wraps below. `renderContent` replaces that layout, receives `body`, `endContent`, `type`, timing, and a `dismiss` function, and gets no injected dismiss control.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR2  | With auto-hide on (the default for `info`, off for `error`), the card dismisses with reason `auto` after `autoHideDuration` ms. The timer pauses while the pointer is over the card, focus is inside it, a touch or pen gesture is active, or the window is blurred, and resumes with the remaining time (at least 1 s). Each pause condition holds the timer on its own: one ending resumes it only when no other still holds, and focus moving between the card's own controls keeps it held. A toast raised while the window is already blurred starts with its timer held.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR3  | The dismiss button, a swipe, a `dismiss` call, or the returned dismiss function dismiss with reason `manual`; `onHide` fires at most once, when the toast is dismissed, even when dismissed twice during its exit or before it shows. A toast replaced through `uniqueID` is not dismissed and reports no `onHide`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR4  | A drag toward the position's block edge, from any pointer (`spec:AST-094` FR43), decides once, at release, per `spec:AST-094` FR36–FR37: projected travel past the commit point dismisses, and a release moving back toward the start cancels. A short drag snaps back; horizontal intent, a second touch, or a gesture starting on an interactive descendant does not dismiss. Native page scrolling continues until touch intent matches the dismiss edge. On a touch screen, the touch's first move decides: toward the dismiss edge, the swipe owns the touch. In the default layout the visible dismiss button stays as a non-gesture alternative; custom content supplies its own. Implementation gaps: the shipped rule dismisses on net travel past a distance threshold or a fast flick timed by its own average speed, even after the finger moves back, and recognizes only touch and pen drags, not a mouse (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR5  | A new card slides in from its edge and fades in; a dismissed card collapses and fades before it unmounts; both slide only along the block axis. A dismissal without a swipe uses theme timing; a swipe's commit and snap-back start at the release velocity (`spec:AST-094` FR38). Under reduced motion the entrance and dismissal are an opacity-only fade of 200 ms or less under every pointer (`design:reduced-motion` DR2), and the card still unmounts. Implementation gap: a swipe's settle is a CSS transition at theme timing (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR6  | The viewport stacks toasts at `position`, newest nearest the configured edge, with an 8 px gap and no extra space at the edge beyond the safe-area gutter it keeps; it spans the inline axis within its inset, honoring start and end insets in either direction. The bottom gutter is 16 px beyond the bottom safe-area inset; on iOS and iPadOS it is 16 px beyond the larger of that inset and 34 px (`16px + max(env(safe-area-inset-bottom), 34px)`), so a toast clears the home indicator even where the page reports no inset; elsewhere, with no inset, it is 16 px under every pointer. The 34 px floor is the iPhone home indicator's height. iOS Safari reports the inset only when a page opts in, so the floor keys on that platform through Core's platform-only iOS gate (`@supports (-webkit-touch-callout: none)`), not on the pointer. Each edge sits at the provider's `layerInset`, and a `toast.inset` edge, when set, replaces it (`spec:AST-059` FR6). A zero on the block edge opposite the position writes nothing. Implementation gap: a nonzero edge opposite the position, such as `top` for a bottom stack, moves the stack to that edge (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR7  | With `maxVisible` of 1 or more, at most that many toasts show; when more are raised, the oldest wait hidden and return as visible toasts leave. `maxVisible={0}` shows every toast.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR8  | A toast whose `uniqueID` matches a toast the viewport holds, whether shown, hidden by the cap, or exiting, replaces it in place under `overwrite` (and is announced again; the card updates in place under the same key, so focus inside it stays on the same control, or moves per FR10 when that control no longer exists), and is dropped unshown and unannounced under `ignore`, even when both are raised before the first renders. Implementation gap: overwriting a toast hidden by the cap with a plain-text body announces it while it is not shown, and nothing is announced when it surfaces (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR9  | Each shown toast has one announcement owner (`spec:AST-086` FR1): the viewport announces it once, when it is shown, `error` assertively and `info` politely, using the toast's text content. A top-layer viewport hosted in an open modal delivers through that modal's containers (`spec:AST-086` FR14); otherwise through the shared channel. A viewport the caller renders in place announces through `useAnnounce`, which delivers through an enclosing modal's containers (`spec:AST-086` FR14). The card never holds a live role. Unrelated renders do not re-announce, and a text change while the toast shows is not announced again (`spec:AST-086` FR11). Implementation gap: the viewport announces a plain-text body at dispatch rather than when the toast appears (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `spec:AST-086`; tests                                                                                                                                                                                                                                                                                                                     |
| FR10 | F6 moves focus to the first control in the newest toast. Focus entering the viewport, by F6, Tab or a click, records where it was. Dismissing a toast that holds focus moves focus to a control in a remaining toast, or back to the remembered element when none remain. When focus reached the viewport by Tab or a click, dismissing the focused toast follows the same handoff: a control in a remaining toast, else the remembered element; with no control in the target toast, F6 leaves focus where it was, and a handoff never drops focus to the page body.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR11 | While a toast is visible the viewport is a `region` landmark named by `@astryx.toast.viewport`, without `aria-modal`; it exposes no landmark when empty, so an empty nested viewport adds none. Implementation gap: nested viewports that each hold a toast expose two landmarks (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR12 | A top-layer viewport moves into the latest open Dialog, modal Drawer, scrim sheet, or modal flow step, following the top of a stack and handing back to the one beneath when it closes, and returns to its place when none remains, keeping each toast, its timer, and focus inside the viewport. It re-enters the top layer in place when a non-modal sheet or a drawer without a scrim opens after it, and stays in place when rendered in place, or when an inline dialog, a sheet without a scrim, or a non-modal flow opens.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `spec:AST-003`; tests                                                                                                                                                                                                                                                                                                                     |
| FR13 | Before Toast measures its painted surface (a server render, a static page), it picks its text side from the theme's resolved inverted surface (`--color-background-inverted`, or `--color-background-error-inverted` for `error`) by the same rule as the measurement. When that surface is not one opaque color `parseColor` reads, or either on-color is not a color it reads (a hex color, `rgb()`/`rgba()`, `black` or `white`), it falls back to the color mode: the dark side in light mode and for `error`, the light side in dark mode.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current source and tests                                                                                                                                                                                                                                                                                                                  |
| FR14 | Once Toast measures its painted card, the text takes the on-color side (`--color-on-dark` or `--color-on-light`) that reads best on the card, and keeps the page's own text only when that reads at least as well as both. A card whose surface a theme makes pale keeps the page's text; a card whose page text reads but an on-color reads better takes the on-color. FR13 picks by the same rule. The top-layer viewport inherits the page's text color, so a card that keeps the page's text never shows the browser's popover `CanvasText`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Current source; `useAutoMediaMode.test.ts` (`pickInvertedSide`); `check-toast-text-contrast.test.mjs`, which holds every first-party theme's info and error card text at WCAG 2.2 AA (SC 1.4.3, 4.5:1) in both modes; `ToastTextContrast.a11y.chromium.spec.ts`, which measures the rendered error card in the default top-layer viewport |
| FR15 | The dismiss button carries `toast-close` and draws in the card's text color, the color the card's body inherits, so a theme styles the close button apart from other buttons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and `themeIndicatorSeams.test.tsx`                                                                                                                                                                                                                                                                                         |
| FR16 | The viewport, its cards and the swipe load with the first toast, or once the page has loaded and the browser is idle, whichever comes first (`architecture:component-import-boundaries` INV1). Before that the page holds no viewport, so no landmark and no box, as FR11 says for an empty viewport. A toast shown before the viewport connects waits and shows once it connects. A failed load is not kept: the next toast, a retry 1 s and 4 s later, or the network coming back loads the viewport again, and the waiting toasts show with it. While the viewport has not loaded after a failed load, each waiting toast's body shows as plain text in the top layer at the bottom of the page, or inside the latest open modal FR12 names, with no live role, and is announced once as FR9 announces a toast (an error assertively); it hides when its time ends or its dismiss runs, and leaves when the viewport loads, which then shows it without announcing it again (except an older copy's viewport that registers after a failed download, which announces it a second time; see Current-state impact). Implementation gaps: in an app whose bundler loads chunks as native modules (Vite, Rolldown), an older supported browser keeps a module whose download failed until the page reloads, so there toasts stay in that plain form until reload, while a newer browser fetches the viewport again on the next toast, as a bundler that loads chunks by script tag (webpack, Turbopack) does; inside a modal that supplies no outlet (a modal Lightbox, MobileNav, or an app's own modal `<dialog>`), the plain text shows outside the modal and its words reach only the page; and a bundler that keeps the Toast entry's unused `ToastViewport` re-export (esbuild) loads the viewport with the page, so it renders before the first toast (Current-state impact). | Owner, 2026-12-09: a layer that is not immediately visible may load later                                                                                                                                                                                                                                                                 |

### Allowed variation

- **AV1 — Content.** Body, end content, and custom content vary.
- **AV2 — Theme styling.** Themes restyle `toast` per type.

### Representative states

| State                   | Required invariant                               | Allowed variation |
| ----------------------- | ------------------------------------------------ | ----------------- |
| Info, auto-hide         | Polite announcement once; timer pauses on hover. | Duration.         |
| Error                   | Assertive announcement once.                     | —                 |
| Overwrite by uniqueID   | Replaced in place; announced again.              | —                 |
| Six toasts, default cap | Oldest waits hidden; five visible.               | Cap.              |
| Over an open Dialog     | Viewport inside the dialog's top layer.          | —                 |

### Transformation and precedence order

- **ORD1 — Collision.** `ignore` drops a matching toast before announcement;
  `overwrite` replaces it, then announces.

### Performance and resources

- **PR1 — Cleanup.** Timers, window listeners, and native touch listeners are
  removed when a toast unmounts.

## Accessibility contract

- **AR1 — One announcement.** FR9 (with the gap under Current-state impact).
- **AR2 — Keyboard reach.** FR10.
- **AR3 — Timing.** FR2 pauses auto-hide while the user reads or interacts.
- **AR4 — Gesture alternative.** In the default layout FR4 keeps a button for
  every swipe dismissal; custom content supplies its own non-drag dismissal,
  apart from the control-free custom content gap (Current-state impact).

## Design relationships

| Anatomy or state | Design requirement                       | Representation authority       | Hierarchy role | Component contract |
| ---------------- | ---------------------------------------- | ------------------------------ | -------------- | ------------------ |
| Body             | Message text that wraps.                 | Current source and public docs | Prominent      | FR1                |
| End content      | Caller controls on the first line.       | Caller content                 | Supporting     | FR1                |
| Dismiss button   | Small ghost icon button at the line end. | `component:Button`             | Supporting     | FR1, FR3           |

No anatomy-theming map is recorded: the card carries `toast`, but
`Toast.doc.mjs` names only the card's contents (Body, End content, Dismiss
button), so no anatomy part can own the `toast` target.

## Family and system relationships

- `spec:AST-086` owns the announcement channel and the one-owner rule.
- `family:action-groups` covers Toast's action row when it holds two or more
  sibling actions; the row adopts that family's held-pointer tracking.
- `spec:AST-003` and `architecture:layer-runtime` own top-layer hosting above
  native modals.
- `design:bidirectionality` keeps block-axis swipes and inline insets correct in
  right-to-left.

## Verification map

| Contract      | Verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Representative states                                                                                                                                                | Mutation or failure expectation                                                                                                                                                               | Audit section               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| FR1, FR3      | `ToastViewport.test.tsx` layout, theme-target, custom content, and onHide tests; `Layer/toastHost.test.tsx` and `toastHost.lateRegistration.test.tsx` toasts dismissed or replaced before they show; on an audit pull request, `ToastAudit.a11y.chromium.spec.ts` each card's `toast` target and `type`, body text and dismiss name                                                                                                                                                                                                                                                                                                                        | Default, custom content, double dismiss, a dismissal before the toast shows, info and error cards                                                                    | Dropped controls, a card without the `toast` target and its `type`, or a repeated `onHide` fails.                                                                                             | `audit:Toast/behavior`      |
| FR2           | `ToastViewport.test.tsx` blur-pause, pause-source, one-second-floor and raised-while-blurred tests                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Window blur, toast raised while blurred, new toast during pause, overlapping pointer/focus/window holds, focus moving inside, a hold ending under 1 s                | A timer running while paused, resuming while another hold remains, or resuming with less than 1 s left, fails.                                                                                | `audit:Toast/behavior`      |
| FR4, FR5      | `ToastViewport.test.tsx` gesture and motion tests; `ToastSwipeScroll.interaction.browser.spec.ts` first move toward and away from the edge, slow and quick, from three offsets; `ToastDismissWhileOpening.interaction.browser.spec.ts` dismissal as the row mounts, as its entrance starts and one frame after, with and without reduced motion                                                                                                                                                                                                                                                                                                            | Pen and touch thresholds, short drag, horizontal intent, second touch, interactive descendant, RTL                                                                   | A dismissal from a rejected gesture, a lost snap-back, or off-axis drift fails.                                                                                                               | `audit:Toast/behavior`      |
| FR6–FR8       | `ToastViewport.test.tsx` placement, cap (five of six by default, one, and every toast at `maxVisible={0}`), and uniqueID tests, and the zero-inset cases (a zero on each edge replaces the provider's value on its own edge; a zero opposite the position writes nothing); `Layer/LayerProvider.test.tsx` inset tests; `ToastSafeArea.a11y.chromium.spec.ts` bottom gutter, under a finger and a mouse, with insets of 0, 34 and 48 px; `ToastViewport.test.tsx` iOS-floor case; on an audit pull request, `ToastAudit.a11y.chromium.spec.ts` the bottom-end stack's gap, gutter and inline side                                                           | Each position, cap 1 and an explicit cap, overwrite, ignore, six toasts under the default cap, `maxVisible={0}`                                                      | Wrong order, cap, or collision, or a bottom gap other than 16 px beyond the inset, or beyond the larger of the inset and 34 px on iOS and iPadOS, or a 34 px floor keyed on a pointer, fails. | `audit:Toast/layout`        |
| FR9–FR11      | `ToastViewport.test.tsx` announcement, F6, focus, landmark and empty-viewport tests; `ToastEmptyViewport.interaction.browser.spec.ts` no box once the last toast leaves; on an audit pull request, `ToastAudit.a11y.chromium.spec.ts` no live region with the card's words, one Notifications landmark, F6 entry with a painted ring, and the focus handoff with no landmark left after the last dismissal                                                                                                                                                                                                                                                 | Info, error, StrictMode, nested viewports                                                                                                                            | A repeated or wrong-urgency announcement, or focus to the body after F6 entry, fails.                                                                                                         | `audit:Toast/accessibility` |
| FR2, FR8–FR10 | `ToastViewport.test.tsx` "keeps focus on a control inside a toast that an overwrite updates", "hands focus off when an overwrite removes the focused control", "updates a settled toast in place when an overwrite replaces it through uniqueID", "announces an overwrite once, through the viewport only", "auto-hides a control-free replacement after the update removes the focused control"                                                                                                                                                                                                                                                           | Overwrite with focus inside; overwrite that removes the focused control                                                                                              | A remounted card, or focus dropping to the page body, fails.                                                                                                                                  | `audit:Toast/accessibility` |
| FR10          | `ToastViewport.test.tsx` "restores focus after a toast reached with Tab rather than F6 is dismissed", "restores the remembered element when only a control-free toast remains"                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Tab- or click-reached toast dismissed; a control-free toast remaining                                                                                                | Focus dropping to the page body after a dismissal fails.                                                                                                                                      | `audit:Toast/accessibility` |
| FR12          | `ToastViewport.modalHost.test.tsx`; `ToastViewport.hostMove.interaction.browser.spec.ts` (Chromium)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Dialog, nested dialogs, modal and scrimless drawers, sheets and sheet stacks, modal flows; a toast still collapsing when the viewport moves into or out of an outlet | A lost toast, timer, or focus, or the wrong outlet, fails. A toast that keeps a row, the landmark or an F6 target after its collapse ends, across an outlet move, fails.                      | `audit:Toast/layering`      |
| FR13          | `Toast.mediaFallback.test.tsx` server renders                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Light and dark inverted surfaces in each mode; a gothic-like light surface in light mode; an `oklch()` surface                                                       | A light surface given white text, or a dark one given dark text, before measurement fails.                                                                                                    | `audit:Toast/behavior`      |
| FR14          | `useAutoMediaMode.test.ts` `pickInvertedSide` cases; `check-toast-text-contrast.test.mjs`; `ToastTextContrast.a11y.chromium.spec.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Info and error cards in every first-party theme, light and dark; a pale surface; an unreadable page text                                                             | A card whose text reads under 4.5:1, or a pale card that loses the page's text, fails.                                                                                                        | `audit:Toast/behavior`      |
| FR16          | `useToast.deferredViewport.test.tsx` idle load, fallback root, and failed-load retry; `useToast.plainFallback.test.tsx` plain toasts with no live role announced once through the shared announcer (an error assertively) or inside an open modal through its region, dismiss and auto-hide, and one announcement when the viewport loads later; `useToast.crossCopy.test.tsx` one toast shown once across two copies of Core on one React, a released copy included, also when that copy's viewport registers after a failed load, and across two Reacts on one page; `Layer/toastHost.lateRegistration.test.tsx` a toast added before the viewport loads | A toast before the viewport loads, with and without a LayerProvider; the idle preload; the viewport chunk's download failing once                                    | A toast lost or silent while the viewport loads or after it fails to load, a load not asked again after a failure, or a viewport on the page before the first toast or the preload, fails.    | `audit:Toast/behavior`      |

Read from source, with no focused test yet:

- FR2: pausing while a touch gesture is active.
- FR4: a mouse drag dismissing, and a release moving back cancelling; the
  gesture tests assert today's touch-and-pen-only, net-travel rule.
- FR5: a swipe's settle starting at the release velocity; the motion tests
  assert the reduced-motion fade's 200 ms opacity transition and the row's
  collapse after it.
- FR9: delivery through an open modal's containers by a top-layer viewport
  hosted in that modal; the modal-host test covers an in-place viewport
  inside a Dialog, and the announcement tests read the shared channel.

## Decision log

### DEC-3 — The swipe holds its touch with the one-way touch hold

**Reference:** `component:Toast/DEC-3`
**Decider:** `cixzhang`, pending

The swipe holds a finger's touch with the gestures module's one-way touch
hold on its own card (`spec:AST-094` FR19, FR15), not with the gesture host
and arena, which cost about 24 KB gzip on every page that can show a toast.
The hold costs about 3 KB and shares the pan's first-move rule and the host's
rule for when the browser takes a touch. The swipe's own drawing stays in
Toast, over `architecture:react-component-runtime` INV19's 300 lines.

Rejected: a Toast-only copy of the touch rules; an arena participant.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables, examples, the announcement
channel, or layer-hosting rules. It links to their owners.
