---
schema_version: 3
template_version: 7
kind: component
id: component:NavigationStack
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers:
  [public-api, behavior, accessibility, interaction, motion, navigation]
verified_by:
  [
    packages/lab/src/NavigationStack/NavigationStack.test.tsx,
    packages/lab/src/NavigationStack/__tests__/NavigationStack.interaction.browser.spec.ts,
  ]
modules: []
families: []
design_specs: [design:reduced-motion]
architecture:
  [
    architecture:component-import-boundaries,
    architecture:interaction-modality,
    architecture:react-component-runtime,
  ]
contributing: []
system_specs:
  [
    spec:AST-020/FR1,
    spec:AST-025/FR12,
    spec:AST-086/FR2,
    spec:AST-086/FR6,
    spec:AST-086/FR14,
    spec:AST-094/FR11,
    spec:AST-094/FR20,
    spec:AST-094/FR36,
    spec:AST-013/FR9,
  ]
---

# NavigationStack component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `push`, `pop` and `popToRoot` take `transition: 'cut'`, and the stack takes `pathTransition`. `NavigationStack` takes `retainPopped`. The stack's API adds `evict`, `prepare` and `drop`. `useNavigationScreen` reads a screen's state, and `useNavigationLink` wires a row. `NavigationScreen` takes `scroll`, and `useNavigationScroller` names a content's scroller. `NavigationScreen` takes `isBarHidden`, `titleFocusRef` and `titleContent`; a change takes `focus`; the stack takes `onTransition`. |
| Behavior                | A cut lands in one commit with no motion. A popped screen can stay mounted and come back as it was left. A pressed row can render its screen before the push. A hidden screen never takes input. Content can own its scroller, and a screen can hide the bar.                                                                                                                                                                                                                                               |
| End-user impact         | A screen that opens with the keyboard moves once. A screen people return to keeps its scroll and its draft. A push from a pressed row starts moving at once.                                                                                                                                                                                                                                                                                                                                                |
| Builder impact          | Every behavior is opt-in, per change or per stack; FR13's defaults and FR20 restate released behavior. Retention and preparation key screens by `getKey`.                                                                                                                                                                                                                                                                                                                                                   |
| Compatibility/readiness | The API is additive, and a stack that sets no option behaves as released. Requirement gaps: FR1–FR3, FR5–FR8, FR10–FR13, FR16, AR3, AR5 and PR3.                                                                                                                                                                                                                                                                                                                                                            |
| Review checks           | Reject a hidden screen that a pointer, a wheel, a key or `elementFromPoint` reaches, a retained screen that remounts on its re-push, or an unused option that grows the first load past INV10.                                                                                                                                                                                                                                                                                                              |
| Governing rules         | `spec:AST-094` FR11 and FR20 (the press a scroll takes), FR36 (the back swipe's release), `architecture:component-import-boundaries` INV10, `architecture:react-component-runtime`.                                                                                                                                                                                                                                                                                                                         |

This table is a review projection; the body below is authoritative.

## Intent

NavigationStack is the lab's drill-down navigator for phone layouts,
UINavigationController's counterpart. Its push, pop and back swipe follow
UIKit. This record states three behaviors an app chooses: a change with no
motion, popped screens that stay mounted, and a screen rendered before its
push. It states what a hidden screen must never do, how a screen scrolls and
shows its bar, where focus goes, and what a change reports. Consumer usage
lives in `NavigationStack.doc.mjs`.

## Compatibility and migration

- Released default preserved: `yes`. Every behavior this record adds needs an
  option; FR13's defaults and FR20 state the released stack's behavior, except
  that a pop of several screens returns focus to the control that started the
  path, where the released stack moved it to the title.
- Compatibility class: additive API. Every new prop, option, method and hook is
  new.
- Controlled/uncontrolled behavior: unchanged. The app owns `path`; a cut, a
  re-push and a prepared push change it through `onPathChange` as any change
  does.
- Migration decision: none needed.

## Ownership boundary

**Owns**

- How a change moves: its travel, its dimming and its cut (FR1).
- Which popped or replaced screens stay mounted, and when they leave (FR2, FR3).
- How a hidden screen keeps out of input, paint and the accessibility tree
  (FR4).
- The screen state a screen reads (FR5).
- A screen rendered before its push, and when a press starts or drops it
  (FR6–FR8).
- Which scroller a screen scrolls in, and the box its content gets (FR10).
- Whether a screen draws the bar, and how the bar comes and goes with a change
  (FR11, FR12, FR20).
- Where focus goes after a change (FR9, FR13).
- The first render and a change's reported phases (FR14, FR16).

**Does not own / non-goals**

- What a hidden screen's own work does while hidden — owned by the screen,
  which reads FR5's state.
- Where the path comes from (the URL, the app's state) — owned by the app.
- The browser's own back gesture and a platform-animated history change —
  owned by `spec:AST-094` FR22 and the stack's existing behavior.

## Public concepts

| Concept                     | Closed values or states                        | Meaning                                                                  | Availability by variant/orientation/state           | Default                                                                      | Owner                       | Stability    | Invalid-value behavior                               |
| --------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------- | ------------ | ---------------------------------------------------- |
| `transition`                | `'default'`, `'cut'`                           | How one push, pop or popToRoot moves                                     | Every change                                        | `'default'`                                                                  | `component:NavigationStack` | experimental | An unknown value moves as `'default'`                |
| `pathTransition`            | `'default'`, `'cut'`                           | How a path change the app makes directly moves                           | Every stack; read in the render that changes `path` | `'default'`                                                                  | `component:NavigationStack` | experimental | An unknown value moves as `'default'`                |
| `retainPopped`              | 0–4                                            | How many popped screens stay mounted                                     | Stacks with `getKey`                                | 0                                                                            | `component:NavigationStack` | experimental | Clamped to 0–4; without `getKey`, 0                  |
| Screen state                | `top`, `covered`, `hidden`, `prepared`         | On view, painted but not the top, deeper or retained, or before its push | Every mounted screen, from its first render         | `top`                                                                        | `component:NavigationStack` | experimental | Not applicable                                       |
| `evict(entry)`              | a retained or prepared entry                   | Unmounts that entry's hidden screen                                      | Stacks with `getKey`                                | none                                                                         | `component:NavigationStack` | experimental | An entry with no hidden screen does nothing          |
| `prepare(entry)` / `drop()` | one prepared entry or none                     | Renders an entry's screen before its push, or unmounts it                | Stacks with `getKey`                                | none                                                                         | `component:NavigationStack` | experimental | A key already on the path does nothing               |
| `useNavigationLink(entry)`  | the press props of one push control            | Prepares at the press, drops at a scroll, pushes at the activation       | Inside a screen                                     | none                                                                         | `component:NavigationStack` | experimental | Outside a stack it throws, as the stack's API        |
| `scroll`                    | `'screen'`, `'content'`                        | Whether the stack's scroller or the content's own scrolls the screen     | Every screen; `'content'` is inline-titled          | `'screen'`                                                                   | `component:NavigationStack` | experimental | An unknown value scrolls as `'screen'`               |
| `useNavigationScroller()`   | the content's scroller ref and the bar's inset | Names the scroller the bar's edge effect and FR3's restore read          | Screens with `scroll: 'content'`                    | none                                                                         | `component:NavigationStack` | experimental | Outside such a screen it returns no inset            |
| `isBarHidden`               | `true`, `false`                                | Whether the screen draws the stack's bar or keeps its own header         | Every screen                                        | `false`                                                                      | `component:NavigationStack` | experimental | Not applicable                                       |
| `titleFocusRef`             | a ref to an element in the screen              | The element a change focuses in the title's place                        | Screens with `isBarHidden`                          | none                                                                         | `component:NavigationStack` | experimental | A ref with no element falls back to the hidden title |
| `titleContent`              | any React node                                 | Rich content for the bar's title area; `title` still names the screen    | Every screen                                        | none                                                                         | `component:NavigationStack` | experimental | Not applicable                                       |
| `focus`                     | `'title'`, `'keep'`, an element                | Where focus goes once a change lands                                     | Every change                                        | A push: `'title'`. A pop: the control that pushed the screen, else `'title'` | `component:NavigationStack` | experimental | An unknown value acts as the default                 |
| `onTransition`              | start, settle; swipe begin, cancel, commit     | Reports a change's phases and its cause                                  | Every stack                                         | none                                                                         | `component:NavigationStack` | experimental | Not applicable                                       |

## Behavioral and layout contract

Draft requirements identify their basis so observed code is not mistaken for an
intentional decision. A `current` contract contains no unresolved rows.

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Basis                                                                                                                                                                                                         | Draft review state |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| FR1  | A change made with `transition: 'cut'` MUST land in the commit that changes the path, with no travel, no dimming and no fade. A path change the app makes directly cuts when `pathTransition` is `'cut'` in the render that changes it. Everything else is the change's own: covered screens are inert, focus moves as FR9 says, and the bars and the back button show the new top.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Proposal (DEC-1): a screen that opens with the keyboard, whose rise is its only motion                                                                                                                        | human decision     |
| FR2  | With `retainPopped` above 0, a popped screen MUST stay mounted with its React state and its scroll positions, up to `retainPopped` screens. A screen that leaves the path because the app replaced the top entry at the same depth counts as popped. The least recently popped leaves first. `evict(entry)` unmounts one at once.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Proposal (DEC-2)                                                                                                                                                                                              | human decision     |
| FR3  | A push of a retained screen's key MUST reuse that screen with no remount. It moves as any push, with its state and scroll as they were left.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Proposal (DEC-2)                                                                                                                                                                                              | human decision     |
| FR4  | Only the top screen is on view. Every other screen MUST be `inert`. A screen deeper than the one under the top, retained or prepared MUST NOT paint. No pointer, touch, wheel or key event reaches a deeper, retained or prepared screen, and `elementFromPoint` never returns one, whatever the screens' order in the DOM.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Proposal (DEC-2); the stack's existing covered screens                                                                                                                                                        | human decision     |
| FR5  | `useNavigationScreen()` MUST return, from a screen's first render, its state: `top`, `covered` (painted, but not the top), `hidden` (deeper or retained) or `prepared`. A screen re-renders when its state changes, so only the top one runs document-level work. From a pop's first commit, the revealed screen reads `covered` (`inert`) until the pop settles and the leaving screen unmounts or reads `hidden`, then `top`. The leaving screen reads `covered` (`inert`, out of the accessibility tree) while it is painted over the revealed one. When the pop settles it unmounts, or reads `hidden` if retained. A back swipe changes no state until its release commits the pop, so a swipe the finger reverses keeps its screens as they were.                                                                                                                                                                                                                                                                       | Proposal (DEC-3)                                                                                                                                                                                              | human decision     |
| FR6  | `prepare(entry)` MUST render that entry's screen at transition priority, hidden as FR4 says. A push of the same key then mounts nothing new and starts its motion in its first frame. `drop()` unmounts it. One screen is prepared at a time; a new `prepare` drops the last.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Proposal (DEC-4)                                                                                                                                                                                              | human decision     |
| FR7  | `useNavigationLink(entry)` MUST prepare at the control's first `pointerdown` from any pointer, drop when the browser takes the touch for a scroll (`spec:AST-094` FR20) or the press ends with no activation, and push at the activation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Proposal (DEC-4)                                                                                                                                                                                              | human decision     |
| FR8  | A dropped preparation MUST release everything it mounted, and the stack MUST hold at most one. A press that becomes a scroll costs one screen's render at transition priority, which input interrupts, and its layout (PR1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Proposal (DEC-4)                                                                                                                                                                                              | human decision     |
| FR9  | After any change, re-push or prepared push, focus that was in the stack or detached MUST be on the screen on view, on the control FR13 returns it to, or where the app put it inside that screen. Focus elsewhere on the page stays where it is. No hidden screen keeps focus or takes a key.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | The stack's existing focus rule; proposal (DEC-2, DEC-4)                                                                                                                                                      | human decision     |
| FR10 | A screen with `scroll: 'content'` MUST give its content the card's whole box, a definite height, under the bar; the stack's own scroller does not scroll. The bar's edge effect and FR3's scroll restore read the scroller the content names, and the content reads the bar's inset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Proposal (DEC-5): content that brings its own scroller, such as a windowed list                                                                                                                               | human decision     |
| FR11 | A screen with `isBarHidden` MUST draw no bar; its content starts at the card's top. A push from it brings the pushed screen's bar in with the push, on the push's UIKit spring, and a pop back to it takes the bar out on the pop's. Under reduced motion, the bar cross-fades with the change under every pointer (`design:reduced-motion` DR2, DR3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Proposal (DEC-6): a root screen with its own header, as UIKit's `navigationBarHidden`                                                                                                                         | human decision     |
| FR12 | A screen's `titleContent` MUST render in the bar's title area, with the bar's layout, truncation and motion. `title` still names the screen, Back's label and the title's accessible name.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Proposal (DEC-7): a title that is a menu, such as a scope picker                                                                                                                                              | human decision     |
| FR13 | By default a push MUST move focus to the new top's title. A pop MUST return focus to the control that pushed the popped screen, or to the revealed screen's title if that control is gone (FR9). When one pop removes several screens, such as `popToRoot`, the popped screen is the one directly above the revealed screen, so focus returns to the control on the revealed screen that pushed it. Either moves focus only when it is detached, still in the screen the change left, or on the bar's controls for that screen. A change never takes focus the person moved into the new top screen while it ran. With `focus` set to an element in the new top screen, focus moves there. With `focus: 'keep'`, focus stays if it is in the new top screen; otherwise the default applies. A push that moves focus to an element other than the new top's title, set with `focus` or AR5's `titleFocusRef`, MUST also announce the screen's `title` once (`spec:AST-086` FR6), delivered as `spec:AST-086` FR2 and FR14 say. | The stack's existing focus return; proposal (DEC-7): a tap that opens a screen and focuses its field                                                                                                          | human decision     |
| FR14 | The stack adopts `spec:AST-013` FR9: for a given path, its server markup and its hydrating render are the same, with no capability, input-modality or geometry read during either. A first mount with screens pushed renders them at rest, with no motion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Proposal (DEC-8): a link that opens deep in the stack                                                                                                                                                         | human decision     |
| FR16 | `onTransition` MUST report each change's start and settle, and a back swipe's begin, cancel and commit, each with its cause: the back button, the content swipe, the edge swipe or a path change, whether through the stack's API (`push`, `pop`, `popToRoot` or a `useNavigationLink` activation) or the app setting the path directly. It reports values only and exposes no gesture machinery (`spec:AST-107` DEC-1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Proposal (DEC-10): work deferred until a change settles, and timing to its first frame                                                                                                                        | human decision     |
| FR20 | A screen's content MUST never paint over the bar: each card is its own stacking context, under the bar's, whatever z-index its content sets. Its floor is WCAG 2.2 SC 2.4.11 Focus Not Obscured (Minimum), `spec:AST-020` FR1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Its minimum: `spec:AST-020` FR1, through WCAG 2.2 SC 2.4.11 (content must not hide the focused Back button or title). The rest: documented promise, content scrolls under the bar (`NavigationStack.doc.mjs`) | human decision     |

- FR1 gap: no change can cut; push, pop and popToRoot take no `transition` option, and the stack takes no `pathTransition`.
- FR2, FR3 gap: a popped screen unmounts when its pop ends.
- FR5–FR8 gap: no screen state, `prepare`, `drop` or `useNavigationLink` exists.
- FR10 gap: every screen scrolls in the stack's scroller, whose content box has no definite height.
- FR11 gap: every screen draws the bar. Under reduced motion with a fine pointer, a push or a pop and its bar change at once instead of cross-fading.
- FR12, FR16 gap: no `titleContent` or `onTransition` exists.
- FR13 gap: no `focus` option exists.

### Allowed variation

- **AV1 — how a hidden screen is hidden.** Any technique that meets FR4 and PR1
  and keeps FR2's scroll positions.
- **AV2 — eviction timing.** An evicted screen may unmount in the next commit
  rather than the current one.

### Representative states

| State                                         | Required invariant                                                        | Allowed variation |
| --------------------------------------------- | ------------------------------------------------------------------------- | ----------------- |
| A cut push that the app's tap then focuses in | One commit; the new top has focus; nothing travels (FR1, FR9)             | None              |
| A screen popped, then pushed again            | The same screen instance, scroll and draft as left (FR2, FR3)             | None              |
| A retained screen after the top in the DOM    | Clicks, wheels and `elementFromPoint` reach the top (FR4)                 | AV1               |
| A press on a row that becomes a scroll        | The prepared screen is dropped; the list scrolls (FR7, FR8)               | None              |
| A prepared screen pushed                      | Its motion starts in the first frame; nothing mounts in that commit (FR6) | None              |
| A windowed list as a screen's content         | Its box has a definite height; the veil follows its scroller (FR10)       | None              |
| A root with its own header, pushing a screen  | No bar on the root; the bar arrives with the push (FR11)                  | None              |
| A deep link's first mount                     | Its screens at rest, markup equal to the server's (FR14)                  | None              |

### Transformation and precedence order

- **ORD1 — retention bound.** A pop lands first, then the least recently
  popped screens past `retainPopped` leave (FR2).
- **ORD2 — preparation and push.** A push of a prepared key promotes that
  screen before any other change in its commit (FR6).

### Performance and resources

- **PR1 — hidden screens cost no frames.** A hidden screen does no layout,
  paint or animation work of the stack's; its own work stands down by FR5. A
  prepared screen is the one exception: it stays laid out while hidden, so its
  push does no layout (DEC-14).
- **PR2 — first load.** Each option this record adds costs at most 0.3 KB
  gzip on a page whose stack does not use it
  (`architecture:component-import-boundaries` INV10).
- **PR3 — touch code at first load.** The stack's first load MUST carry only
  the touch code its first render uses, from the shared internal touch modules
  (`architecture:react-component-runtime` INV13).

PR3 gap: the stack imports Core's internal touch entry, whose unused exports
a consumer's bundler keeps.

## Accessibility contract

- **AR1 — hidden is absent.** Every screen other than the top (FR4) MUST be
  absent from the accessibility tree and unreachable by Tab.
- **AR2 — focus follows the change.** A cut, a re-push and a prepared push
  move focus as a push does (FR9).
- **AR3 — one keyboard scroller per screen.** Each screen's scroller MUST
  take keyboard access as `spec:AST-025` FR12 says for a `contentOrViewport`
  viewport. With `scroll: 'screen'`, that is the stack's scroller, named by
  the screen's title. With `scroll: 'content'`, it is the scroller the content
  names (FR10), named by the screen's title unless it has a name of its own.
  The stack adds no other scroller or tab stop.
- **AR4 — restore in both modes.** A covered or retained screen keeps the
  scroll position of the scroller that scrolls it: the stack's, or the one
  the content names (FR3, FR10).
- **AR5 — a hidden bar keeps the title.** A screen with `isBarHidden` keeps
  `title` as its heading for assistive technology, visually hidden. A change
  focuses that heading where it would focus a bar's title, or the element the
  screen names with `titleFocusRef`, such as its own header's first control.
  A push that focuses that element announces `title` once, as FR13 says.
  The stack's region and its name do not change.

AR3, AR5 gap: no screen's content names its scroller, and no screen hides the
bar.

## Design relationships

| Anatomy or state  | Design requirement      | Representation authority | Hierarchy role | Component contract |
| ----------------- | ----------------------- | ------------------------ | -------------- | ------------------ |
| A change's motion | `design:reduced-motion` | prescribed (UIKit)       | supporting     | FR1                |

The component implements design requirements without copying their rationale.

## Family and system relationships

- `spec:AST-094` owns the press model and the back swipe's release; FR7 drops
  a preparation where FR20 hands the touch to a scroll.
- `architecture:component-import-boundaries` owns intent loading and INV10;
  FR7 prepares at the first `pointerdown`, not at INV2's intent, which includes
  hover and focus; PR2 holds INV10.

## Verification map

| Contract | Verification                                                                                                                                                                                                                                                                                                                   | Representative states                                                                                                                                                      | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                         | Audit section                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| FR1      | Unit and browser tests: a cut push and pop land in one commit, with no travel or dimming, and focus a control in the same tap                                                                                                                                                                                                  | Push, pop, popToRoot, and a direct path change with `pathTransition: 'cut'`, under each pointer                                                                            | A travelled, faded or dimmed cut, or a second commit, fails                                                                                                                                                                                                                                                                                                             | `audit:NavigationStack/cut`    |
| FR2, FR3 | Unit tests: a popped screen, and a screen the path replaces at the same depth, keeps its state and scroll and comes back with no remount; eviction order; `evict`                                                                                                                                                              | `retainPopped` 0, 2 and 4                                                                                                                                                  | A remount on re-push, a replaced screen kept at 0 or unmounted above 0, or a wrong eviction, fails                                                                                                                                                                                                                                                                      | `audit:NavigationStack/keep`   |
| FR4      | Browser tests in Chromium and WebKit: a retained and a prepared screen after the top in the DOM; clicks, wheels, keys and `elementFromPoint` reach the top                                                                                                                                                                     | Each hidden state, each DOM order                                                                                                                                          | A hidden screen that takes an event fails                                                                                                                                                                                                                                                                                                                               | `audit:NavigationStack/keep`   |
| FR5      | Unit tests: each state, and a re-render on each change. A browser test: a pop's leaving and revealed screens, from its first commit to its settle; a back swipe the finger reverses                                                                                                                                            | Every state; an animated pop with `retainPopped` 0 and 2; a back swipe the finger reverses                                                                                 | A stale state, a revealed screen that reads `top` before the pop settles, a leaving screen that reads other than `covered` while it is painted, or a screen whose state changes during a back swipe the finger reverses, fails                                                                                                                                          | `audit:NavigationStack/keep`   |
| FR6–FR8  | Unit and browser tests: a prepared push mounts nothing new; a press that becomes a scroll, or that is released off the row, drops; Enter or Space on the row pushes; one prepared screen. A physical iPhone's film of the built press path: the touch to the pressed row's paint, and the lift to the push's first moved frame | Finger, mouse, keyboard; a tap, a scroll, a press released off the row, and Enter and Space on the row; on the phone, a long windowed list whose row pushes a heavy screen | A second mount, a kept drop, a preparation kept after a release off the row, a row that pushes only on a pointer release, two prepared screens, or a film whose first moved frame waits for the push's mount fail                                                                                                                                                       | `audit:NavigationStack/ready`  |
| FR9      | Browser tests: after a pop and a re-push, the screen on view's controls act on its own state, and focus is in it                                                                                                                                                                                                               | Retained and prepared screens                                                                                                                                              | Focus or a key in a hidden screen fails                                                                                                                                                                                                                                                                                                                                 | `audit:NavigationStack/keep`   |
| FR10     | Unit and browser tests: a content scroller fills the box under the bar; the veil and a re-push read its scroll                                                                                                                                                                                                                 | A windowed list; a transcript and composer                                                                                                                                 | A content box with no height, or a veil on the wrong scroller, fails                                                                                                                                                                                                                                                                                                    | `audit:NavigationStack/scroll` |
| FR11     | Unit and browser tests: a bar-hidden root draws no bar; a push brings the bar in on the push's spring, and a pop takes it out                                                                                                                                                                                                  | Push and pop, under each pointer; a bar-hidden root with `titleFocusRef`                                                                                                   | A bar on a hidden screen, or a bar that cuts in, fails                                                                                                                                                                                                                                                                                                                  | `audit:NavigationStack/bar`    |
| FR12     | Unit and browser tests: rich title content in the bar, named by `title`                                                                                                                                                                                                                                                        | A menu as the title                                                                                                                                                        | A title named by its content fails                                                                                                                                                                                                                                                                                                                                      | `audit:NavigationStack/bar`    |
| FR13     | Unit and browser tests: `focus` as an element and as `'keep'`; a pop from the keyboard; a push with `focus` set and a bar-hidden push with `titleFocusRef`, each announcing `title` once, also in a stack inside a modal Dialog                                                                                                | A cut and a push; focus the person moves into the new top during a change; a keyboard push from a row, then a keyboard pop; a popToRoot from two screens deep              | Focus nowhere meaningful, a change that takes back focus the person moved, a pop whose focus is not back on the source row, focus on the root title after a popToRoot while the root's source control is still there, or a push that focuses an element and announces no `title`, announces it twice, or announces it outside an open modal that holds the stack, fails | `audit:NavigationStack/bar`    |
| FR14     | A server-render test against the hydrating render; a first mount with a pushed path                                                                                                                                                                                                                                            | Empty and deep paths                                                                                                                                                       | A hydration mismatch, or a first mount that moves, fails                                                                                                                                                                                                                                                                                                                | `audit:NavigationStack/ssr`    |
| FR16     | Unit tests: each phase and cause, in order                                                                                                                                                                                                                                                                                     | Back button, swipes, a path change through an API `push`, `pop` or `popToRoot`, a `useNavigationLink` activation and the app setting the path directly                     | A missing or misordered event fails                                                                                                                                                                                                                                                                                                                                     | `audit:NavigationStack/events` |
| FR20     | Browser test: content with a high z-index under the bar                                                                                                                                                                                                                                                                        | Push, pop and at rest                                                                                                                                                      | Content painted over the bar fails                                                                                                                                                                                                                                                                                                                                      | `audit:NavigationStack/bar`    |
| AR3      | Browser tests in Chromium and WebKit: each screen's scroller follows `spec:AST-025` FR12, with a tab stop, named by the screen's title or the scroller's own name, only while it scrolls, and the arrow and page keys scroll it                                                                                                | `scroll: 'screen'`; `scroll: 'content'` that fits, that overflows, whose first focusable child is a native button, and whose first focusable child is a text field         | An overflowing scroller with no keyboard path, a fitting scroller with a tab stop, no viewport stop before a text field, a tab stop the stack adds beside it, or an unnamed scroller, fails                                                                                                                                                                             | `audit:NavigationStack/scroll` |
| PR1      | A browser performance trace while screens are hidden: no layout, paint or animation work of the stack's on a hidden screen, but a prepared screen's layout                                                                                                                                                                     | Covered beyond the one under the top, retained and prepared screens                                                                                                        | Layout, paint or an animation on a hidden screen fails, but a prepared screen's layout                                                                                                                                                                                                                                                                                  | `audit:NavigationStack/keep`   |
| PR2      | `pnpm size:pages` with a NavigationStack page, each option on and off                                                                                                                                                                                                                                                          | Each option                                                                                                                                                                | More than 0.3 KB gzip for an unused option fails                                                                                                                                                                                                                                                                                                                        | `audit:NavigationStack/size`   |
| PR3      | A first-load bundle check of a page with only NavigationStack: its static graph carries no touch code its first render leaves unused                                                                                                                                                                                           | Back swipes on and off                                                                                                                                                     | An unused touch internal in the first load fails                                                                                                                                                                                                                                                                                                                        | `audit:NavigationStack/size`   |

## Decision log

### DEC-1 — An app may cut one change

**Reference:** `component:NavigationStack/DEC-1`
**Decider:** pending

A screen that opens with the keyboard has two motions if it also travels.
The app names the change it cuts; every other change keeps UIKit's motion.

### DEC-2 — Popped screens can stay mounted, up to a bound

**Reference:** `component:NavigationStack/DEC-2`
**Decider:** pending

People return to the screens they just left, and a remount loses their
scroll and drafts. A bound of four keeps memory bounded; the default, 0,
keeps the released behavior. A screen that a same-depth change of the top
replaces leaves the path as a popped one does, so retention keeps it too.

Rejected: keeping every popped screen, because memory grows with each one.

### DEC-3 — A screen reads its own state

**Reference:** `component:NavigationStack/DEC-3`
**Decider:** pending

A hidden screen must stop its live work, such as scroll watchers and frame
loops, and only the screen knows that work.

### DEC-4 — A press can render a screen before its push

**Reference:** `component:NavigationStack/DEC-4`
**Decider:** pending

A push that mounts its screen first can drop frames at its start. The press
that leads to it gives time to render the screen, and a scroll drops it.

### DEC-5 — A screen's content can own its scroller

**Reference:** `component:NavigationStack/DEC-5`
**Decider:** pending

Content such as a windowed list or a transcript brings its own scroller.
Inside the stack's scroller it has no definite height, and the bar watches
the wrong scroller.

### DEC-6 — A screen can hide the bar

**Reference:** `component:NavigationStack/DEC-6`
**Decider:** pending

A root screen can bring its own header, such as a scope menu over a search
field. The bar then arrives and leaves with the change that needs it, on
the change's own spring.

### DEC-7 — A screen names its title content and its focus

**Reference:** `component:NavigationStack/DEC-7`
**Decider:** pending

A screen's title can be a control, and a tap can focus a field inside the
gesture. `title` still names the screen, and focus always lands somewhere a
screen reader announces. A screen reader reads only the element that takes
focus, so a push that focuses a control also announces the screen's name, and a
person still hears which screen opened.

### DEC-8 — The first render matches the server's

**Reference:** `component:NavigationStack/DEC-8`
**Decider:** pending

A link can open deep in the stack. It hydrates with no mismatch and lands at
rest.

### DEC-10 — A change's phases are observable

**Reference:** `component:NavigationStack/DEC-10`
**Decider:** pending

An app defers work until a change settles and times the arrival of a
screen.

### DEC-14 — A prepared screen stays laid out while hidden

**Reference:** `component:NavigationStack/DEC-14`
**Decider:** pending

A prepared screen exists to make its push cheap. Laid out while hidden, it
pays its first style and layout during the press, and its push does no layout
in the frame that shows it. The cost moves to layout passes while it is
hidden, bounded by the one prepared screen.

Rejected: keeping retained screens laid out too, because on a phone a kept
retained screen shows no sooner after its commit than a fresh mount.

## Open questions

- **OQ1 — Default bound for `retainPopped`** (`human-api`): whether an app
  that opts in without a number gets 2.

## Content boundary

This file does not duplicate consumer prop tables or examples
(`NavigationStack.doc.mjs`), `spec:AST-094`'s touch rules, or shared theming
rules. It links to their owners.
