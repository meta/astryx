---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-150
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
phase: proposed
owners: [imdreamrunner]
affects_architecture:
  [
    architecture:public-component-api,
    architecture:react-component-runtime,
    architecture:component-import-boundaries,
  ]
affects_families: []
affects_contributing: []
affects_consumer_docs: [LoadingProvider, Spinner]
---

# Replaceable loading components system spec

<!-- path-applicability:v1 -->

```json
{
  "paths": [
    "packages/core/src/Spinner/**",
    "packages/core/src/Popover/lazyPopoverBottomSheet.ts",
    "packages/core/src/DropdownMenu/lazyMenuBottomSheet.ts",
    "packages/core/src/ContextMenu/**",
    "packages/core/src/Selector/SelectorBottomSheet.tsx",
    "packages/core/src/DateRangeInput/DateRangeSheet.tsx",
    "packages/core/src/DateRangeInput/DateRangeCalendar.tsx",
    "packages/core/src/MobileNav/**",
    "packages/core/src/Popover/Popover.tsx",
    "packages/core/src/DropdownMenu/DropdownMenu.tsx",
    "packages/core/src/Tokenizer/Tokenizer.tsx",
    "packages/core/src/PowerSearch/PowerSearch.tsx",
    "packages/core/src/AppShell/**",
    "packages/core/src/CodeBlock/**",
    "packages/core/src/Chat/ChatComposerDrawer.tsx",
    "packages/core/src/Chat/ChatToolCalls.tsx",
    "packages/core/src/HoverCard/useHoverCard.tsx",
    "packages/core/src/Tooltip/useTooltip.tsx",
    "packages/core/src/ComplexSelector/ComplexSelector.tsx",
    "packages/core/src/TopNav/TopNavMegaMenu.tsx",
    "packages/core/src/SideNav/SideNavItem.tsx",
    "packages/core/src/Stepper/Step.tsx",
    "packages/core/src/Button/Button.tsx",
    "packages/core/src/CheckboxInput/CheckboxInput.tsx",
    "packages/core/src/CheckboxList/CheckboxList.tsx",
    "packages/core/src/DateInput/DateInput.tsx",
    "packages/core/src/DateRangeInput/DateRangeInput.tsx",
    "packages/core/src/DateTimeInput/DateTimeInput.tsx",
    "packages/core/src/FileInput/FileInput.tsx",
    "packages/core/src/MultiSelector/MultiSelector.tsx",
    "packages/core/src/NumberInput/NumberInput.tsx",
    "packages/core/src/Pagination/Pagination.tsx",
    "packages/core/src/Selector/Selector.tsx",
    "packages/core/src/Switch/Switch.tsx",
    "packages/core/src/TextArea/TextArea.tsx",
    "packages/core/src/TextInput/TextInput.tsx",
    "packages/core/src/TimeInput/TimeInput.tsx",
    "packages/core/src/TransferList/TransferListSelector.tsx",
    "packages/core/src/DropdownMenu/DropdownMenuSubMenu.tsx",
    "packages/core/src/DropdownMenu/useMenuDrillIn.tsx",
    "packages/core/src/utils/lazySurface.ts",
    "packages/core/src/Markdown/**",
    "packages/core/src/Dialog/**",
    "packages/core/src/Drawer/**",
    "packages/core/src/BottomSheet/**",
    "packages/core/src/Collapsible/**",
    "packages/core/src/Typeahead/Typeahead.tsx",
    "packages/core/src/Typeahead/BaseTypeahead.tsx",
    "packages/core/src/CommandPalette/CommandPaletteInput.tsx",
    "packages/core/src/Chat/ChatMessageList.tsx",
    "packages/core/src/Thumbnail/Thumbnail.tsx",
    "packages/core/src/Tokenizer/TokenizerBottomSheet.tsx",
    "packages/core/src/DateInput/NativeDateField.tsx",
    "packages/core/src/DateInput/TouchDateField.tsx",
    "packages/core/src/DateTimeInput/TouchDateTimeField.tsx",
    "packages/core/src/TimeInput/TouchTimeField.tsx",
    "packages/core/src/ToggleButton/ToggleButton.tsx",
    "packages/core/src/CheckboxList/CheckboxListItem.tsx",
    "packages/core/src/Timestamp/Timestamp.tsx",
    "packages/core/src/ProgressBar/ProgressBar.tsx",
    "packages/core/src/Item/Item.tsx",
    "packages/core/src/Text/TruncationTooltip.tsx",
    "packages/core/src/Text/cutTextOnKeyboardFocus.tsx",
    "packages/core/src/Toast/useToast.tsx"
  ]
}
```

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

An app replaces the two components that Astryx renders where it waits, the
way `LinkProvider` replaces the link component. One component stands in for
React's `Suspense` at Astryx's own boundaries that hold back content. The
other is an invisible marker that Astryx renders while a component waits for
content or for an action. An app that measures how long people wait, such as
one that traces interactions, supplies components that record those waits.
Because Astryx renders them inside the component that waits, they read that
component's React context, also in a portal. Astryx calls no tracing or
analytics system, and an app with no provider sees no change.

```tsx
<LoadingProvider suspense={TracedSuspense} pending={TracedPending}>
  <App />
</LoadingProvider>
```

## Non-goals

- What an app's components do with a wait: the traces, holds, metrics or logs
  they record.
- A slot that wraps a surface's content in an app's own context. React context
  already reaches content that a portal or the top layer renders (FR8).
- Waits inside an app's own components. The app renders its own components
  there.
- Lab components, such as Schedule. A Lab component that ships a boundary or a
  wait takes this record's components when its own record says so.
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Internal modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI
  job/workflow topology belong in architecture or implementation unless callers
  or interoperating systems intentionally depend on that exact mechanism as a
  public protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Requirements

### The provider

- **FR1 — A provider supplies the loading components of its subtree.**
  `LoadingProvider` takes `suspense`, `pending` and `children`, and renders its
  children and no element of its own. `suspense` is a
  `ComponentType<LoadingSuspenseProps>` (FR6), and `pending` is a
  `ComponentType<LoadingPendingProps>` (FR8). `LoadingProvider` is a client
  component, as `LinkProvider` is. `LoadingProvider`, `LoadingProviderProps`,
  `LoadingSuspenseProps` and `LoadingPendingProps` are stable exports of
  `@astryxdesign/core` (DEC-2).
- **FR2 — The nearest provider wins, prop by prop.** A component reads each of
  the two props from the nearest provider around it that sets that prop. A
  provider that omits a prop leaves the value of the providers around it in
  place. A provider that sets a prop to `null` restores Astryx's default below
  it: React's `Suspense` for `suspense`, and no marker for `pending`. So a
  region that refreshes in the background, wrapped in
  `<LoadingProvider pending={null}>`, renders no marker.
- **FR3 — Without a provider, nothing changes.** Under no provider, or under
  providers that set neither prop, Astryx renders React's `Suspense` where FR7
  names a boundary and renders no marker. Every component renders the same DOM,
  and as many times, as without this record.
- **FR4 — One provider serves the copies of Core that share its protocol.** A
  component reads the provider from every copy of `@astryxdesign/core` that
  renders on the same React and shares the loading context's protocol version
  (`spec:AST-110` FR3), such as a component copied into the app's own source.
  FR4 limit: a copy on another protocol version reads no provider of this copy.
- **FR5 — The server renders what the browser renders.** On the server, Astryx
  renders the provider's `suspense` and `pending` components where it renders
  them in the browser, so the server and client markup match with a provider
  and without one.

### Boundaries that hold back content

- **FR6 — The app's `suspense` component stands in for Astryx's boundary.**
  Where FR7 names a boundary, Astryx renders the provider's `suspense` component
  in place of React's `Suspense`, with the props `{name, fallback, children}`:
  the boundary's own `fallback` and `children`, and `name`, the Astryx component
  that renders the boundary: `'Popover'`, `'DropdownMenu'`, `'ContextMenu'`,
  `'Tokenizer'`, `'PowerSearch'`, `'Markdown'` or `'Table'`. The boundary's own
  error handling stays around that component, so a failed load still shows its
  fallback. FR6 limit: a `suspense` component that renders no Suspense boundary
  of its own lets a suspension reach the nearest boundary above it.
- **FR7 — Astryx's boundaries that hold back content.** These are the boundaries
  around the bottom sheets that Popover, DropdownMenu, ContextMenu, Tokenizer
  and PowerSearch load on demand; the boundary around the action list of the
  DropdownMenu and ContextMenu sheet; the boundary around each Markdown plugin
  renderer; and the placeholder boundary inside each Table body cell
  (`module:Table/useTableCellPlaceholder` FR2, `component:Table` FR27). A
  boundary whose wait holds back only a hint or a gesture keeps React's
  `Suspense`: Timestamp's hover card, ProgressBar's mark tooltips and Item's
  swipe layer.

### Markers of a wait

- **FR8 — The app's `pending` component marks a wait.** Astryx mounts the
  provider's `pending` component when a wait in FR9 or FR10 starts and
  unmounts it when the wait ends, with the props `{name, reason}`. `name` is a
  string that names the Astryx component that waits, such as `'Spinner'`.
  `reason` is `'action'` while a component's own `clickAction` or
  `changeAction` is pending, and `'content'` for any other wait. Astryx renders
  the marker inside the component that waits, so it reads that component's
  React context, also when a portal or the top layer renders the component.
  Astryx adds no element for the marker; whatever the `pending` component
  renders appears inside the component that waits.
- **FR9 — A Spinner marks a wait while it shows one.** A standalone Spinner
  renders the marker while it is mounted, unless it takes `isBackground`, which
  marks a wait that holds back nothing, such as a background refresh. A Spinner
  that another Astryx component renders marks a wait only while that component
  waits, and marks nothing while the component keeps it mounted but idle, as
  Tokenizer keeps its search Spinner beside its tokens. These Spinners mark a
  wait in this way: Button's busy indicator, the busy indicators of the fields
  and controls that take `isLoading`, `clickAction` or `changeAction`, the
  loaders of Typeahead, Tokenizer and CommandPalette, Chat's loading indicators,
  Thumbnail's upload overlay and the caret of a DropdownMenu submenu with
  `hasSpinner`. A Button whose ring appears after a delay marks the wait from
  the start of the wait, not from when the ring appears.
- **FR10 — A surface that waits for its code marks the wait.** The surfaces
  that render nothing until their code has loaded mark the wait from the
  moment a person opens them until they render, with `reason: 'content'`: the
  bottom sheet of Selector and MultiSelector, DateRangeInput's sheet and
  calendar, ContextMenu's menu and MobileNav's drawer. A hint or an
  announcement that waits for its code marks nothing: Tooltip, the full text of
  cut or truncated text, and Toast's viewport.
- **FR11 — Hidden content marks no wait.** Content that an Astryx component
  keeps mounted while it hides it renders no marker, from the moment the
  component starts to hide it until it shows it again. Hidden content is content
  the component keeps closed, collapsed, drilled past or out of its layout;
  content the person still sees, such as a covered BottomSheet that recedes
  behind the top sheet, is not hidden. Such content includes: a closed Dialog,
  Drawer or BottomSheet, modal or not; the closed navigation drawer of AppShell
  and MobileNav; a closed Popover and every surface built on its layer, such as
  ComplexSelector's popup, TopNavMegaMenu and SideNavItem's flyout; a HoverCard
  or Tooltip after its first show; a closed DropdownMenu or ContextMenu menu,
  its submenus, and its parent rows while a submenu is drilled in; the collapsed
  content of Collapsible, CodeBlock, ChatComposerDrawer and ChatToolCalls
  groups; a Step's content in a compact Stepper; and AppShell's hidden regions
  on a React version without Activity. FR11 limit: content that React hides, as
  Suspense does when it shows its fallback again and as Activity does in
  `hidden` mode, keeps its markers in the hidden tree; React runs their layout
  effect cleanups when it hides them.

### Cost

- **FR12 — The loading components cost a page little without a provider.** A
  component reads the loading context and renders nothing more. A page that
  renders Astryx components and no `LoadingProvider` grows by no more than
  `architecture:component-import-boundaries` INV10 allows an unused optional
  feature, 0.3 KB gzip of first-load JavaScript, on INV10's four reference
  pages and on a page that renders Dialog and Spinner.

### Platform support

- Supported feature/engine floor: the repository's supported engines and React
  versions; no new DOM or CSS feature. Activity applies on React 19.2 and
  later.
- Unsupported behavior: none.
- Browser evidence: jsdom cases for the provider, the boundaries and the
  markers; a real browser for content in the top layer and a portal; server
  rendering plus hydration; the reference-page size report for FR12.

## Current-state impact

- `architecture:public-component-api`: `LoadingProvider`, its props type, the
  props types of the two components and Spinner's `isBackground` prop join the
  public API. Astryx adds no data attribute.
- `architecture:react-component-runtime`: Astryx adds no Effect for this
  record. It renders the app's components; their effects are the app's.
- `architecture:component-import-boundaries`: FR12 sits inside INV10's budget,
  and the lazy-surface boundary keeps INV6's error handling around the app's
  `suspense` component (FR6). FR10 adds no load: each surface loads at the
  moment INV1 and INV2 already name.
- One internal, unexported module holds the loading context:
  `packages/core/src/LoadingProvider/LoadingContext.ts`, beside the public
  `LoadingProvider/LoadingProvider.tsx`, as `Link/LinkContext.ts` sits beside
  `LinkProvider`. This record defines it under
  `architecture:knowledge-contracts` DEC-22. It is base code
  (`architecture:component-import-boundaries`) and holds no Effect. Its
  exports are `LoadingContext`, a shared context (`spec:AST-110` FR3) that
  `LoadingProvider` sets; `useLoadingSuspense`, which returns the component a
  boundary renders (FR6); `usePendingMarker`, which returns the `pending`
  component and the `reason` of its subtree, or `null` under no provider or in
  hidden content (FR8, FR11); and `LoadingScope`, which marks a subtree hidden
  or its waits as an action.

  ```tsx
  // a boundary (FR6, FR7)
  const Boundary = useLoadingSuspense();
  const sheetBoundary = (
    <Boundary name="DropdownMenu" fallback={fallback}>
      {sheet}
    </Boundary>
  );

  // Spinner (FR8, FR9)
  const marker = usePendingMarker();
  const markerElement = marker != null && !isBackground && (
    <marker.Pending name="Spinner" reason={marker.reason} />
  );

  // content a component hides (FR11), and the Spinner of a pending action (FR8)
  const hidden = <LoadingScope isHidden={!isOpen}>{children}</LoadingScope>;
  const action = <LoadingScope reason="action">{spinner}</LoadingScope>;
  ```

  Spinner, the boundaries in FR7, the surfaces in FR10, the components in
  FR11 and the components that run a `clickAction` or `changeAction` import
  it. One module keeps FR2's nesting, FR8's reason and FR11's hidden state in
  one context. `Link/LinkContext.ts` holds only a link component, and
  `utils/sharedContext` is the generic primitive this module uses; no existing
  context marks an arbitrary subtree hidden; `TopNav/TopNavMobileContentContext`
  tells only the mobile drawer's nav content that AppShell hides it.

- `component:Spinner` links FR9. `component:Popover`, `component:DropdownMenu`,
  `component:ContextMenu`, `component:Tokenizer`, `component:PowerSearch`,
  `component:Markdown` and `module:Table/useTableCellPlaceholder` link FR7.
  `component:Selector`, `component:MultiSelector`, `component:DateRangeInput`,
  `component:ContextMenu` and `component:MobileNav` link FR10.
  `component:Dialog`, `component:Drawer`, `component:BottomSheet`,
  `component:AppShell`, `component:MobileNav`, `component:Popover`,
  `component:DropdownMenu`, `component:ContextMenu`, `component:Collapsible`,
  `component:CodeBlock`, `component:ChatComposerDrawer`,
  `component:ChatToolCalls`, `component:HoverCard`, `component:Tooltip`,
  `component:ComplexSelector`, `component:TopNavMegaMenu`,
  `component:SideNavItem` and `component:Step` link FR11. `component:Tokenizer`
  links FR9 for its idle Spinner.
- Consumer docs: `LoadingProvider` has its own doc, and the Spinner doc names
  `isBackground`.
- FR1 gap: `@astryxdesign/core` exports no `LoadingProvider`.
- FR6 gap: Astryx's boundaries render React's `Suspense` whatever the app
  supplies.
- FR9 gap: Spinner renders no marker and takes no `isBackground`.
- FR10 gap: the surfaces in FR10 render nothing while they wait for their code.

## Verification

| Contract | Verification                                                      | Representative states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Mutation or failure expectation                                                                                                                                                                                                                                     |
| -------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1–FR3  | jsdom provider cases with render counts                           | one provider; two nested providers; an inner provider that sets one prop; an inner provider with `pending={null}`; no provider                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A component that reads a farther provider's prop; an omitted prop that resets the outer value; `null` that does not restore the default; a DOM or render-count difference without a provider                                                                        |
| FR4      | jsdom two-copy cases                                              | a Spinner from a second copy of Core under a provider from the first; a copy on another protocol version                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | No marker from a copy on the same protocol version; a copy on another protocol version that reads this copy's provider                                                                                                                                              |
| FR5      | Server render plus hydration                                      | a page with a Spinner and a Markdown plugin boundary in its server HTML, with a provider and without one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | A hydration mismatch; a component the server renders in another place than the browser                                                                                                                                                                              |
| FR6–FR7  | jsdom boundary cases; a real browser for bottom sheets            | each boundary FR7 names, loading, loaded and failed, with the `name` it passes: the Popover, DropdownMenu, ContextMenu, Tokenizer and PowerSearch sheets, the menu sheet's action list in DropdownMenu and in ContextMenu, a Markdown plugin and a Table body cell; each boundary FR7 keeps on React's `Suspense`; a `suspense` component that renders no Suspense boundary                                                                                                                                                                                                                                                                                                                    | A named boundary that renders React's `Suspense` under a provider; a hint boundary that renders the app's component; a failed load that skips the fallback; a wrong `name`, `fallback` or `children`                                                                |
| FR8–FR9  | jsdom Spinner cases; a real browser for the top layer and portals | a Spinner alone; with `isBackground`; in an open Dialog; in a portal; Button with `isLoading` and with a pending `clickAction` and a delayed ring; a field with `isLoading` and with a pending `changeAction`; each composed Spinner; a Tokenizer with a token and no search running                                                                                                                                                                                                                                                                                                                                                                                                           | A Spinner with no marker under a provider; a marker for `isBackground`; a wrong `reason`; a delayed ring that marks only when it appears; a marker that reads the provider's context instead of the waiting component's; an idle composed Spinner that marks a wait |
| FR10     | jsdom surface cases with a held module load                       | each surface FR10 names, opened before its code loads, then loaded; a tooltip, a cut label's full text and a toast waiting for their code                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | A surface that renders no marker while it waits; a marker that stays after the surface renders; a hint or announcement that marks a wait                                                                                                                            |
| FR11     | jsdom hiding cases                                                | a Spinner in each kind of hidden content FR11 names: a closed Dialog, Drawer and BottomSheet, modal and not, the closed navigation drawer, a Popover, ComplexSelector popup and TopNavMegaMenu nobody opened, a HoverCard and a Tooltip after their first show, a DropdownMenu submenu with `hasSpinner` and its parent rows while drilled in, a ContextMenu menu after it closes, collapsed Collapsible, CodeBlock, ChatComposerDrawer and ChatToolCalls content, a compact Stepper's Step content, and AppShell's hidden regions without Activity; a covered BottomSheet behind the top sheet; each while it hides and after it shows again; a Spinner in content Suspense and Activity hide | A marker in hidden content; a missing marker in a covered sheet the person still sees; a marker that stays while the component hides it; a marker missing after it shows again                                                                                      |
| FR12     | The reference-page size report                                    | INV10's four reference pages and a page with Dialog and Spinner, without `LoadingProvider`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A page over INV10's budget without the provider                                                                                                                                                                                                                     |

## Decision log

### DEC-1 — The app replaces Astryx's loading components, and Astryx calls no tracer

**Reference:** `spec:AST-150/DEC-1`
**Decider:** `imdreamrunner`, `2026-12-30`

Astryx knows where it waits, and an app knows how to record a wait. Astryx
renders the components an app supplies at its waits, as it renders the link
component an app supplies, and names no tracing or analytics system. Because
those components render inside the component that waits, they find the app's
own context for that wait, such as the interaction it belongs to, with no
glue.

Rejected: component events that an app's listener turns into records, because
the listener has to rebuild what React context gives the app's components.

### DEC-2 — The API is stable

**Reference:** `spec:AST-150/DEC-2`
**Decider:** `imdreamrunner`, `2026-12-30`

`LoadingProvider`, its props, the props of the two components and Spinner's
`isBackground` follow the stable compatibility promise (`spec:AST-017`). A
change to a prop's name or meaning is a breaking change; a new `name` value or
a new place that renders a component is not.

Rejected: an experimental provider, because `spec:AST-017` FR27 keeps whole
experimental components out of Core.

## Open questions

- **OQ1 — What is Spinner's background prop called?** (`human-api`) Options:
  `isBackground`, as FR9 states; or `isBlocking`, defaulting to `true`.
- **OQ2 — Which waits that show no Spinner mark a wait?** (`human-design`)
  Candidates are PowerSearch's matches while their code loads and a debounced
  search before its request starts. Options: each marks a wait with
  `reason: 'content'`; or none does, and a Spinner remains the only marker
  outside FR10.
- **OQ3 — Do Skeleton and ProgressBar mark a wait?** (`human-design`) Options:
  Skeleton marks a wait while it is mounted, as Spinner does; ProgressBar marks
  a wait while it is indeterminate, or until its value reaches its maximum; or
  neither, and an app marks them with its own `pending` component.
