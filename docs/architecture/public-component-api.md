---
schema_version: 1
template_version: 1
kind: architecture
id: architecture:public-component-api
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-24
owners: [cixzhang, imdreamrunner]
applies_to:
  [
    packages/core/src/,
    packages/core/package.json,
    packages/core/src/BaseProps.ts,
    packages/lab/src/,
    packages/richtext/src/,
    packages/charts/src/,
    packages/vega/src/,
    packages/cli/authoring/doctypes/component/,
    internal/eslint-plugin-astryx/,
    packages/cli/assets/templates/blocks/,
  ]
verified_by:
  [
    internal/eslint-plugin-astryx/require-base-props.js,
    internal/eslint-plugin-astryx/require-baseprops-passthrough.js,
    packages/core/src/docPropLiterals.test.ts,
    packages/core/src/docPropReferences.test.ts,
    packages/charts/src/marks/marks.test.tsx,
  ]
deciding_specs:
  [
    spec:AST-002/DEC-1,
    spec:AST-005/DEC-1,
    spec:AST-012/DEC-1,
    spec:AST-012/DEC-2,
    spec:AST-071/DEC-1,
    spec:AST-017/DEC-23,
    spec:AST-012/DEC-6,
    spec:AST-107/DEC-2,
    spec:AST-107/DEC-3,
    component:Table/DEC-14,
  ]
---

# Public component API

<!-- review-applicability:v1 -->

```json
{
  "scope": "global",
  "triggers": {
    "public-api": [
      "INV1",
      "INV2",
      "INV3",
      "INV4",
      "INV5",
      "INV6",
      "INV7",
      "INV8",
      "INV9",
      "INV12",
      "INV16",
      "INV24",
      "INV25",
      "INV34",
      "INV35",
      "INV36",
      "DEC-14"
    ]
  }
}
```

This record defines the shared public API contract for stable Astryx components.
Its handle-ref rule (INV8, DEC-10) applies in every package.

## Purpose

Consumers should be able to predict how an Astryx component is imported,
controlled, extended, and composed without learning its internal implementation.
New API should express caller-owned intent and preserve established behavior.

## System model

The installable package is the public contract. It includes:

- exported components and hooks;
- exported props and stable supporting types;
- published component subpaths;
- documented defaults; and
- behavior consumers can observe.

A component's record decides its props (INV34). Consumer `.doc.mjs` files explain
them. They do not create props or policy that the record and the exported code do
not have.

Once this record is `current`, every current component contract lists
`architecture:public-component-api` in its `architecture` links. Draft component
contracts add that link only after this record becomes current, so candidate
relationships do not create authority early.

Component and family contracts own narrower behavior. Theme records own theme
targets, public theme properties, tokens, and generated styles. Contribution
guidance owns the process used to propose and test APIs.

## Boundaries and invariants

- **INV1 — Public exports are reachable.** A stable component, hook, prop type,
  and other promised public types are available from their published package
  entry point or component subpath.
- **INV2 — Names carry the same meaning.** Components, hooks, booleans,
  callbacks, Actions, directions, refs, and native HTML pass-throughs follow the
  shared naming grammar. Component-specific vocabulary stays local. A prop that
  chooses how a component responds to input is named `<thing>Behavior` and takes
  a closed union of behavior names, and its name holds no input word (press,
  touch, tap, hover, mouse, click) when the values can name the behavior. A
  public prop names a system primitive with the system's existing vocabulary:
  it introduces no new term for a concept the system already names (DEC-1). A
  gap between an element and its anchor is an `offset`, as `useLayer`'s
  `offset` is; a distance a positioned element keeps in from a container's or
  the viewport's edge is an `inset`, as LayerProvider's and ToastViewport's
  `inset` are. Depth is
  `elevation`, which takes values from `Elevation`, as Card, Button, and Banner
  take it. `lift` names motion under a press, such as
  Switch's thumb lift, Slider's `springs.sliderLift`, and ContextMenu's
  `springs.contextMenuLift`, so it does not name a layout distance. An element
  ref a hook takes is named for the element's job, as `containerRef`,
  `scrollRef`, `menuRef`, `triggerRef`, and `inputRef` are, or `ref` when the element has
  no narrower job (INV29).
- **INV3 — One prop controls one independent concept.** A prop does not silently
  suppress an unrelated prop. A parent does not duplicate state already owned by
  a composed child. One interaction behavior is one prop, never parallel touch,
  mouse, or focus props: when the behavior differs by device, that prop offers
  an adaptive value that resolves per device beside explicit fixed values, named
  `'adaptive'` when it has one device resolution and `'adaptive-<target>'` when
  it has several, as `presentation` does (`spec:AST-043/DEC-1`,
  `component:DropdownMenuSubMenu`); a new behavior prop defaults to the shipped
  behavior, which is the adaptive value when the shipped behavior already
  differs by device, and an existing prop's default moves only under INV16 and
  INV9. An `is…` or `has…` boolean names only a true on/off that has no
  third state, and `presentation` names which surface appears and, under INV16,
  the input mode of an open surface.
- **INV4 — New props express caller-owned intent.** New public props follow
  `spec:AST-002/DEC-1`. A component keeps a decision internal when it can derive
  the correct result from state, content, layout, context, or platform behavior.
- **INV5 — Accepted consumer props are preserved.** For a DOM-owning component,
  supported DOM, data, ARIA, style, class, and event inputs reach the element that
  owns the contract. When a component's role element is not its root, a caller's
  `aria-label`, `aria-labelledby`, `aria-describedby` and other ARIA inputs reach
  the role element; the component's own state attributes, such as a native
  checkbox's checked state, stay its own. A component's own record, or its family's, says where a caller's `aria-hidden` goes; TabList keeps it on the root, so it hides the whole TabList. Component-owned accessibility and
  behavior cannot be accidentally overwritten. INV5 gap: caller ARIA inputs still reach the root instead of the role element in ProgressBar (the `progressbar` inside it), ClickableCard (every ARIA input except `aria-current`, `aria-describedby`, `aria-expanded` and `aria-pressed`, which reach the hidden control), SelectableCard (the hidden input), ChatDictationButton (its Button), TreeList and Lab's TabBar (inputs other than `aria-label` and `aria-labelledby`, which reach the tree or the tab strip), Token (the link of a link-and-remove token, and inputs other than its named ones on a clickable token's button), CheckboxListItem and RadioListItem (inputs other than `aria-label`, which reaches the row's checkbox or radio), MetadataList (ARIA other than its naming inputs, which reach the `dl`), Collapsible (its trigger button), Calendar (its day grid), CodeDiff (its table), Chart, and Lab's CircularProgress, CodeEditor and LogStream.
- **INV6 — Styling inputs combine.** `xstyle`, `className`, and `style` compose in
  their documented order instead of replacing one another. A family record may
  declare an exception to root styling inputs for its members, stating the
  replacement part inputs and its reason in a decision; `family:input-fields`
  FR10 is one.
- **INV7 — Event handlers compose deliberately.** Consumer handlers and built-in
  behavior use the shared cancellation contract. A consumer can cancel built-in
  behavior only where that public API promises cancellation. A component that
  moves a handler to another element keeps the order and cancellation it
  released for that handler and documents it (`family:input-fields` DEC-8).
- **INV8 — Refs follow React 19.** A public DOM component accepts `ref` as a
  prop and connects it to the element promised by its contract. In every
  package, a public ref through which a component or a definition exposes an
  imperative handle takes `Ref<Handle>`, so it accepts an object ref or a
  callback ref (DEC-10). React calls a callback ref with the handle when the
  handle attaches, so the caller learns when the handle is ready. When the
  handle detaches, a cleanup the callback ref returned runs; a callback ref
  without a cleanup is called with `null`. A chart series definition's
  `handleRef`, such as streamGL's, is one application.
- **INV9 — Released APIs change deliberately.** A released prop, type, export,
  default, or observable behavior is not removed, renamed, retyped, deprecated, or
  corrected incompatibly without the lifecycle, evidence, and migration required by
  [`spec:AST-017`](../specs/AST-017/spec.md).
- **INV10 — Shared subcontracts are linked, not copied.** Input Actions, layer
  behavior, theming, and family-specific rules stay with their owning records.
- **INV11 — Public theme seams pass API admission.** A public semantic CSS custom
  property is admitted only for caller-owned intent that the target's guaranteed
  CSS property set cannot express. Its theming record owns the exact purpose,
  stable default/fallback, scope, documentation, evidence, and compatibility
  contract; an internal styling gap alone does not justify public API.
- **INV12 — Reachability outranks internal labels.** A type, context member, hook
  return, utility signature, default, or operation reachable from a supported
  package path is public even when its source comment, filename, or current use
  calls it internal. Privacy requires removing the export or moving the capability
  behind a non-exported boundary. Core's `./internal/*` subpaths are the one
  exception: reachable, but reserved for the packages `spec:AST-017` FR21
  names, undocumented, versioned in lockstep with Core, limited by lint to
  those packages, and imported
  by a swizzled copy only for an exported StyleX module whose identity is its
  path (`spec:AST-110` FR1), and outside
  the compatibility promise (`spec:AST-017` FR21).
- **INV13 — Public deltas route to their authority owner.** Every public API update
  and every public behavior change follows the result and disposition defined by
  `architecture:knowledge-contracts`. Tests, a Changeset, or a generated manifest
  are evidence; none can settle an absent or contradictory contract.
- **INV14 — Shared breakpoint names keep one meaning.** Components that accept a
  theme width point use `sm`/`md`/`lg`/`xl`/`2xl` from the active Theme. A
  `below` boundary is exclusive, so equality belongs to the wider side.
- **INV15 — A part's styling inputs come as a set.** Styling for an element other
  than the root is accepted as `<part>Xstyle`, `<part>ClassName`, and
  `<part>Style` together, reaching that element and composing as INV6 describes.
  No public prop accepts StyleX styles for an element that cannot also take a
  class name and inline styles, following `spec:AST-071/DEC-1`.
- **INV16 — A caller's presentation choice wins over touch defaults.** A stable
  component that, under a coarse pointer, presents a different surface, such as
  a sheet in place of a popover, or switches how an open surface follows input,
  such as touch tracking in an open list, takes one `presentation` prop, and a
  value of it, such as `presentation="popover"`, keeps the surface and input
  mode the component uses with a fine pointer on every device. Touch behavior
  is the component's default where it serves touch users, and a caller's
  explicit choice always wins over that default. Every internal touch mode of
  that kind is reachable by callers through a public prop or value; none is
  hard-coded beyond a caller's reach. Touch styling, such as press paint or a
  text-size floor, and touch-only behavior that its own record defines, such as
  a row swipe or a tooltip's touch trigger, follow those records. Thresholds and
  tuning values inside a mode stay internal (`spec:AST-002` FR3). INV4 lets the
  component derive the default; INV16 keeps the caller able to override it.
  When a touch default changes a released component's behavior, that
  `presentation` value is the restoring prop `spec:AST-017` FR3 names
  (`spec:AST-017/DEC-23`). One exception overrides an explicit choice: under a
  calendar other than `gregory` or `iso8601`, `presentation="native"` on
  `DateInput` or `DateTimeInput` resolves to the Astryx surface for the
  pointer, because no native date picker shows the application's calendar
  (`spec:AST-111` FR15, DEC-7).
- **INV17 — Compact has one shared definition.** A component that chooses a
  presentation by screen size uses the theme's compact definition: width below
  the effective `md` point or height below 500, with the same numbers on every
  platform (`spec:AST-012` FR9). It keeps no compact numbers of its own, as
  INV14 keeps no parallel breakpoint table. A layout width the caller picks,
  such as AppShell's `mobileNav.breakpoint`, follows INV14 instead.
- **INV18 — Compose along the anatomy.** Avoid props that reach deep into a component's anatomy (e.g.
  picking a specific prop or label of a subcomponent). Build compositions
  instead. Compositions must follow the component's anatomy; never expose a way
  to compose or render a slot not described in the anatomy; and slots must have
  components. Config objects are fine: plain data that describes actions or options (for example the `{label, icon, onActivate}` entries passed to `createSwipe`) is not a slot. 'Slots must have components' applies to rendered content slots, places that accept arbitrary nodes; such a slot must be a part named in the component's anatomy, and the caller fills it with a component. This extends INV3's rule that a parent does not duplicate a
  composed child's state; a slot's styling follows INV15 and
  `architecture:component-theming-surface`. A prop that rewords a catalog
  message for a part the component renders in its own anatomy, such as
  Popover's `closeButtonLabel`, follows `architecture:internationalization`
  INV3b, not this invariant. A field that takes only `data-*` keys and puts
  them on a part the component renders, for tests and tools, follows INV5, not
  this invariant, when that part keeps its own name, description, behavior and
  the attributes the component reflects on it (`component:Table` DEC-14). See
  [Slots and composition](../contributing/api-conventions.md#slots-and-composition).
- **INV19 — Resource cost is weighed against the feature.** Balance resource load against feature
  functionality and cross-platform concerns. If a feature has a large resource
  cost, consider plugging the behavior in, as `Item`'s swipe actions plug in
  through `swipe={createSwipe(…)}` (`spec:AST-057` DEC-8). Named props for features are also
  fine (like `collapsible`).
- **INV20 — Variants, not visual booleans.** Avoid boolean flags that only swap visuals; prefer variants. This
  applies INV2's naming and INV4's caller-owned intent to visual choices; see
  [Open visual vocabularies and closed axes](../contributing/api-conventions.md#open-visual-vocabularies-and-closed-axes).
- **INV21 — One API per job.** No new API that shares a job with existing API,
  unless the existing API is being deprecated in favor of it. INV3 keeps one
  prop to one concept and INV16 keeps one `presentation` prop for a surface
  choice; INV21 applies the same rule across props, components, hooks, and
  factories. A hook that delegates entirely to a public factory, with no
  behavior of its own, and a component built entirely on a public factory are
  one API with that factory, not a second one (`spec:AST-107` FR6, FR8). A
  deprecation follows INV9. A hook whose value a component takes through one
  slot prop is one API with that component, not a second one, as in `const value
= useX(…); <Component x={value} />` (owner decision, 2026-11-04).
- **INV21a — Shipped APIs change only for user value.** A breaking or
  deprecating change to a shipped public API needs user value; conformance to a
  system rule alone does not justify it. New APIs follow the current rules;
  shipped APIs are grandfathered until a real need arises (owner decision,
  2026-11-04). Each component API change still needs its own owner approval.
- **INV22 — Interaction utilities have non-React equivalents.** Interaction
  utilities have non-React equivalents (`create…`) that closely match their
  hooks (the same option names and meanings, events and return concepts). A hook
  whose result only an Astryx component or StyleX can use (a slot hook, whose
  output feeds one Astryx component prop, or `useAnimatedLayout`,
  `useEntryAnimation`, `useContainerReveal`, `useTouchTrigger`,
  `useTableRowExpansion`, `useTableColumnResize`) has none by default; the owner
  may add one (owner decision, 2026-11-04). `useMenuPress` has no non-React
  equivalent by owner decision (2026-11-04); one may be added when a caller
  needs it.
- **INV23 — Each private data attribute has one owner module.** A
  `data-astryx-*` attribute is private unless this invariant names it public.
  Each private attribute has one internal owner module in the package that
  writes it, `packages/<package>/src/privateAttributes/<name>.stylex.ts`, that
  holds its name and values and writes each selector on it once, as a literal in
  its own `stylex.create` call; StyleX resolves a selector only where it is
  written. The owner exports only ready-made styles that read the attribute, the
  props or writer that set it, and the runtime readers its package needs, such
  as a `closest` or `matches` helper or a getter; it never exports the raw name
  or a selector. A plain-TS owner,
  `packages/core/src/privateAttributes/<name>.ts`, may export its name and
  selector text to its `.stylex.ts` sibling and to the theme engine in
  `packages/core/src/theme/`; no other file imports it, and `.stylex.ts` owners
  still never export them. When a plain-TS owner exists, its `.stylex.ts`
  sibling is not an owner: it writes the attribute's selectors only as literals
  for its own `stylex.create` calls, because StyleX resolves a selector only
  where it is written, and it never exports them or sets the attribute. Every
  other file in that package spreads those exports and
  never writes the attribute or its selector, and no package imports another
  package's owner module through an internal path. An owner module whose
  attribute marks an element its package does not render may write its
  selector once in an injected rule instead of `stylex.create`; Core may
  re-export only that module's writer to Lab through an internal entry, and
  the attribute name and selector stay private to the owner. StyleX merges styles one
  whole property at a time, so an owner style carries every condition of each
  property it sets, its rest state and pointer states included, and a caller
  does not set those properties again on the same element. Outside the owner
  modules and test files, a hand-typed `data-astryx-` string, template, or JSX
  attribute name, or a `dataAttr()` call that names a private attribute, fails
  the `@astryx/no-raw-private-attribute` lint rule; sites that predate the rule
  sit in its baseline, which only shrinks. Tests may name a private attribute,
  because they assert the DOM a component renders. A private attribute appears
  in no public export, `.doc.mjs`, or Changeset, carries no compatibility
  promise, and may change in any release. A data attribute outside the
  `data-astryx-*` namespace is public too, and is added only when a current
  record names it (DEC-2). The public `data-astryx-*` attributes are
  `data-astryx-theme`, the theme scope (`spec:AST-066` FR6);
  `data-astryx-media`, the media-surface scope that theme compilation emits;
  `data-astryx-aspect-ratio-override` (`component:AspectRatio` FR3);
  `data-astryx-token` and `data-astryx-token-value`
  (`component:ChatComposerTokenElement` FR1); `data-astryx-menu-press`, the
  menu-root marker (`module:DropdownMenu/useMenuPress`);
  `data-astryx-pressable`, the press marker (`component:SegmentedControlItem`
  FR7); and `data-astryx-edge-comp`, exported as `EDGE_COMP_ATTR` (INV12). They
  change only under INV9. The code that owns them writes them at its own sites,
  among them Theme, MediaTheme, `reset.css`, `generateThemeRules.ts`, the CLI
  theme build, AspectRatio, the Chat composer, the press and menu-press hooks,
  and the edge-compensation styles, and the lint rule allows their names.
- **INV24 — Each pull request carries a generated public API delta.** No package
  commits a generated API report. For a pull request that changes a published
  package's source or build, CI runs one surface generator on the merge base and
  on the exact head, from each published package's built declarations and
  stylesheet by entry point, and writes the API changes between them,
  uncommitted, as CI's API-changes artifact. The delta lists new, changed, and
  removed exports, component props with their types, hooks with their
  signatures, supporting types, public CSS custom properties and theme targets,
  the public `data-astryx-*` attributes INV23 names, and public events, each row
  with its signature. A reachable member tagged internal appears (INV12); Core's
  `./internal/*` subpaths and unpublished packages, including Lab, do not. A
  member inside a canonical experimental boundary appears marked experimental
  (`spec:AST-017` FR21). The merge gate reads that artifact only for a pull
  request that changes a published package's source or build, and fails closed
  when it is missing or the generator errors. For any other pull request the
  gate reads no artifact, and its review notes say "New public API: none". The
  review bot's review of each pull request starts its summary notes with the
  delta, each row with a usage example, or says "New public API: none";
  public-API review reads that delta. The delta's rows are evidence and decide
  no acceptance (INV13), with one exception: a released row that this delta
  removes, an optional member it makes required, or a required component prop it
  adds needs a `[breaking]` Changeset naming its package (`spec:AST-017` FR7,
  DEC-36), unless the row is experimental (`spec:AST-017` FR22).
- **INV25 — Undeclared public API goes to a human.** Public-API review
  compares each added or changed row of the pull request's API delta (INV24)
  with current records. A row
  that a record current at the merge base, or a record change in the same pull
  request, decides needs no further step. A row that no current record decides,
  including a reachable member tagged internal, goes to human review with that
  row listed, for an owner of this record, as `architecture:knowledge-contracts`
  change coupling step 6 describes. A removed or renamed row follows INV9.
- **INV29 — A ref input ends in `Ref`.** A public prop or hook option whose
  value is a React ref has a name that ends in `Ref`. Its type is
  `RefObject<T | null>`, or `Ref<T>` when it also accepts a callback ref
  (INV8). It does not take a bare element, and it does not take a function
  that returns an element, alone or in a union with a ref. A ref that a hook
  returns for the caller to attach also ends in `Ref` and has the type
  `RefCallback<T>` or `RefObject<T | null>`, as `usePopover`'s `triggerRef`
  and `useHoverCard`'s `positionRef` do. A name that ends in `Ref` holds a ref
  and nothing else. A bare `ref` conforms: a component's `ref` prop (INV8); a
  hook's element ref, as an option or a return, when the element has no
  narrower job (INV2); and a returned ref that combines several refs for one
  element, as `useTooltip`'s and `useHoverCard`'s `ref` do. A function that
  computes an element from its arguments,
  such as `useGridFocus`'s `getFocusTarget(cell)`, is a callback, not an
  element input. A prop or hook option that names the same role as an
  existing one uses its name and wording: the element a layer sits on is
  `anchorRef`,
  as on Tooltip, Popover, and BaseTypeahead; the element that opens a layer
  is `triggerRef`, as on `useMenuPress` and `useTouchTrigger`; and an
  imperative handle is `handleRef`, as on Calendar, Carousel, and
  ComplexSelector. A ref is React-only: a core contract states the need in
  platform-neutral words, and the React contract maps it to a `…Ref` prop
  (`spec:AST-082` FR4). A `create…` equivalent (INV22) keeps the option's
  name and takes any object with a `current` element, so code outside React
  can pass one. A shipped input that breaks this rule changes only under INV9
  and INV21a. Exception: Table's `scrollContainer` accepts `'table' | 'page'`
  or a ref, by the owner's decision (`component:Table` DEC-16, 2026-12-10). The exception
  covers that prop only; every other ref input follows this rule.
- **INV30 — Public-API review holds each new name to the system.** For each
  added or changed row of a pull request's API delta (INV24), public-API
  review finds the components and hooks that already have a prop, option, or
  return member for the same role. It searches by the role's words and by
  the type, not only by the new name. It compares the row with those
  members, with INV2, INV29, and DEC-1, and with
  [API conventions](../contributing/api-conventions.md). It raises each
  mismatch in name, wording, type, default, or meaning as a finding, names
  the existing member that the row must match, and does not mark a mismatch
  as optional. A row that matches no existing role states that it found
  none. A new prop that the component can replace with a better default
  behavior is a finding (INV4).
- **INV32 — A component differs by device only where the device requires it.**
  A component's default look and behavior are the same on every device, input
  and viewport. A difference is allowed only where the condition itself
  requires it:
  - layout reflow for the space a viewport has, such as wrapping, stacking, or
    a compact presentation under INV17;
  - hit-area growth under a coarse pointer (`spec:AST-094` FR42);
  - a presentation the input requires, such as a sheet in place of a popover
    under a finger (`spec:AST-094` FR13);
  - platform-native timing and touch press timing, such as a platform's
    long-press duration (`spec:AST-094` FR2, FR11, FR12, FR17);
  - a text floor a platform requires so that focusing a field does not zoom the
    page, such as iOS's 16 px floor (`family:input-fields` FR9);
  - a floor that clears a platform's system indicator where the page reports no
    inset, such as the iPhone home indicator (`component:Toast` FR6);
  - the platform's own scroll indicator (`component:ScrollableArea` FR3).

  A static visual treatment (color, weight, a fade, a border, a shadow, an
  icon) never differs by device, input or viewport, and an interaction is
  never available to one input and not another without an input reason
  (`architecture:interaction-modality` INV4; `spec:AST-094` FR43 lists the
  input reasons that keep a gesture off). A treatment worth having on one
  device applies on every device; a treatment that solves no problem is not
  added for parity alone (DEC-15). A theme may still adapt its own values by
  width, pointer, contrast or motion (`spec:AST-012`); this invariant binds a
  component's defaults, not a theme's choices.

- **INV33 — A composed pattern is built from parts, not extended by
  exceptions.** A large composed pattern, such as Comments, is assembled from
  exported functional parts that a product can arrange itself. When a product
  needs something the pattern does not show, it composes those parts. The
  pattern does not gain a prop that passes one product's piece through: no
  replacement slot, no render override, and no layout number such as a column
  width. A pattern keeps a prop only for behavior it owns. A named element prop,
  which takes the product's element by name and places it where the pattern
  says (such as an empty state or a composer), is not a pass-through. A single larger
  component is acceptable in two cases (DEC-16): its behavior must be owned in
  one place, as one state machine, one keyboard and focus model, or one
  accessibility tree across what it shows, as in PowerSearch and Markdown's
  tables; or it extends through a plugin system instead of per-need props, as
  RichTextEditor and Table do.

- **INV34 — A component's record decides its props.** The `Props` table under
  `Public concepts` decides every prop it lists. The table is not a required
  section (`architecture:knowledge-contracts` INV6): a record without one is valid,
  and the consumer docs stay the reference for its props. Each row gives a prop's name, type,
  default, what the caller decides with it, what it needs
  (`spec:AST-082` FR21), and one basis. A prop only one platform can honor has its
  row, with a basis, in that platform's section instead. The exported types and the consumer docs follow the table.
  - `convention: <rule>` names the family rule, claim, or API conventions section
    that decides the prop's name and type.
  - `precedent: <component>.<prop>` names a shipped prop that does the same job,
    and states each difference from it in type, default, or meaning.
  - `new pattern: <DEC>` links the decision that admits an added prop. That
    decision names the closest existing props INV30's search found, why each does
    not fit, and the case `spec:AST-002` FR5 asks for.
  - `no precedent: <closest prop, or none>` records a shipped prop as it is, with
    no decision. An added prop cannot use it.
  - Every prop follows the API rules that govern it, whatever its basis, the
    narrowest first: the rules of the component's families, then INV2 and
    [API conventions](../contributing/api-conventions.md). A `no precedent` or
    `new pattern` row names the rule its name and type follow. A shipped prop that
    breaks a rule says so in its row, as `Gap: <rule and how>`. An added prop
    breaks none.
  - A change that adds or changes a prop adds or updates its row, and the table
    when the record has none, in the same pull request. Where a record lists only some props, a `Not listed:` line names the
    rest, and the consumer docs stay the reference for those.
  - Review rejects a row with no basis, a precedent that does not exist or does a
    different job, a difference or a broken rule the row leaves out, and an added
    prop that breaks a family rule or a convention, or that calls itself a new
    pattern when an existing prop does the job.

- **INV35 — A component's record describes its structure, behavior, and visuals.**
  All three use the part names of the component's anatomy.
  - **Structure:** a `Structure` table gives, for each part, the part it sits in,
    when it is present, and what layout it controls. A part that controls none says
    so. The table is not a required section.
  - **Behavior:** the requirements and the accessibility contract state it.
  - **Visuals:** `Theming anatomy` maps each part to its theme target, or to `none`
    with a reason, as `architecture:component-theming-surface` defines, and
    `Structure` says which parts own layout. Neither states a style value. A
    requirement states a size or another style value only when the component
    guarantees it; exact tuning stays in code and evidence
    (`architecture:knowledge-contracts` INV21).
  - A change that adds, moves, or removes a part, or moves layout from one part to
    another, updates the table in the same pull request. A record with no table
    gains one when such a change edits it.

- **INV36 — A record states the shape of every public module.** A public module is
  a hook, function, class, or constant that a published package exports from an
  entry point other than `./internal/*`, and that is not a component. One record
  states its shape: its own module record, or the record of the component,
  architecture, or system that owns it. The `Inputs` and `Returns` tables are not
  required sections: a record that states the shape without them is valid.
  - `Inputs` gives each parameter and option the columns and basis INV34 gives a
    prop, under the same API rules.
  - `Returns` gives each returned member's name, type, and meaning. A constant or a
    function that returns one value has one row.
  - Effects outside the return value, such as listeners, shared state, or
    storage, are stated with their cleanup, or as none.
  - A shipped module is recorded as it is. A change that adds a public module, or
    changes its shape, adds or updates the tables in the same pull request.
  - INV36 gap: some shipped modules have no record that states their shape.

This record applies to stable public packages, and INV23 and INV33 also apply
to Lab source. INV8's handle-ref rule (DEC-10) applies in every package, Lab, Charts
and Vega included. Lab components are not stable public promises until
promotion.

## Change coupling

- Adding or changing an exported prop, supporting type, context member, hook
  return, operation signature, default, package entry point, ref target, or
  intentional observable contract triggers public-API review. A top-level export
  need not change for a reachable supporting contract to change.
- Each review compares declarations and reachable exports from merge-base to head
  and from current main to the synthetic merge. The pull request's API delta
  (INV24) inventories that evidence and maps each row to its canonical
  component, family, architecture, or system owner. It decides acceptance in
  one case only: a released row this change removes, an optional member it
  makes required, or a required component prop it adds needs a `[breaking]`
  Changeset naming its package, judged on the merge-base-to-head and the
  release-to-head compares (`spec:AST-017` FR7, DEC-36).
- A pull request that changes a published package's public surface shows the
  change in its API delta (INV24) and commits no generated report.
- After the generated surface inventory identifies the exact API and behavior
  delta and its canonical owner, route it under
  `architecture:knowledge-contracts`. This record does not redefine review results
  or PR disposition.
- Consumer docs change when consumer usage or a documented promise changes, or
  when the existing docs would otherwise become false. Fixing an implementation
  defect does not by itself require consumer-doc changes.
- A new prop includes the admission argument from `spec:AST-002/DEC-1`; it does
  not get accepted only because it solves one callsite.
- Public-API review rejects a public prop that names an existing system concept
  with a new term (INV2, DEC-1); the prop takes the system's word for that
  concept.
- Adding a touch presentation or a touch input mode for an open surface to a
  stable component checks INV16: a `presentation` value keeps the fine-pointer
  surface and mode, and every such touch mode is reachable by callers.
- A change that keys any style or behavior on pointer, hover, platform or
  viewport width names the INV32 reason it uses.
- A new public semantic CSS custom property includes the same admission argument
  and shows why the target's guaranteed CSS property set cannot express the
  caller-owned need. Its detailed contract and evidence stay in the owning
  theming/component records.
- A released breaking change includes the compatibility decision and migration
  evidence required by the release process.
- A component exposing a named theme width point uses the fixed vocabulary and
  exclusive upper-edge behavior from `spec:AST-012`; it does not maintain a
  parallel hardcoded breakpoint table. A component that chooses a presentation
  by screen size uses the compact definition (INV17).
- Changes to a family-owned API update the family contract rather than copying
  its rule into this record or every component.
- A component that accepts or derives a navigation destination follows
  `family:navigation-destinations`. Adding a new sink or destination-bearing
  component updates that family rather than creating a component-local URL rule.

## Owning code

- Public package manifests and component barrels own reachable exports.
- Component prop/type definitions and runtime behavior own the actual API.
- `BaseProps` defines the shared DOM/styling surface for DOM-owning components.
- A component's record owns the name, type, and default of each prop it lists
  (INV34). `.doc.mjs` files own consumer-facing prop descriptions and examples.
- Astryx ESLint rules and API/doc tests check the shared contract.

## Deciding specs

- `spec:AST-002/DEC-1` — a new public prop requires caller-owned information the
  component cannot derive.
- `spec:AST-005/DEC-1` — every Astryx-owned navigation exit follows one
  destination-safety decision.
- `spec:AST-012/DEC-1` and `spec:AST-012/DEC-2` — components reuse the fixed
  theme width names and inclusive-`from`/exclusive-`below` edge meanings.
- `spec:AST-071/DEC-1` — every styling input works from every styling system,
  so a part's styling inputs come as a set.
- `spec:AST-107/DEC-2` and `spec:AST-107/DEC-3` — a hook over a public
  factory, and a component built entirely on one, are one API with it (INV21).
- `spec:AST-017/DEC-23` — a touch presentation or open-surface touch mode is
  a default the caller can always override, through one `presentation` prop
  that also restores the previous surface and mode.
- `spec:AST-012/DEC-6` — compact is one definition, the same on every platform.

Transition Action sequencing and pending behavior belong to their component or
family contract. This record links that owner once it is current; it does not
copy the component matrix.

### DEC-1 — Public props use the system's existing vocabulary

**Decider:** `cixzhang`, `2026-11-03`

A public prop that names a system primitive uses the word the system already
has for it, so a builder who knows one component reads the same concept the
same way on the next. A gap from an anchor is `offset`, a distance a
positioned element keeps in from an edge is `inset`, depth is `elevation`, and
`lift` stays the name of motion under a press. An API for a new component, such as a search field, starts from
the existing patterns in the system and introduces no new term for a concept
the system already names.

Rejected: component-local names for shared concepts.

### DEC-2 — A data attribute outside the private `data-astryx-*` namespace is public surface

**Reference:** `architecture:public-component-api/DEC-2`
**Decider:** `cixzhang`, `2026-11-09`

The owner said: "New data attributes are public facing and shoudln't be used
for internal only concerns without a clear spec that by passes this rule", and
"main reason to be careful of data attributes is we generate them for themes".
Theme compilation writes selectors on data attributes (the `data-astryx-*`
scopes and attributes that mirror props, such as `data-size` and
`data-variant`), so a data attribute a component renders can be read or
targeted by a theme and becomes public surface. A component therefore adds a
new data attribute only when a current record names it and states why; an
internal-only concern uses a private `data-astryx-*` attribute under INV23 or no
attribute at all.

For a per-instance dynamic style, the first choice is a StyleX dynamic style
(`stylex.create` with a function): it sets a generated custom property inline
on that instance (`--x-<property>`, or a hashed name under a pseudo-element or
condition). That property is private by this rule: no theme value, record, or
document names it, and it may change in any release. The owner said, on
Avatar's initials: "We should make this the agent's first choice for these
types of dynamic styles."

Rejected: adding a data attribute for an internal concern without a record
that names it.

### DEC-6 — Pull requests carry an API delta, not a committed report

**Decider:** `cixzhang`, `2026-11-09`

The owner said: "okay let's get rid of this massive file. We don't need it, we shoudl be generating API deltas agentically for every PR with codebunny". A committed report per package is large, repeats the surface in each package, and goes stale; a delta generated for each pull request flags the change where review happens. CI's surface compare of the merge base and the exact head is the machine source the merge gate reads; it fails closed when a pull request that changes a published package lacks the artifact; for any other pull request it reads none. The review bot's delta at the start of its summary notes is the human view (INV24).

Rejected: keeping a committed generated API report per package.

### DEC-8 — Ref inputs end in `Ref` and take only a ref

**Reference:** `architecture:public-component-api/DEC-8`
**Decider:** `cixzhang`, `2026-11-18 13:28 PT`

The owner said: "all refs should be postfixed with Ref and we should add that
to the API consistency spec, these ref props are also not available outside
of react", and, on `usePopover`'s anchor: "so it should be anchorRef to
match, I think we have patterns like this in hovercard/tooltip? Match the
language". A `Ref` suffix tells a caller the input wants a ref before they
read its type. One name per role lets a caller who knows Tooltip's
`anchorRef` find Popover's. A ref is React-only, so the
core contract states the need without one (`spec:AST-082` FR4).

Rejected: an input that takes a ref or a getter, because the name cannot say
both and the getter has no form outside React either; and a new name for a
role that an existing input already names.

### DEC-9 — Public-API review searches for the same role and raises every mismatch

**Reference:** `architecture:public-component-api/DEC-9`
**Decider:** `cixzhang`, `2026-11-18 13:35 PT`

The owner said: "when we have codebunny review API updates, we should hold a
high bar for API consistency, it should search for related components and
refer to API naming conventions spec. Then raise where we don't match". A
public prop is permanent once it ships (INV9), so review catches a mismatch
before it ships, when a rename costs nothing.

Rejected: reviewing a new name only against its own component.

### DEC-10 — Every package's handle refs accept callback refs

**Reference:** `architecture:public-component-api/DEC-10`
**Decider:** `cixzhang`, `2026-11-19 17:20 PT`

Callback refs are an API convention of the whole system, not of one package. A
public ref that exposes an imperative handle, in any package, takes
`Ref<Handle>` and accepts an object ref or a callback ref (INV8).

Rejected: accepting callback refs only in the packages that ask for them.

### DEC-14 — Accessibility is built into the system

**Reference:** `architecture:public-component-api/DEC-14`
**Decider:** `cixzhang`, `2026-12-04 05:11 PT`

The owner said: "Philosohy: accessibility is built into the system no one
should ideally have to provide or think about aria". Core moves every documented
caller-authored `aria-*` into the component or hook that owns it. A component derives its roles, names and states
from its own props and from the Core parts it composes with, and where
composition with a separate surface needs wiring, Core supplies it, as
`usePopover` does for its trigger. The direction becomes a current invariant of
this record when no family below remains.

This list names caller-written `aria-*` attributes, and caller-written roles that
name or describe a part. A landmark role a caller chooses for a region
(`family:layout-regions` FR8, LayoutPanel, ScrollableArea's `region`, the `useCollapsible` panel) is outside this list, and so is an `aria-*`
pass-through in a styling example (`styling-basics`).

Direction: these current clauses and documented examples have the caller
author `aria-*`, and each family moves it into Core:

- `component:ComplexSelector` AR4: caller-rendered content supplies its own role,
  name, keyboard model and selected state.
- `component:Tooltip` FR10: a button that pins the tooltip through `show()` and
  `hide()` carries FR2's `aria-describedby` and `aria-expanded` itself; the
  `useTooltip` example writes `aria-describedby` by hand.
- `component:NavHeadingMenu` AR1: a standalone menu is named by a caller
  `aria-label`.
- `component:TreeList` AR1: without a Header, the tree is named by a caller
  `aria-label` or `aria-labelledby`.
- `component:Spinner` ORD1 and AR1: a caller `aria-labelledby` names the
  Spinner, with or without a `label`; a caller with a rich-node `label` names
  it through `aria-label`; and a composer silences a Spinner with
  `aria-hidden`.
- The `useInputStatusIcon` example writes the returned id into
  `aria-describedby` by hand, and sets `aria-invalid`.
- The `useCombobox` doc has a caller with a button control write `role`,
  `aria-expanded`, `aria-controls` and `aria-activedescendant` on it.
- The `useMultiCombobox`, `useTreeFocus`, `useGridFocus`, `useListFocus`,
  `useKeyboardHint`, `useFocusTrap`, `usePressFeedback`, `useOverflow` and
  `useCalendarConstraints` examples: the hook returns no ARIA props, so the
  example writes the role, name and state attributes itself.
- The `useHoverCard` doc and example wire `aria-haspopup`, `aria-expanded`,
  `aria-controls` and the returned `describedBy` id into `aria-describedby` on
  the trigger.
- The `useCollapsible` example writes `aria-expanded` and `aria-controls` on the
  trigger and `aria-label` on the panel: `useCollapsible` returns
  `{isEnabled, isOpen, toggle}`.
- Block examples that name, describe, state or announce their own parts with
  `aria-*`:
  AvatarGroup interactive, the `useCalendarNavigation`, `useInputContainer`,
  `useLongPress`, `useMergedRefs`, `useScrollLock`, `useScrollOverflow`,
  `useTypeahead`, `useSyntaxTheme` and `useTheme` examples, Item document tabs,
  the SideNavHeading showcase, Spinner with label, and the animator,
  drag-to-snap-points and pan-gesture cards.
- Page templates that write their own live region: the inline form wizard
  page, and the table filter page's loading region.
- Docs that ask a caller for `aria-*`: AppShell renames SideNav through
  `aria-label`, Skeleton has the caller set `aria-busy` on the region and
  `aria-hidden={false}` to expose a Skeleton, a replacement Indicator must
  set `aria-hidden`, and the Table leading-mark selection block's doc has a
  caller add `aria-selected` to a checked item.
- `useAppShellMobile`'s doc has a custom AppShell toggle point `aria-controls`
  at the drawer's id.
- The data-colors-in-renderers doc's chart examples set `role="img"` and
  `aria-label` themselves.
- The Calendar doc's custom month view names its `section` through
  `aria-label`.
- Tab's doc examples name the TabList through `aria-label`, and write
  `role="tablist"` on the TabList and `role="tabpanel"` on the caller's panels;
  TabList's doc has a caller set `role="tablist"` when the strip switches panels.
- The CheckboxListItem and RadioListItem docs and examples have a caller name
  an item through `aria-label` when its label text is absent or rich.
- Kbd's doc has a caller name a Kbd from visible text through
  `aria-labelledby`.
- Banner's doc has a caller pass `role="alert"` for an urgent message
  (`component:Banner` FR8).
- Popover's `role` prop and `usePopover`'s `role` option have a caller choose
  `dialog` or `none`.
- BaseTypeahead's, Typeahead's and Tokenizer's `menu` prop has a caller set its
  `role` to `listbox` or `dialog`.
- The `useMenuPress` doc has a picker that highlights an option wire
  `aria-activedescendant` itself, and the hook's JSDoc example writes
  `role="menu"` on the menu root, which `menuProps` does not carry.
- FieldStatus's doc has a caller beside a custom control pass its `id` into
  that control's `aria-describedby`.
- The `useLayer` doc has a caller pass an `id` for `aria-describedby` on the
  trigger, and the `usePopover` doc an `id` for `aria-describedby`.

Exception: `component:Field` and `component:FieldLabel` are low-level; a caller
composing them wires its own control (Decider `cixzhang`, 2026-12-04: "Field is
low level and callers composing it are on the hook. Do nothing").

Rejected: documented usage that asks a caller to author `aria-*` for correct
semantics.

### DEC-15 — A component looks and works the same everywhere unless the device requires otherwise

**Reference:** `architecture:public-component-api/DEC-15`
**Decider:** `cixzhang`, `2026-12-04 09:21 PT`

The owner, answering the phone scroll-edge fade card (2026-12-04 06:58 PT):
"This is a visual that should not be different between phobe and desktop. No
reason it should deviate per surface". A change made only for parity is made
where it solves a problem. On the rule itself: "We ended up deciding a lot of gestures and pointer events be included in desktop too and the thing about fades at scroll edges being mobile only seemed like it should have been broaldy applied of we wanted it". INV32 states the
rule.

Rejected: per-component judgment with no shared rule (the same question
returned for gestures, pointer events and edge fades); a new record (it would
restate INV17, `spec:AST-094` FR13 and `spec:AST-012`'s boundary).

### DEC-16 — Composed patterns are built from parts

**Reference:** `architecture:public-component-api/DEC-16`
**Decider:** `cixzhang`, `2026-12-06 07:57 PT`

The owner said: "large composed patterns like comments seem poorly designed if
we keep needing to add these exceptions. Prefer functionsl patterns that able
for composition instead", and on when one larger component is fine: "maybe with
tightly coordinated behaviors or plugins". INV33 states the rule and its two
exceptions. On 2026-12-10 the owner added that a named element prop, such as
an empty state the product passes, is not a pass-through. Comments, whose parts share no single state machine or plugin seam,
is built from parts; PowerSearch and Markdown's tables keep one component for
their coordinated behavior; RichTextEditor and Table extend through plugins.

Rejected: the rule with no exceptions; no rule, with each pass-through prop
judged on its own.

- `component:Table/DEC-14` — a field that takes only `data-*` keys for a part
  the component renders follows INV5, not INV18 (the INV18 carve-out).

### DEC-17 — The Chart legend highlight is on by default

**Reference:** `architecture:public-component-api/DEC-17`
**Decider:** `marie-lucas`, `2026-12-23`

Chart's legend config takes a new behavior prop, `highlightBehavior: 'series' |
'none'`, and it defaults to `'series'`, not to the shipped behavior
(`module:Chart/seriesHighlight` DEC-5). On a derived legend where the highlight
applies, with two or more items and no heatmap (`module:Chart/seriesHighlight`
FR3), the default adds the highlight interaction and `'none'` keeps the shipped
interaction. The Decider chose this default on the legend highlight's spec
decision card, so readers of those charts get the highlight without a code
change. It is an exception to INV3's rule that a new behavior prop defaults to
the shipped behavior, and it covers this prop only.

Rejected: `'none'` as the default with the docs setting `'series'`, because few charts would gain the highlight.

### DEC-18 — A record decides the shape of what it owns

**Reference:** `architecture:public-component-api/DEC-18`
**Decider:** `cixzhang`, `2026-12-25`

A component's record decides its props and describes its structure, behavior, and
visuals by anatomy part (INV34, INV35), and every public module has a record of its
shape (INV36). The names in a record shape the language of the system, so each prop
names the convention or precedent it follows, or the decision that admits a new
pattern. That makes the search for an existing prop part of adding one. Consumer
docs explain what the record decides. A shipped shape is recorded as it is, with
its gaps, because a gap that is written down can be seen and closed.

Rejected: consumer docs as the source of a prop's shape, because they describe an
API after its design is settled.

## Verification

| Invariant               | Evidence                                                                                                                                                | Failure signal                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| INV1, INV8              | Export, public-subpath, prop, and ref checks                                                                                                            | A promised component/type cannot be imported or its ref cannot reach the contract element; a `handleRef` that exposes a handle rejects a callback ref                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| INV2                    | Naming and logical-direction lint/tests                                                                                                                 | Equivalent concepts use conflicting names or physical direction leaks into public API                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| INV2, DEC-1             | Public-API review against the system vocabulary                                                                                                         | A public prop names a concept the system already names, such as a distance, depth, or press motion, with a new term, or uses `lift` for a layout distance                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| INV3, INV4              | Historical API review benchmark and `spec:AST-002` evidence                                                                                             | A prop combines unrelated axes or exposes a derivable implementation choice; a new interaction-behavior prop that is not a `<thing>Behavior` closed union, carries an input word where its values can name the behavior, splits one behavior across per-input props, or, as a new prop, defaults to anything but the shipped behavior                                                                                                                                                                                                                                                                                                      |
| INV5, INV6, INV7        | BaseProps/passthrough lint and representative runtime tests                                                                                             | Consumer ARIA/data/style/events are dropped, clobber component semantics, or fail to compose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| INV9                    | Published-surface, Changeset, migration, and public-type checks                                                                                         | A released API changes without explicit compatibility evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| INV11                   | Public-API admission review plus owning theming/component tests                                                                                         | A public semantic custom property exposes derivable or unsupported implementation detail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| INV12, INV13            | Generated declaration/export/behavior inventory plus canonical-owner mapping                                                                            | A reachable supporting type or behavior outside `./internal/*` is called internal, or mechanical evidence is treated as permission to accept it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| INV14                   | `AppShell.test.tsx`                                                                                                                                     | A component hardcodes a divergent point or treats equality as below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| INV15                   | Public-API review of the generated declaration inventory                                                                                                | A part or StyleX-typed styling prop ships without class-name and inline-style counterparts on the same element                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| INV16                   | Public-API review of touch presentations plus coarse- and fine-pointer runtime tests                                                                    | A stable component that presents a different surface or switches an open surface's input mode under a coarse pointer and has no `presentation` value that keeps its fine-pointer surface and mode; such a touch mode callers cannot reach; a default that overrides an explicit caller choice, other than the `spec:AST-111` FR15 calendar exception                                                                                                                                                                                                                                                                                       |
| INV17                   | Resolver tests at the compact edges plus public-API review                                                                                              | A component that chooses a presentation by screen size with its own numbers, or disagrees with the theme compact definition at width 768 or height 500                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| INV18                   | Public-API review against the component's anatomy table                                                                                                 | A prop that selects or configures a subcomponent's prop or label (a reword of a catalog message for a part the component renders itself follows `architecture:internationalization` INV3b instead, and a `data-*`-only field for a rendered part that keeps its own name, description, behavior and reflected attributes follows INV5), a composition that renders a slot the anatomy does not describe, or a rendered content slot that is not a part named in the anatomy                                                                                                                                                                |
| INV19                   | Public-API review with a bundle and runtime cost note for a costly feature                                                                              | A feature with a large resource cost that every caller pays with no plug-in path or named feature prop                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| INV20                   | Public-API review of new boolean props                                                                                                                  | A boolean whose only effect is a visual swap where a variant fits                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| INV21                   | Public-API review against existing props, components, hooks, and factories                                                                              | A new API that shares a job with an existing one that is not being deprecated in its favor; a hook fed to one component slot prop counted as a second API                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| INV21a                  | Public-API review of each breaking or deprecating change to a shipped API                                                                               | A breaking or deprecating change to a shipped public API justified only by conformance to a system rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| INV22                   | Public-API review of each public interaction utility hook against its `create…` equivalent                                                              | An interaction utility hook with no `create…` equivalent, outside hooks whose result only an Astryx component or StyleX can use and `useMenuPress` (by owner decision), or an equivalent whose option names and meanings, events, or return concepts differ from its hook                                                                                                                                                                                                                                                                                                                                                                  |
| INV23                   | `@astryx/no-raw-private-attribute` lint with its baseline (test files exempt), plus public-API review of the public list                                | A `data-astryx-*` name or selector written outside its owner module, a test, or the public list; a `dataAttr()` call that names a private attribute; an owner module that exports its raw name or a selector; a package that imports another package's owner module; a caller that sets a property an owner style it spreads also sets; a private attribute in a public export, `.doc.mjs`, or Changeset; a baseline entry added; a public data attribute changed without INV9 evidence                                                                                                                                                    |
| INV24                   | Generator tests, CI's merge-base-to-head and release-to-head surface compares, and the review bot's per-PR API delta                                    | A promised export, prop, hook, type, custom property, theme target, public attribute, or event is missing from the delta; a reachable internal-tagged member is missing; an `./internal/*` or Lab member appears; the merge gate passes a pull request that changes a published package when the compare artifact is missing or the generator errors; the review bot's summary notes do not start with the delta or "New public API: none"; a delta row decides acceptance outside INV24's exception                                                                                                                                       |
| INV24 exception         | Changeset-coverage rule 4 tests and CI's breaking-changeset job on the two compares                                                                     | A released row this change removes, an optional member it makes required, or a required component prop it adds merges with no `[breaking]` Changeset naming its package                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| INV25                   | Public-API review routing against the pull request's API delta                                                                                          | A row that no current record decides does not reach human review; a row a current record decides is held for a human; an undeclared row alone draws a request for changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| INV29                   | Public-API review of the generated declaration inventory (INV24); a lint rule is a known gap                                                            | Outside Table's `scrollContainer`, INV29's one exception, which none of these signals covers: a public prop, hook option, or returned ref that holds a React ref and does not end in `Ref`, other than a bare `ref` that INV29 allows; a `…Ref` member whose type is not a ref; an element input that takes a bare element or a getter, alone or in a union with a ref; a ref input typed other than `RefObject<T \| null>` or `Ref<T>`; a returned ref for the caller to attach that is neither a callback ref nor `RefObject<T \| null>`; a new input for a role that an existing input already names, under a different name or wording |
| INV30                   | The review bot's API delta notes and its findings on the pull request                                                                                   | A delta row with no search for existing members of the same role; a mismatch with an existing member, INV2, INV29, DEC-1, or the API conventions that review does not raise; a mismatch marked optional                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| INV32                   | Public-API review of each style or branch keyed on pointer, hover, platform or a width query in component source; the touch-presentation resolver tests | A style that changes a static visual under one condition; an interaction reachable under one input and not another with no input reason recorded                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| INV34                   | Review of the record's `Props` table beside the API delta (INV24), the exported types, and each named precedent                                         | A prop changes with no row, a row has no basis, a named precedent does not exist or does a different job, or a new pattern's decision names no search. Cases to check: an added prop; a changed default; a precedent with a different type; a new pattern; a record that lists some props                                                                                                                                                                                                                                                                                                                                                  |
| INV35                   | Review of the record's `Structure` table beside the anatomy, the theming map, and the rendered parts                                                    | A part changes with no row, a row names a part the anatomy lacks or another container than the one rendered, or the `Structure` table states a style value. Cases to check: an optional part; a part that floats; a part that moves; layout that moves between parts                                                                                                                                                                                                                                                                                                                                                                       |
| INV36                   | Review of the module's `Inputs` and `Returns` tables beside the API delta (INV24) and the exported types                                                | A public module is added, or its shape changes, with no matching row in one record; an option has no basis; or an effect has no stated cleanup. Cases to check: an added hook; an added option; a changed return; a module a component co-owns; an internal export                                                                                                                                                                                                                                                                                                                                                                         |
| Consumer-doc projection | `docPropReferences.test.ts` and `docPropLiterals.test.ts`                                                                                               | Docs name a nonexistent prop or omit public literal choices                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Known verification gaps:

- INV23 gap: nothing checks data attributes outside `data-astryx-*` yet; the
  lint and its verification row see only `data-astryx-*` names, and existing
  attributes outside that namespace, such as ToastViewport's `data-toast-id`,
  have no inventory.
- INV2, INV3: shipped props that predate the behavior-prop rule keep their
  names until a minor renames them under INV9. This list is a partial
  inventory; known deviations include Tooltip and HoverCard
  `hasHoverIndication`, and Text and Heading `hasTruncateTooltip`, both
  taking more than two states; Tooltip and HoverCard `focusTrigger` and
  `touchTrigger`, which keep their per-input names (`component:Tooltip`)
  while their values share one vocabulary, `auto`, `always`, and `none`;
  Dialog and
  AlertDialog `isInline`; CheckboxListItem `isChecked`; `useTableTreeData`
  `isAllExpanded`; hook forms such as `usePopover` `hasLightDismiss`; Tooltip, HoverCard, and Popover `isEnabled`; Overlay `showOn`;
  Thumbnail `showRemoveOn`; Popover `hasLightDismiss`, `hasEscapeDismiss`, and
  `isModal`; Dialog, Drawer, and BottomSheet `purpose`; Banner `isDismissable`;
  Drawer, BottomSheet, and BottomSheetSwitcher `hasScrim`; CommandPalette
  `isInline`; Carousel `hasLoop` and `useListFocus` `wrap`; NumberInput
  `isWheelEnabled`; Outline `hasScrollOnClick`; `useTableRowExpansion` and
  `useTableTreeData` `hasRowClickExpansion`; `useTableSortable`
  `isMultiSortEnabled` and `allowUnsortedState`; Banner, SideNav, SideNavItem,
  and `useResizable` `collapsible` and CodeBlock `isCollapsible`; Calendar
  `mode` and FileInput `isMultiple`; FileInput `mode`; Tokenizer and
  PowerSearch `tokenOverflowBehavior`; OverflowList `behavior`.
- INV2, INV3: `useTooltip`'s `clickTrigger` is a new option that keeps the
  input word of its siblings `focusTrigger` and `touchTrigger`
  (`component:Tooltip` DEC-3), an exception to INV21a's rule that a new API
  follows the current rules.
- INV2: a shipped prop that names a concept with a word the system uses for
  another keeps its name until a minor renames it under INV9. Outline's
  `offset` is the distance below the top of its scroll root
  (`component:Outline` FR4), not a gap from an anchor.
- INV3, INV16: DateRangeInput `presentation` defaults to its touch default,
  `adaptive-bottom-sheet`, not the shipped Popover, and its one adaptive value
  keeps the `spec:AST-043` family name, not `'adaptive'`
  (`component:DateRangeInput` DEC-2).
- INV3: Chart's legend `highlightBehavior` defaults to `'series'`, not the
  shipped behavior (DEC-17, `module:Chart/seriesHighlight` DEC-5).
- INV3: Carousel `hasSnap` takes `boolean | SnapPaging`. Omitted or `false` does
  not snap, `true` is native scroll snap, and a value from `useSnapPaging` is
  snap paging. It is a known deviation from three rules: an `is…` or `has…`
  boolean names only a true on/off with no third state (INV3); a prop that
  chooses how a component responds to input is a `<thing>Behavior` closed union
  (INV2); and a behavior that differs by device offers a per-device value
  (INV3), where the paging value pages under a finger and a trackpad swipe and
  keeps native snap under a mouse wheel. It keeps one snap prop for builders
  (`component:Carousel/DEC-2`) and is not renamed.
- INV22: known gaps include `useLongPress`, `usePressFeedback`,
  `useClickableContainer`, `useInputContainer`, `useOverlay`, `useCombobox`,
  `useMultiCombobox`, `useResizable`, `useTooltip`, `useHoverCard`, and
  `useChatStreamScroll`: each attaches gesture, press, drag, or motion behavior
  and has no `create…` factory yet; no full inventory exists yet. Each conforms
  by adding its factory; a shipped hook's signature changes only when a real
  need arises (INV21a).
- INV33 gap: Lab Comments takes six render overrides (`renderAnchor`,
  `renderBody`, `renderVersionBody`, `renderAdditionalActions`,
  `renderComposer`, `renderEvent`), each passing a product's piece through
  instead of letting the product compose parts.
- INV29 gap: no lint rule checks the `Ref` suffix or the ref type;
  public-API review is the only check. Eight shipped members break the rule:
  `useMenuPress`'s `getScroller` and `useLayerDismissal`'s `getContainer` take
  a getter, Popover's `anchorRef` takes `RefObject<HTMLElement>`, which
  excludes `null`, `useLayer` returns its trigger ref as `ref`, not
  `triggerRef`, Outline's `scrollContainerRef` names the scrolling element
  that ChatLayout and `useChatStreamScroll` name `scrollRef`, and
  RichTextEditor's `ref` exposes an imperative handle, the role INV29 names
  `handleRef`, and `useChatDictation`'s and `useChatPasteAsToken`'s
  `inputRef` options hold ChatComposerInput's handle, which ChatComposerInput
  exposes as `handleRef`. INV21a keeps them until a real need arises. Lab
  ChatVirtualizer's `scrollElement` takes an element; it must conform on
  promotion, since this record applies to stable public packages.
- `require-baseprops-passthrough` fails strict lint in `packages/core/src`
  (outside `theme/`) and `packages/richtext/src`. It checks only a function
  that carries the `displayName` itself, destructures its props, and annotates
  them with one interface declared in the same file that reaches `BaseProps`
  through interfaces in that file. It does not check ChatSendButton (`props`
  whole), Calendar (a `type` alias), IconButton, HStack, VStack,
  TableSelectionToolbar, or the Indicator components (`BaseProps` through an
  interface from another file). It also does not check Table or BaseTable,
  whose `displayName` is set on a cast of another function.
- The current source-to-doc completeness matcher still looks for old prefixed
  props interfaces, so it does not yet prove full prop coverage.
- INV24: the delta covers declarations, CSS custom properties, theme targets,
  and public attributes; context-member behavior, undeclared defaults, CLI
  schemas, and observable behavior for both the branch and synthetic merge
  still need explicit review.
- INV24 gap: the review recipe's API delta has no fixture test yet, and no
  repository test covers the merge gate's fail-closed read of the compare
  artifact.
- INV18: shipped content slots that their anatomy does not name yet include
  PowerSearch's `startIcon` and `endContent`, SideNav's `topContent`,
  `footer`, and `footerIcons`, Tokenizer's `startIcon`, DropdownMenu's
  `header` and `footer`, and the picker option's `action`; no full inventory
  exists yet. Each conforms by naming the part, with no API change.
- INV18: shipped props that configure a subcomponent's label or target, such
  as TopNavMegaMenuFeaturedCard's `linkLabel` and `linkHref` and
  TopNavHeading's `logoLabel`, conform only through replacement under INV9.
- INV23: the `@astryx/no-raw-private-attribute` rule runs with a baseline of
  the sites that predate it, and no owner module exists yet; public-API review
  covers what the rule cannot see: Changesets, component `.doc.mjs` files (the
  lint does not reach them), and names assembled from the namespace with `+` or reached in a template
  through anything but `dataAttrNamespace` or `NAMESPACE` (a member access, an
  aliased import, `classPrefix`), and names read or written through
  `element.dataset`. The `data-astryx-press` selector is copied in 14 Core files.
  Other private attributes still written at their sites include
  `data-astryx-popover-fallback-close` and DropdownMenu's
  `data-astryx-submenu-regions`, which Popover and DropdownMenuSubMenu also read
  at runtime; `data-astryx-table-pinned` and `data-astryx-cell-gliding`, each
  named in two files; `data-astryx-scrolling`, read but never written;
  DropdownMenu's `data-astryx-submenu-host`; the Chat composer's
  `data-astryx-dictation-interim`; and RichText's
  `data-astryx-richtext-code-syntax`. No full inventory exists yet. Each
  conforms by moving into an owner module in its own package, with a runtime
  reader from that module where its package reads the attribute in code. Lab's
  Schedule reads Core's `data-astryx-popover-fallback-close`, and conforms
  through Core's public API or an attribute Lab owns.

These gaps are named here rather than treating partial checks as complete proof.
