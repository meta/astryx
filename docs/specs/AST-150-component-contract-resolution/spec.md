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
owners: [cixzhang]
affects_architecture: []
affects_families: []
affects_contributing: []
affects_consumer_docs: []
---

# Component contract resolution system spec

<!-- Describe the system, not the project: present tense, what it does. No proposals, history, pull requests, research, or project status (what is built so far, what goes first) in the record. A requirement gap reads `<FR or INV id> gap: <observable mismatch>`; one line such as `Status: in progress` may say the record is still in progress. See docs/contributing/spec-writing.md and report its rubric results in the pull request. -->

## Intent

A person gets each Astryx component in the best form the device in front of
them can give right now, with the same meaning, words, states, and
accessibility everywhere. A Button is pressed with a finger on a phone, a face
button on a handheld, and a tap on the temple of a pair of glasses; a Slider is
dragged, turned with a crank, or stepped with a D-pad; a Dialog is a sheet, a
card in the lens, or one spoken turn. When an input attaches or leaves during a
session, the component changes form without losing the person's value, focus,
or place.

This record owns how a component is resolved: what the device brings, what the
UI systems bring, how the two resolve to one baseline form, how each
implementation refines that baseline for its platform, and how the baseline
changes over time and during a session. It builds on the core and platform
contracts of `spec:AST-082` and the theme conditions of `spec:AST-012`, and it
restates neither.

## Non-goals

- The syntax of a contract block and the check that validates it.
- How packages split by platform, which platform props exist, and how a
  platform's types are exposed: `spec:AST-082/FR3` to `spec:AST-082/FR8`.
- The syntax of theme conditions and rules: `spec:AST-012/FR2` to
  `spec:AST-012/FR7`.
- Any particular device, product, or runtime. A device appears in this record
  only as its facets.
- Equivalent internal implementations remain valid when they satisfy this
  contract.
- Internal modules, files, function names, algorithms, data structures, storage
  layouts, manifests, journals, locks, transaction protocols, and CI job/workflow
  topology belong in architecture or implementation unless callers or
  interoperating systems intentionally depend on that exact mechanism as a public
  protocol. In that case, state who depends on it and why an equivalent
  implementation would not satisfy the contract.

## Requirements

The requirements follow the five parts of a resolution: device inputs, UI
system inputs, resolution to the baseline, implementation refinement, and
change over time. Each part ends with the same three devices, so one example
can be followed through the whole record:

| Device         | Inputs                                                     | Outputs                                                      |
| -------------- | ---------------------------------------------------------- | ------------------------------------------------------------ |
| Phone          | multi-touch screen (coarse, direct, 10 contacts)           | full-colour emissive rectangle, haptics, audio               |
| Crank handheld | face buttons, D-pad, a crank (stepped, endless, detents)   | small one-bit reflective rectangle, a buzzer                 |
| Glasses        | a temple touchpad (relative, 1 dimension), a button, voice | additive see-through lens, small visual angle, private audio |

### Device inputs

- **FR1 — A device is its facets, never its name.** A device describes what it
  takes in and puts out as facets, so a new device needs no change in Astryx:
  - **Inputs.** Each input is a signal with facets: dimensions (0 for a press,
    1, 2, or 3), reference (absolute position or relative movement),
    resolution (continuous or stepped), bounds (bounded or endless),
    persistence (momentary or latching), spatial (targets a point or not),
    precision (fine or coarse), contact (direct on the output, indirect, or
    none), the number of simultaneous contacts, and whether it carries
    language.
  - **Outputs.** Each output is facets: shape (rectangle or round), size
    (logical size, physical width, and viewing distance, so legibility is a
    visual angle), light (emissive, reflective, or additive see-through, where
    black is transparent), colour depth (one bit, grayscale levels, or full),
    refresh (fast, or slow with ghosting), contrast range, audio channels,
    haptic fidelity (none, buzz, or detents), and audience (private to the
    holder, shared, or unknown, which is treated as shared).
  - **No named categories.** No contract names a device category or preset. A
    component's need is a composition of facet conditions, such as "room for a
    layer: at least 32 comfortable characters and 8 lines".

- **FR2 — Inputs reach components as intents.** A device turns each input into
  intents: fixed intents per actuation, rotary adjust or scroll, pointer target
  then commit (with hover only when the hardware hovers), targeting by
  accessible name, or scanning. Targeting is derived from the inputs: pointer,
  focus, name, scan, or none; with none, a context route (primary action, next,
  previous, dismiss) reaches each component through its declared sequential
  form. Reserved roles (home, power, volume, talk) never reach a component. A
  press played over time (long, double) or held with another input (a chord)
  reaches a component only when the device gives it to components.

- **FR3 — The person's preferences stay on the device.** The screen reader,
  reduced motion, and the person's other outcome expectations (perception,
  motor and timing, cognitive, language, situational) are device facts that
  resolution reads. Only the preferences that change a candidate affect
  resolution, and none of them leaves the device.

Example: the crank is one stepped, endless, non-spatial dimension with
detents; the glasses lens is additive see-through at a small visual angle, so
a dark fill vanishes and only about 20 characters fit on a comfortable line;
the phone's touch screen is coarse and direct with ten contacts.

### UI system inputs

- **FR4 — A component brings its definition in three layers.** Each component's
  core contract (`spec:AST-082/FR3`) carries:
  - **Behavior:** its states, the events it takes, the modules it composes
    (focus movement, layers, choice, press and slide), and the props that feed
    them.
  - **Structure and anatomy:** its parts, each part's role, name source,
    reflected states, and the content it is filled by, and the theme target each
    part carries.
  - **Visuals:** the theme intents its parts request, such as emphasis, type
    level, radius, and density. A request names a role, never a value.

- **FR5 — Systems and themes provide capabilities; components never read
  structure from them.** The app's systems provide behavior capabilities:
  focus scope, input modality (`architecture:interaction-modality`), layers,
  announcements, gestures, scroll, text entry, and internationalization (one
  provider for locale, direction, calendar, and translation). The theme provides
  visual capabilities: the variants it offers, type levels, emphasis, radius
  scale, spacing steps, motion, elevation, colour roles, and the pixel grid,
  together with the constraints and collapse rules it imposes. A component
  resolves its requests against what is provided. A component that needs a
  system the app does not have is absent or uses its declared fallback.

Example: Button's definition is a press with a busy and a disabled state
(behavior), one root part that is a button named by its visible label and
carries the `button` target (structure), and an emphasis request of primary,
secondary, or ghost (visuals).

### Resolution to the baseline

- **FR6 — Capabilities flow down; needs and constraints flow up.** Resolution
  is one pure function over one tree per context: device, then the systems and
  the theme scope, then layer, container, component, and part. Each node passes
  capabilities down (input and output facets, theme capabilities, system
  capabilities, available size and insets, host contexts) and reports a fixed
  set of needs up (measure and priority, absence and fallback, reach and exits,
  names and theme targets, and unconsumed input). The same contract, device
  facts, and theme always resolve to the same form.

- **FR7 — Each role slot is paired, and every pick has a trace.** A role slot is
  one decision a component makes, such as its presentation, its adjustment, or
  its press feedback. Resolution pairs each slot:
  1. **Availability.** A component whose availability needs are unmet is
     absent on this device, which is not an error; an optional part whose need
     is unmet is an absent part.
  2. **Filter.** Candidates whose needs no input or output meets drop, and the
     protective rules apply (reduced motion, screen reader on).
  3. **Union.** Every compatible input stays live. A Slider is adjusted by
     touch, crank, and D-pad at once.
  4. **Contention.** A pick happens only where something is contended: one
     visible presentation per slot, or one input two components share.
  5. **Rank.** By fit, then effort per typical task, then the input used last,
     then a product or prop preference. An author pin applies after ranking,
     with the floor and the person's preferences above it. A tie no key breaks
     is decided by contract order, and the trace says so.

  Every pick has a trace that names each rule that applied, so a person can see
  why a component took its form.
  The slots and candidates, with each candidate's needs, are the pairing
  block under Pairing candidates; the axes, rules, and regions that rank them
  are the axes block under Pairing axes.

- **FR8 — The contract is a floor, never a ceiling.** Every role slot of every
  component has a floor candidate that any device able to show the component
  can meet, and a component without one fails its check. The floor guarantees
  that every state stays distinguishable, every action stays reachable, and
  every name stays available; it never limits what a platform or device adds
  above it (`spec:AST-082/FR2`).

- **FR9 — Resolution follows the context, not the device.** The same device
  gives different forms as its context changes: orientation, an attached
  input, the screen reader, the available size of a layer, or who can see the
  output. The default anchor reproduces Astryx's pointer and touch presentations
  (`spec:AST-094`) and the compact definition of `spec:AST-012/FR9` exactly.

Example: a Dialog resolves to a centered modal on the phone (coarse direct pointer, room for 32 columns and 8 lines), to a one-bit card with a "Cancel" and "Delete" row on the
crank handheld (no pointer; focus targeting; legible for one thing), and to a
card in the lens on the glasses, or to one spoken turn when no display is
present; its title names it in every form.

### Implementation refinement

- **FR10 — A platform announces its system pieces, and resolution chooses
  between them and drawn forms.** Each platform describes, in its own platform
  record, the system pieces it offers (its native switch, picker, sheet, menu,
  or back gesture), the host features it has, and the props only it adds. For
  each slot, resolution picks the platform's system piece or the drawn form; a
  system piece is chosen only when it meets the slot's floor, and the trace
  records the choice. A platform record only adds: it never removes or narrows a
  core prop, state, or floor candidate.

- **FR11 — An implementation refines above the baseline and proves the same
  outcomes.** Each implementation may refine the baseline for its own situation,
  using any capability its platform offers. A portable contract carries the
  sourced numbers, the rules, the traces with their expected results, and the
  jobs a person does with the component; every implementation passes the same
  traces with the same results, in its own way. Values shaped by one platform,
  such as a browser's attributes, element references, or style escapes, stay in
  that platform's record and never enter the core contract. Generated code is a
  first pass; after it, conformance to the traces is the contract, and the
  component may evolve with the platform's best native solution.

- **FR12 — Visual refinement goes through the theme.** A token value, or an
  override of a theme target the web shares, that belongs to one platform is a
  platform rule of the theme (`spec:AST-012/FR2`); native-only visual intent is
  durable theme configuration (`spec:AST-082/FR10`). A component never gains a
  platform-specific visual prop for it.

Example: on the phone, Switch resolves to the platform's own switch, which
meets the floor, so the trace reads "system piece: switch"; on the crank
handheld no system switch exists, so the drawn switch applies and the trace
reads "drawn: no system piece". Both pass the same trace: press toggles, the
state is announced, and the name stays the label.

### Change over time and during a session

- **FR13 — A platform's baseline improves as its capabilities grow.** When a
  platform gains a capability, its record adds it, and the components whose
  slots it serves resolve to the richer candidate on the next build. Every
  component's traces run again against the new record, and a candidate that
  fails a trace is not used. No core contract changes for a platform to gain a
  capability.

- **FR14 — Device facts change during a session, and mounted components follow
  them.** A module attaching or detaching (a crank, a display, a D-pad, a
  keyboard), an input connecting or disconnecting, the screen reader turning on,
  the orientation changing, connectivity changing, and a lens docking to a
  phone are each a fact change. On each change:
  - the change applies in steps that keep the floor at every step, and a step
    that adds a path comes before a step that removes one;
  - every mounted component resolves again, and only the slots whose choice
    changed update;
  - an interaction in progress finishes on the path it started on while its
    input remains, and an input that leaves ends its interaction, keeping the
    value it set;
  - values, selection, scroll, focus, and open layers carry across; a layer the
    device can no longer show closes and returns focus to its return target;
  - when the focused part leaves the new form, focus moves to the part with the
    same identity, else to the component's container, else to its first
    focusable part;
  - the person hears what changed and how to use it, through the shared
    announcement channel and the active locale;
  - only facts the device already announces leave the device; preferences such
    as the screen reader never do.

Example: a person dragging a Slider on the crank handheld attaches the crank
mid-drag. The drag finishes on touch; then the crank turns the same value with
focus still on the thumb, and they hear "Crank connected: turn to adjust
Volume". When the crank detaches mid-turn, the turn ends at its value and the
D-pad takes over.

### Platform support

- Supported feature/engine floor: every platform that offers a component meets
  its floor candidates (FR8); web, iOS, Android, macOS, and Windows follow
  `spec:AST-082/FR1`.
- Unsupported behavior: a component or part whose needs a device cannot meet is
  absent, with its declared fallback, and never renders broken (FR7).
- Browser evidence: the web passes each component's traces in a real browser,
  at the pointer and touch anchors of `spec:AST-094`.

### Pairing candidates

The role slots FR7 pairs, whether each keeps every candidate that passes
(`union`) or the first that passes in the component's offer order (`pick`),
and each candidate's needs as a condition over the device's facets (FR1). A
component's block offers candidates from this table by slot, and
`pnpm check:contracts` refuses an offer this table does not declare.

```astryx
pairing: device-candidates
slots:
  activation: union
  press-feedback: pick
  focus-indication: pick
  value-adjustment: union
  tip-trigger: union
  tip-presentation: pick
  presentation: pick
  dismissal: union
  focus-scope: pick
  row-actions: union
  reordering: union
  zoom: union
  pan: union
  text-entry: union
  notice-reach: pick
  scroll-input: union
  scroll-motion: pick
  table-focus: pick
  transfer: union
  scrub: union
  media-progress: pick
  date-pick: union
  palette-open: union
  chart-reading: pick
  chart-encoding: pick
  chart-output: pick
  chat-send: union
  chat-incoming: pick
  map-pins: pick
candidates:
  direct-press:
    slot: activation
    fit: 3
    effort: 1
    needs: {set: device.pointer}
    doc: Press it where it is.
  focus-activate:
    slot: activation
    fit: 2
    effort: 2
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
    doc: 'The floor: works with move focus and activate alone.'
  spoken-name:
    slot: activation
    fit: 1
    effort: 1
    needs: {set: device.language}
    doc: 'Voice: the accessible name is the target.'
  hover-overlay+press-overlay:
    slot: press-feedback
    fit: 3
    needs:
      all:
        - {set: device.intent.hover}
        - {set: device.display}
        - any:
            - is: [device.display.color, gray]
            - is: [device.display.color, full]
        - is: [device.display.refresh, fast]
        - not:
            is: [device.display.light, additive]
    doc: 'Fine pointers: hover tint, press tint at once.'
  press-overlay:
    slot: press-feedback
    fit: 2
    needs:
      all:
        - {set: device.intent.press}
        - {set: device.display}
        - any:
            - is: [device.display.color, gray]
            - is: [device.display.color, full]
        - is: [device.display.refresh, fast]
        - not:
            is: [device.display.light, additive]
    doc: 'Touch and buttons: press tint on the control profile.'
  press-invert:
    slot: press-feedback
    fit: 1
    needs:
      all:
        - {set: device.intent.press}
        - {set: device.display}
    doc: 'One bit, no motion: invert while pressed.'
  activate-flash:
    slot: press-feedback
    fit: 0
    needs:
      all:
        - {set: device.intent.activate}
        - {set: device.display}
    doc: 'The floor: a brief inversion when the action commits.'
  earcon:
    slot: press-feedback
    fit: 0
    needs:
      any:
        - {set: device.audio}
        - any:
            - is: [device.haptics, buzz]
            - is: [device.haptics, detents]
    doc: 'Screenless: a sound or a haptic tick marks the press.'
  focus-ring-on-keys:
    slot: focus-indication
    fit: 2
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.display}
        - any:
            - is: [device.display.color, gray]
            - is: [device.display.color, full]
    doc: Shows focus whenever the last input was not pointing.
  focus-invert:
    slot: focus-indication
    fit: 1
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.display}
    doc: 'One bit: invert the focused element.'
  no-focus-indication:
    slot: focus-indication
    fit: 0
    needs: {always: true}
    doc: Pointer-only or screenless surfaces.
  assistive-adjust:
    slot: value-adjustment
    fit: 4
    effort: 10
    needs:
      all:
        - {set: device.assistive-tech}
        - {set: device.intent.named-action}
    doc: 'Screen readers and scanning: increment and decrement directly, no engage step.'
  drag-by-travel:
    slot: value-adjustment
    fit: 3
    effort: 1
    needs:
      all:
        - {set: device.pointer}
        - {set: device.intent.set-value}
    doc: Drag the thumb by its travel (it never jumps); tap the track to set.
  rotary:
    slot: value-adjustment
    fit: 3
    effort: 1
    needs: {set: device.intent.adjust-continuous}
    doc: 'Crank, crown or twist: fine relative control, no engage.'
  step-keys:
    slot: value-adjustment
    fit: 2
    effort: 10
    needs: {set: device.intent.adjust-step}
    doc: Dedicated step keys.
  engage-then-step:
    slot: value-adjustment
    fit: 1
    effort: 12
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
    doc: 'The floor: activate to engage, directions step, activate keeps, back reverts.'
  page-keys:
    slot: value-adjustment
    fit: 0
    effort: 2
    needs: {set: device.intent.adjust-page}
    doc: 'Page keys: coarse steps only.'
  spoken-set:
    slot: value-adjustment
    fit: 1
    effort: 1
    needs:
      all:
        - {set: device.language}
        - {set: device.intent.set-value}
    doc: '"set to 40".'
  tip-hover-focus:
    slot: tip-trigger
    fit: 4
    needs:
      all:
        - {set: device.intent.hover}
        - {set: device.intent.move-focus}
        - {set: device.display}
        - is: [device.display.refresh, fast]
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: Hover or keyboard focus opens it after the delay.
  tip-hover:
    slot: tip-trigger
    fit: 3
    needs:
      all:
        - {set: device.intent.hover}
        - {set: device.display}
        - is: [device.display.refresh, fast]
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: Hover opens it after the delay.
  tip-focus:
    slot: tip-trigger
    fit: 3
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.display}
        - {set: device.display}
        - is: [device.display.refresh, fast]
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: Focus opens it after the focus delay.
  tip-always:
    slot: tip-trigger
    fit: 1
    needs:
      any:
        - not: {set: device.display}
        - not:
            is: [device.display.refresh, fast]
        - any:
            - below: [device.display.legible-columns, 32]
            - below: [device.display.legible-lines, 8]
    doc: Always shown inline, or read with the trigger.
  tip-described-only:
    slot: tip-trigger
    fit: 0
    needs: {always: true}
    doc: 'The floor: the description on the trigger.'
  tip-overlay:
    slot: tip-presentation
    fit: 3
    needs:
      all:
        - {set: device.display}
        - is: [device.display.refresh, fast]
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: An overlay beside the trigger, hoverable and dismissible.
  tip-inline:
    slot: tip-presentation
    fit: 2
    needs: {set: device.display}
    doc: A hint under the trigger.
  tip-announced:
    slot: tip-presentation
    fit: 1
    needs: {set: device.audio}
    doc: Read with the trigger, as its description.
  centered-modal:
    slot: presentation
    fit: 3
    needs:
      all:
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: A centered surface over a dimmed page, any input.
  lens-card:
    slot: presentation
    fit: 2
    needs:
      any:
        - below: [device.display.legible-columns, 32]
        - below: [device.display.legible-lines, 8]
    doc: One option at a time, step for the next.
  full-screen-focus:
    slot: presentation
    fit: 1
    needs: {set: device.display}
    doc: 'The floor: a full-screen list that directions, activate and one switch can drive.'
  spoken:
    slot: presentation
    fit: 0
    needs: {set: device.audio}
    doc: 'Screenless: read the title and options, then listen.'
  back-input:
    slot: dismissal
    fit: 3
    needs: {set: device.intent.dismiss}
    doc: The device's own back, whatever plays it.
  outside-press:
    slot: dismissal
    fit: 2
    needs: {set: device.pointer}
    doc: Tap outside or on the scrim.
  close-control:
    slot: dismissal
    fit: 1
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
        - {set: device.display}
    presents: [close-control]
    doc: 'The floor: a close control focus can reach.'
  focus-region:
    slot: focus-scope
    fit: 2
    needs: {set: device.display}
    doc: Focus moves in, wraps inside, returns on close.
  conversation-turn:
    slot: focus-scope
    fit: 1
    needs: {set: device.audio}
    doc: 'Screenless: holds the conversation, then gives it back.'
  anchored-popover:
    slot: presentation
    fit: 3
    needs:
      all:
        - {set: device.pointer}
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: Beside its trigger; the pointer reaches it where it is.
  bottom-sheet:
    slot: presentation
    fit: 4
    needs:
      all:
        - {set: device.pointer.coarse}
        - any:
            - below: [device.display.width, 768]
            - below: [device.display.height, 500]
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: Thumb reach from the bottom edge; drags to dismiss.
  drag-to-dismiss:
    slot: dismissal
    fit: 2
    needs: {set: device.pointer}
    presents: [handle]
    doc: Pull the sheet down; never the only way.
  menu-scope:
    slot: focus-scope
    fit: 3
    needs: {set: device.display}
    doc: Arrows move inside; Tab closes and moves on.
  assistive-actions:
    slot: row-actions
    fit: 4
    needs:
      all:
        - {set: device.assistive-tech}
        - {set: device.intent.named-action}
    doc: 'Screen readers and scanning: the actions menu.'
  swipe-reveal:
    slot: row-actions
    fit: 3
    needs: {set: device.pointer.coarse}
    doc: Swipe the row to uncover its actions.
  more-input:
    slot: row-actions
    fit: 2
    needs:
      all:
        - {set: device.intent.named-action}
        - {set: device.display}
        - any:
            - {set: device.intent.move-focus}
            - not: {set: device.language}
    doc: The device's more input lists the row's actions.
  actions-control:
    slot: row-actions
    fit: 1
    needs:
      all:
        - any:
            - {set: device.intent.move-focus}
            - {set: device.pointer}
        - {set: device.intent.activate}
        - {set: device.display}
    doc: 'The floor: a more-actions control focus or a pointer can reach.'
  spoken-actions:
    slot: row-actions
    fit: 0
    needs: {set: device.language}
    doc: Say "archive Milk".
  assistive-move:
    slot: reordering
    fit: 4
    needs:
      all:
        - {set: device.assistive-tech}
        - {set: device.intent.named-action}
    doc: 'Screen readers and scanning: move up and move down actions.'
  drag-handle:
    slot: reordering
    fit: 3
    needs:
      all:
        - {set: device.pointer}
        - {set: device.intent.set-value}
    doc: Drag the row by its handle.
  rotary-step:
    slot: reordering
    fit: 3
    needs:
      all:
        - {set: device.intent.activate}
        - {set: device.intent.adjust-continuous}
    doc: Engage, then turn to move the item.
  reorder-mode:
    slot: reordering
    fit: 2
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
    doc: 'The floor: engage, step with directions, done.'
  spoken-move:
    slot: reordering
    fit: 0
    needs: {set: device.language}
    doc: Say "move Milk to the top".
  assistive-zoom:
    slot: zoom
    fit: 4
    needs:
      all:
        - {set: device.assistive-tech}
        - {set: device.intent.adjust-step}
    doc: 'Screen readers: zoom adjusts like a value.'
  pinch:
    slot: zoom
    fit: 3
    needs:
      all:
        - {set: device.pointer}
        - {set: device.intent.set-value}
    doc: Pinch about the fingers.
  rotary-zoom:
    slot: zoom
    fit: 3
    needs: {set: device.intent.adjust-continuous}
    doc: Turn to zoom continuously.
  zoom-steps:
    slot: zoom
    fit: 2
    needs: {set: device.intent.adjust-step}
    doc: Zoom in and out by steps.
  zoom-controls:
    slot: zoom
    fit: 1
    needs:
      all:
        - any:
            - {set: device.intent.move-focus}
            - {set: device.pointer}
        - {set: device.intent.activate}
        - {set: device.display}
    doc: 'The floor: zoom controls focus or a pointer can reach.'
  spoken-zoom:
    slot: zoom
    fit: 0
    needs: {set: device.language}
    doc: Say "zoom in".
  drag-pan:
    slot: pan
    fit: 3
    needs:
      all:
        - {set: device.pointer}
        - {set: device.intent.set-value}
    doc: Drag the content.
  scroll-pan:
    slot: pan
    fit: 2
    needs: {set: device.intent.scroll}
    doc: Scroll to move the content.
  engaged-directions:
    slot: pan
    fit: 1
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
        - {set: device.display}
    doc: 'The floor: engage, then directions move it.'
  tip-tap:
    slot: tip-trigger
    fit: 3
    needs:
      all:
        - {set: device.pointer.coarse}
        - {set: device.display}
        - {set: device.display}
        - is: [device.display.refresh, fast]
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: A tap opens it; a second tap or a tap outside closes it.
  tip-long-press:
    slot: tip-trigger
    fit: 2
    needs:
      all:
        - {set: device.pointer.coarse}
        - {set: device.display}
        - is: [device.display.refresh, fast]
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: A long press shows it; the tap still acts.
  physical-keys:
    slot: text-entry
    fit: 6
    needs: {set: device.intent.move-focus}
    doc: Type on a keyboard.
  scan-keyboard:
    slot: text-entry
    fit: 5
    needs:
      all:
        - {set: device.assistive-tech}
        - {set: device.display}
    doc: The scan steps rows, then keys.
  touch-keyboard:
    slot: text-entry
    fit: 4
    needs:
      all:
        - {set: device.pointer.coarse}
        - {set: device.display}
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: Tap keys on the screen's keyboard.
  dictation:
    slot: text-entry
    fit: 3
    needs: {set: device.language}
    doc: Say the words.
  character-wheel:
    slot: text-entry
    fit: 2
    needs:
      all:
        - {set: device.intent.adjust-continuous}
        - {set: device.intent.activate}
        - {set: device.display}
    doc: Turn to a letter, press to take it.
  handwriting:
    slot: text-entry
    fit: 2
    needs:
      all:
        - {set: device.pointer.fine}
        - {set: device.display}
    doc: Write with a pen in the field.
  grid-keyboard:
    slot: text-entry
    fit: 1
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
        - {set: device.display}
    doc: Move over an on-screen keyboard and select letters.
  handoff:
    slot: text-entry
    fit: 0
    needs: {always: true}
    doc: Pick a value, or continue on another device.
  notice-scan:
    slot: notice-reach
    fit: 6
    needs: {set: device.assistive-tech}
    doc: The scan offers the toasts as a group.
  notice-landmark:
    slot: notice-reach
    fit: 4
    needs: {set: device.intent.move-focus}
    doc: F6 or the screen reader's landmark jump.
  notice-more:
    slot: notice-reach
    fit: 3
    needs: {set: device.intent.named-action}
    doc: The device's more input opens notifications.
  notice-spoken:
    slot: notice-reach
    fit: 3
    needs: {set: device.language}
    doc: Say notifications.
  notice-direct:
    slot: notice-reach
    fit: 2
    needs:
      all:
        - {set: device.pointer}
        - {set: device.display}
    doc: Tap or click the toast.
  notice-focus-order:
    slot: notice-reach
    fit: 1
    needs: {set: device.intent.move-focus}
    doc: 'The floor: the toasts join the focus order.'
  scroll-scan:
    slot: scroll-input
    fit: 6
    needs: {set: device.assistive-tech}
    doc: The scan offers scroll steps.
  scroll-drag:
    slot: scroll-input
    fit: 4
    needs: {set: device.pointer}
    doc: Drag, wheel or trackpad.
  scroll-rotary:
    slot: scroll-input
    fit: 3
    needs: {set: device.intent.adjust-continuous}
    doc: A crank or crown scrolls by lines.
  scroll-spoken:
    slot: scroll-input
    fit: 3
    needs: {set: device.language}
    doc: Say scroll down, page up, top.
  scroll-steps:
    slot: scroll-input
    fit: 2
    needs:
      any:
        - {set: device.intent.scroll}
        - {set: device.intent.adjust-page}
    doc: Page and arrow keys, a screen reader's scroll.
  scroll-follows-focus:
    slot: scroll-input
    fit: 1
    needs: {set: device.intent.move-focus}
    doc: 'The floor: focus moving to an item reveals it.'
  scroll-smooth:
    slot: scroll-motion
    fit: 2
    needs:
      all:
        - {set: device.display}
        - is: [device.display.refresh, fast]
    doc: Smooth, with momentum.
  scroll-instant:
    slot: scroll-motion
    fit: 1
    needs: {always: true}
    doc: 'Reduced motion: jump to the target.'
  scroll-pages:
    slot: scroll-motion
    fit: 0
    needs: {set: device.display}
    doc: 'A slow display: whole pages, one redraw each.'
  grid-rows:
    slot: table-focus
    fit: 2
    needs: {set: device.intent.move-focus}
    doc: Rows are the stops; the inline-end arrow enters a row's controls.
  grid-cells:
    slot: table-focus
    fit: 1
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.display}
    doc: 'Every cell is a stop: arrows move cell by cell.'
  grid-direct:
    slot: table-focus
    fit: 0
    needs: {always: true}
    doc: 'No focus moves: rows and controls are pressed where they are, or read in order.'
  transfer-scan:
    slot: transfer
    fit: 6
    needs: {set: device.assistive-tech}
    doc: Pick up, scan the valid places, select drops.
  transfer-drag:
    slot: transfer
    fit: 4
    needs: {set: device.pointer}
    doc: Drag onto a highlighted place; autoscroll at edges.
  transfer-rotary:
    slot: transfer
    fit: 3
    needs:
      all:
        - {set: device.intent.adjust-continuous}
        - {set: device.intent.activate}
    doc: A crank steps through the places.
  transfer-spoken:
    slot: transfer
    fit: 3
    needs: {set: device.language}
    doc: Say move Milk to Done.
  transfer-keys:
    slot: transfer
    fit: 2
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
    doc: Pick up, move along and across, drop; Escape cancels.
  transfer-menu:
    slot: transfer
    fit: 1
    needs:
      any:
        - {set: device.intent.activate}
        - {set: device.language}
    doc: A Move to… list of the valid places (the sequential form).
  scrub-scan:
    slot: scrub
    fit: 6
    needs: {set: device.assistive-tech}
    doc: The scan offers skip back, play, skip forward and chapters.
  scrub-drag:
    slot: scrub
    fit: 4
    needs: {set: device.pointer}
    doc: 'Drag the timeline: preview, seek on release.'
  scrub-rotary:
    slot: scrub
    fit: 3
    needs: {set: device.intent.adjust-continuous}
    doc: 'A crank: one detent per chapter.'
  scrub-spoken:
    slot: scrub
    fit: 3
    needs: {set: device.language}
    doc: Say skip 30 seconds, go to 1:20, next chapter.
  scrub-keys:
    slot: scrub
    fit: 2
    needs:
      any:
        - {set: device.intent.adjust-step}
        - {set: device.intent.activate}
    doc: Arrows skip 5 s, Page keys 10 s; skip buttons.
  progress-live:
    slot: media-progress
    fit: 2
    needs:
      all:
        - {set: device.display}
        - is: [device.display.refresh, fast]
    doc: Time and timeline move as it plays.
  progress-still:
    slot: media-progress
    fit: 1
    needs: {set: device.display}
    doc: 'A slow display: redraw on changes a person makes.'
  progress-spoken:
    slot: media-progress
    fit: 0
    needs: {always: true}
    doc: 'No display: the position on request and at chapters.'
  date-scan:
    slot: date-pick
    fit: 6
    needs: {set: device.assistive-tech}
    doc: Scan a week row, then a day.
  date-point:
    slot: date-pick
    fit: 4
    needs:
      all:
        - {set: device.pointer}
        - {set: device.display}
    doc: Press a day in the month grid.
  date-rotary:
    slot: date-pick
    fit: 3
    needs:
      all:
        - {set: device.intent.adjust-continuous}
        - {set: device.intent.activate}
    doc: A crank moves by day (or week), a press picks.
  date-spoken:
    slot: date-pick
    fit: 3
    needs: {set: device.language}
    doc: Say next Tuesday, March 3rd.
  date-grid-keys:
    slot: date-pick
    fit: 2
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
        - {set: device.display}
    doc: Arrows by day and week, Page by month, Enter picks.
  date-choices:
    slot: date-pick
    fit: 0
    needs: {set: device.intent.activate}
    doc: 'The sequential form: a month, then a day.'
  palette-scan:
    slot: palette-open
    fit: 6
    needs: {set: device.assistive-tech}
    doc: A palette step in the scan.
  palette-assistive:
    slot: palette-open
    fit: 5
    needs:
      all:
        - {set: device.assistive-tech}
        - {set: device.intent.named-action}
    doc: A screen reader action opens it.
  palette-chord:
    slot: palette-open
    fit: 4
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.pointer.fine}
    doc: Mod+K on a typing keyboard.
  palette-button:
    slot: palette-open
    fit: 3
    needs:
      all:
        - {set: device.intent.named-action}
        - {set: device.display}
        - any:
            - {set: device.intent.move-focus}
            - not: {set: device.language}
    doc: The device's More or menu button.
  palette-spoken:
    slot: palette-open
    fit: 3
    needs: {set: device.language}
    doc: Say command.
  palette-control:
    slot: palette-open
    fit: 1
    needs:
      all:
        - {set: device.intent.activate}
        - any:
            - {set: device.display}
            - {set: device.audio}
    doc: 'The floor: a control focus can reach opens it (seen or heard).'
  chart-scan:
    slot: chart-reading
    fit: 6
    needs: {set: device.assistive-tech}
    doc: Scan a series, then its points.
  chart-point:
    slot: chart-reading
    fit: 4
    needs:
      all:
        - {set: device.pointer}
        - {set: device.display}
    doc: 'Point at the plot: the nearest x shows.'
  chart-rotary:
    slot: chart-reading
    fit: 3
    needs: {set: device.intent.adjust-continuous}
    doc: 'A crank: one detent per point.'
  chart-spoken:
    slot: chart-reading
    fit: 3
    needs: {set: device.language}
    doc: 'Ask: summary, highest, value at March, compare.'
  chart-keys:
    slot: chart-reading
    fit: 2
    needs: {set: device.intent.move-focus}
    doc: 'Arrows: points along, series across; spoken values.'
  chart-table:
    slot: chart-reading
    fit: 1
    needs: {set: device.display}
    doc: The data table.
  chart-hue:
    slot: chart-encoding
    fit: 1
    needs:
      all:
        - {set: device.display}
        - any:
            - is: [device.display.color, gray]
            - is: [device.display.color, full]
    doc: Hue (shade in grayscale), with dash and marker.
  chart-patterns:
    slot: chart-encoding
    fit: 0
    needs: {set: device.display}
    doc: 'One bit: dash, marker and hatch alone.'
  chart-named:
    slot: chart-encoding
    fit: 0
    needs: {always: true}
    doc: 'No display: each series by its name.'
  chart-plot:
    slot: chart-output
    fit: 2
    needs: {set: device.display}
    doc: The plot.
  chart-glance:
    slot: chart-output
    fit: 1
    needs: {set: device.display}
    doc: 'Room for one thing: one summary line.'
  chart-spoken-summary:
    slot: chart-output
    fit: 0
    needs: {always: true}
    doc: 'No display: the spoken summary.'
  chart-sonified:
    slot: chart-output
    fit: 0
    needs: {set: device.audio}
    doc: 'Tones: pitch by value, pan by x (by choice).'
  send-enter:
    slot: chat-send
    fit: 4
    needs:
      all:
        - {set: device.intent.move-focus}
        - {set: device.pointer.fine}
    doc: Enter sends; Shift+Enter is a new line.
  send-spoken:
    slot: chat-send
    fit: 3
    needs: {set: device.language}
    doc: Say send.
  send-button:
    slot: chat-send
    fit: 1
    needs: {set: device.intent.activate}
    doc: The send button.
  incoming-announced:
    slot: chat-incoming
    fit: 5
    needs: {set: device.assistive-tech}
    doc: Batched polite announcements; never while reading the log or typing.
  incoming-visual:
    slot: chat-incoming
    fit: 1
    needs: {set: device.display}
    doc: The list scrolls and counts unread; nothing announced.
  incoming-spoken:
    slot: chat-incoming
    fit: 0
    needs: {always: true}
    doc: 'No display: every message spoken, batched.'
  pins-list:
    slot: map-pins
    fit: 5
    needs: {set: device.display}
    doc: 'The list: every pin, nearest first; focusing one reveals it.'
  pins-on-map:
    slot: map-pins
    fit: 2
    needs: {set: device.display}
    doc: Pins and clusters as focus items on the map.
  pins-spoken:
    slot: map-pins
    fit: 0
    needs: {always: true}
    doc: 'No display: the region and the nearest places spoken.'
  edge-panel:
    slot: presentation
    fit: 3
    needs:
      all:
        - min: [device.display.legible-columns, 32]
        - min: [device.display.legible-lines, 8]
    doc: A full-height panel from the start or end edge, over the page.
```

### Pairing axes

How FR7 ranks the candidates that pass: each role decides a set of axes, each
axis value has the device conditions it needs, the rules require, forbid, or
prefer values under a condition, and each candidate is a region of the axis
space. A component's block lists the role uses it resolves, in order, with the
values each allows; a role use's label names the slots it decides. The
default rules reproduce `spec:AST-094`.

```astryx
axes: device-axes
roles:
  activation:
    axes: [targeting, commit-on, confirmation, select-on]
  press-feedback:
    axes:
      - feedback-visual
      - feedback-audio
      - feedback-haptic
      - feedback-phase
      - feedback-form
      - feedback-timing
      - feedback-release
  focus-indication:
    axes: [focus-shown, focus-form, focus-motion]
  value-adjustment:
    axes: [mapping, capture, granularity, value-channel]
  layer:
    axes:
      - channel
      - anchor
      - extent
      - paging
      - entry
      - modality
      - backdrop
      - dismiss-back
      - dismiss-outside
      - dismiss-drag
      - dismiss-close
  row-actions:
    axes: [actions-trigger, actions-surface]
  tooltip:
    axes: [tip-presentation, tip-hover, tip-focus, tip-touch, tip-entry]
  text-entry:
    axes: [entry-method, entry-confirm]
  notice-reach:
    axes: [notice-reach]
  scrolling:
    axes: [scroll-by, scroll-motion]
  table-focus:
    axes: [grid-focus]
  transfer:
    axes: [transfer-by]
  media:
    axes: [scrub-by, media-progress]
  aim:
    axes: [aim-with, aim-commit]
  date-pick:
    axes: [date-by]
  palette-open:
    axes: [open-by]
  chart:
    axes: [chart-by, chart-encoding, chart-output]
  chat-send:
    axes: [send-by]
  chat-incoming:
    axes: [incoming-by]
  map:
    axes: [map-pins]
  placement:
    axes: [panel-anchor]
slots:
  activation: {label: activation}
  press-feedback: {label: press feedback}
  focus-indication: {label: focus}
  value-adjustment: {label: value}
  presentation:
    label: layer
    axes: [channel, anchor, extent, paging, entry, modality, backdrop]
  dismissal:
    label: layer
    axes: [dismiss-back, dismiss-outside, dismiss-drag, dismiss-close]
  row-actions: {label: row actions}
  reordering: {label: position}
  zoom: {label: zoom}
  pan: {label: pan}
  tip-trigger:
    label: tooltip
    axes: [tip-hover, tip-focus, tip-touch]
  tip-presentation:
    label: tooltip
    axes: [tip-presentation, tip-entry]
  text-entry: {label: text entry}
  notice-reach: {label: notice reach}
  scroll-input:
    label: scroll
    axes: [scroll-by]
  scroll-motion:
    label: scroll
    axes: [scroll-motion]
  table-focus: {label: table focus}
  transfer: {label: transfer}
  scrub:
    label: media
    axes: [scrub-by]
  media-progress:
    label: media
    axes: [media-progress]
  date-pick: {label: date}
  palette-open: {label: palette open}
  chart-reading:
    label: chart
    axes: [chart-by]
  chart-encoding:
    label: chart
    axes: [chart-encoding]
  chart-output:
    label: chart
    axes: [chart-output]
  chat-send: {label: chat send}
  chat-incoming: {label: chat incoming}
  map-pins:
    label: map
    axes: [map-pins]
dimensions:
  targeting:
    values:
      point:
        needs:
          all:
            - {set: device.pointer}
            - {set: device.display}
      focus:
        needs:
          all:
            - {set: device.intent.move-focus}
            - {set: device.intent.activate}
      name:
        needs: {set: device.language}
    available: {always: true}
  commit-on:
    values:
      release:
        needs: {always: true}
      press:
        needs: {always: true}
    available: {always: true}
  confirmation:
    values:
      no-confirm:
        needs: {always: true}
      dialog:
        needs:
          all:
            - {set: device.intent.activate}
            - {set: device.intent.dismiss}
      hold:
        needs: {set: device.hold-to-activate}
    available: {always: true}
  select-on:
    values:
      on-activate:
        needs: {always: true}
      follows-focus:
        needs: {set: device.intent.move-focus}
    available: {always: true}
  feedback-visual:
    values:
      on:
        needs: {set: device.display}
      off:
        needs: {always: true}
    available: {always: true}
  feedback-audio:
    values:
      off:
        needs: {always: true}
      on:
        needs: {set: device.audio}
    available: {always: true}
  feedback-haptic:
    values:
      off:
        needs: {always: true}
      on:
        needs: {set: device.haptics}
    available: {always: true}
  feedback-phase:
    values:
      hover:
        needs: {set: device.intent.hover}
      press:
        needs: {set: device.intent.press}
      commit:
        needs: {set: device.intent.activate}
    available: {always: true}
  feedback-form:
    values:
      tint:
        needs: {always: true}
      inversion:
        needs: {always: true}
      outline:
        needs: {always: true}
      scale:
        needs: {always: true}
    available:
      is: [axis.feedback-visual, 'on']
  feedback-timing:
    values:
      instant:
        needs: {always: true}
      delayed:
        needs: {always: true}
    available:
      is: [axis.feedback-visual, 'on']
  feedback-release:
    values:
      fade:
        needs: {always: true}
      instant:
        needs: {always: true}
    available:
      is: [axis.feedback-visual, 'on']
  focus-shown:
    values:
      after-keys:
        needs:
          all:
            - {set: device.intent.move-focus}
            - {set: device.display}
      always:
        needs:
          all:
            - {set: device.intent.move-focus}
            - {set: device.display}
      never:
        needs: {always: true}
    available: {always: true}
  focus-form:
    values:
      ring:
        needs: {always: true}
      inversion:
        needs: {always: true}
      fill:
        needs: {always: true}
    available:
      not:
        is: [axis.focus-shown, never]
  focus-motion:
    values:
      animate:
        needs: {always: true}
      still:
        needs: {always: true}
    available:
      not:
        is: [axis.focus-shown, never]
  mapping:
    values:
      absolute:
        needs: {set: device.intent.set-value}
      relative-continuous:
        needs: {set: device.intent.adjust-continuous}
      stepped:
        needs:
          any:
            - {set: device.intent.adjust-step}
            - {set: device.intent.adjust-page}
            - all:
                - {set: device.assistive-tech}
                - any:
                    - {set: device.intent.adjust-step}
                    - {set: device.intent.named-action}
            - all:
                - {set: device.intent.move-focus}
                - {set: device.intent.activate}
    available: {always: true}
  capture:
    values:
      direct:
        needs:
          any:
            - not:
                is: [axis.mapping, stepped]
            - {set: device.sole-focus-target}
            - {set: device.intent.adjust-step}
            - {set: device.intent.adjust-page}
            - all:
                - {set: device.assistive-tech}
                - any:
                    - {set: device.intent.adjust-step}
                    - {set: device.intent.named-action}
      engaged:
        needs:
          all:
            - {set: device.intent.activate}
            - any:
                - not:
                    is: [axis.mapping, stepped]
                - {set: device.intent.move-focus}
    available: {always: true}
  granularity:
    values:
      continuous:
        needs:
          not:
            is: [axis.mapping, stepped]
      unit:
        needs:
          all:
            - is: [axis.mapping, stepped]
            - any:
                - is: [axis.capture, engaged]
                - {set: device.intent.adjust-step}
                - all:
                    - {set: device.assistive-tech}
                    - any:
                        - {set: device.intent.adjust-step}
                        - {set: device.intent.named-action}
                - {set: device.sole-focus-target}
      page:
        needs:
          all:
            - is: [axis.mapping, stepped]
            - {set: device.intent.adjust-page}
    available: {always: true}
  value-channel:
    values:
      visual:
        needs: {set: device.display}
      spoken:
        needs: {set: device.audio}
    available: {always: true}
  channel:
    values:
      visual:
        needs: {set: device.display}
      spoken:
        needs: {set: device.audio}
    available: {always: true}
  anchor:
    values:
      trigger:
        needs:
          all:
            - {set: device.display}
            - {set: device.room-for-a-layer}
      edge:
        needs:
          all:
            - {set: device.display}
            - {set: device.room-for-a-layer}
      center:
        needs:
          all:
            - {set: device.display}
            - {set: device.room-for-a-layer}
      unanchored:
        needs: {always: true}
    available:
      is: [axis.channel, visual]
  extent:
    values:
      fit:
        needs:
          all:
            - {set: device.display}
            - {set: device.room-for-a-layer}
      partial:
        needs:
          all:
            - {set: device.display}
            - {set: device.room-for-a-layer}
      full:
        needs: {always: true}
    available:
      is: [axis.channel, visual]
  paging:
    values:
      scroll:
        needs: {always: true}
      one-at-a-time:
        needs: {always: true}
    available:
      is: [axis.channel, visual]
  entry:
    values:
      from-trigger:
        needs:
          is: [axis.anchor, trigger]
      from-edge:
        needs:
          is: [axis.anchor, edge]
      fade:
        needs: {always: true}
      no-motion:
        needs: {always: true}
    available:
      is: [axis.channel, visual]
  modality:
    values:
      non-modal:
        needs: {always: true}
      modal:
        needs: {always: true}
    available: {always: true}
  backdrop:
    values:
      no-backdrop:
        needs: {always: true}
      clear:
        needs: {always: true}
      dim:
        needs: {always: true}
    available:
      is: [axis.channel, visual]
  dismiss-back:
    values:
      on:
        needs: {set: device.intent.dismiss}
      off:
        needs: {always: true}
    available: {always: true}
  dismiss-outside:
    values:
      on:
        needs:
          all:
            - {set: device.pointer}
            - not:
                is: [axis.extent, full]
      off:
        needs: {always: true}
    available:
      is: [axis.channel, visual]
  dismiss-drag:
    values:
      off:
        needs: {always: true}
      on:
        needs:
          all:
            - {set: device.pointer}
            - any:
                - is: [axis.anchor, edge]
                - is: [axis.extent, full]
    available:
      is: [axis.channel, visual]
  dismiss-close:
    values:
      off:
        needs: {always: true}
      on:
        needs:
          all:
            - any:
                - all:
                    - {set: device.intent.move-focus}
                    - {set: device.intent.activate}
                - all:
                    - {set: device.pointer}
                    - {set: device.intent.activate}
            - {set: device.display}
    available:
      is: [axis.channel, visual]
  actions-trigger:
    values:
      assistive:
        needs:
          all:
            - {set: device.assistive-tech}
            - {set: device.intent.named-action}
      gesture:
        needs:
          all:
            - {set: device.direct-contact}
            - {set: device.display}
      more-key:
        needs:
          all:
            - {set: device.more-input}
            - {set: device.display}
      control:
        needs:
          all:
            - any:
                - all:
                    - {set: device.intent.move-focus}
                    - {set: device.intent.activate}
                - all:
                    - {set: device.pointer}
                    - {set: device.intent.activate}
                    - {set: device.display}
            - any:
                - {set: device.display}
                - {set: device.audio}
      name:
        needs: {set: device.language}
    available: {always: true}
  actions-surface:
    values:
      reveal:
        needs:
          all:
            - is: [axis.actions-trigger, gesture]
            - {set: device.display}
      menu:
        needs: {set: device.display}
      spoken:
        needs: {set: device.audio}
    available: {always: true}
  tip-presentation:
    values:
      overlay:
        needs:
          all:
            - {set: device.display}
            - {set: device.room-for-a-layer}
            - not: {set: device.slow-refresh}
      inline:
        needs: {set: device.display}
      announced:
        needs:
          any:
            - {set: device.audio}
            - {set: device.assistive-tech}
    available: {always: true}
  tip-hover:
    values:
      on:
        needs: {set: device.intent.hover}
      off:
        needs: {always: true}
    available:
      is: [axis.tip-presentation, overlay]
  tip-focus:
    values:
      on:
        needs:
          all:
            - {set: device.intent.move-focus}
            - {set: device.display}
      off:
        needs: {always: true}
    available:
      is: [axis.tip-presentation, overlay]
  tip-touch:
    values:
      off:
        needs: {always: true}
      tap:
        needs:
          all:
            - {set: device.direct-contact}
            - {set: device.display}
      long-press:
        needs:
          all:
            - {set: device.direct-contact}
            - {set: device.display}
    available:
      is: [axis.tip-presentation, overlay]
  tip-entry:
    values:
      fade:
        needs: {always: true}
      no-motion:
        needs: {always: true}
    available:
      is: [axis.tip-presentation, overlay]
  entry-method:
    values:
      physical-keys:
        needs: {set: device.types-characters}
      touch-keyboard:
        needs:
          all:
            - {set: device.direct-contact}
            - {set: device.display}
            - {set: device.room-for-a-layer}
      handwriting:
        needs:
          all:
            - {set: device.stylus}
            - {set: device.display}
      grid-keyboard:
        needs:
          all:
            - all:
                - {set: device.intent.move-focus}
                - {set: device.intent.activate}
            - {set: device.display}
            - not: {set: device.room-for-one-thing}
      character-wheel:
        needs:
          all:
            - {set: device.continuous-relative}
            - {set: device.intent.activate}
            - {set: device.display}
      scan-keyboard:
        needs:
          all:
            - {set: device.scanning}
            - {set: device.display}
      dictation:
        needs: {set: device.language}
      handoff:
        needs: {always: true}
    available: {always: true}
  entry-confirm:
    values:
      off:
        needs: {always: true}
      read-back:
        needs: {set: device.audio}
    available: {always: true}
  notice-reach:
    values:
      direct:
        needs:
          all:
            - {set: device.pointer}
            - {set: device.display}
      landmark-key:
        needs:
          any:
            - {set: device.types-characters}
            - {set: device.assistive-tech}
      scan-group:
        needs: {set: device.scanning}
      more-key:
        needs: {set: device.more-input}
      spoken:
        needs: {set: device.language}
      focus-order:
        needs: {set: device.intent.move-focus}
    available: {always: true}
  scroll-by:
    values:
      point:
        needs: {set: device.pointer}
      relative-continuous:
        needs: {set: device.continuous-relative}
      stepped:
        needs:
          any:
            - {set: device.intent.scroll}
            - {set: device.intent.adjust-page}
      spoken:
        needs: {set: device.language}
      scan-group:
        needs: {set: device.scanning}
      follows-focus:
        needs: {set: device.intent.move-focus}
    available: {always: true}
  scroll-motion:
    values:
      animate:
        needs:
          all:
            - {set: device.display}
            - not: {set: device.slow-refresh}
      instant:
        needs: {always: true}
      page:
        needs: {set: device.display}
    available: {always: true}
  grid-focus:
    values:
      rows:
        needs: {set: device.intent.move-focus}
      cells:
        needs:
          all:
            - {set: device.intent.move-focus}
            - {set: device.display}
      direct:
        needs: {always: true}
    available: {always: true}
  transfer-by:
    values:
      point:
        needs: {set: device.pointer}
      stepped:
        needs:
          all:
            - {set: device.intent.move-focus}
            - {set: device.intent.activate}
      spoken:
        needs: {set: device.language}
      scan-group:
        needs: {set: device.scanning}
      relative-continuous:
        needs:
          all:
            - {set: device.continuous-relative}
            - {set: device.intent.activate}
      menu:
        needs:
          any:
            - {set: device.intent.activate}
            - {set: device.language}
    available: {always: true}
  scrub-by:
    values:
      point:
        needs: {set: device.pointer}
      stepped:
        needs:
          any:
            - {set: device.intent.adjust-step}
            - {set: device.intent.activate}
      relative-continuous:
        needs: {set: device.continuous-relative}
      spoken:
        needs: {set: device.language}
      scan-group:
        needs: {set: device.scanning}
    available: {always: true}
  media-progress:
    values:
      animate:
        needs:
          all:
            - {set: device.display}
            - not: {set: device.slow-refresh}
      still:
        needs: {set: device.display}
      spoken:
        needs: {always: true}
    available: {always: true}
  aim-with:
    values:
      point:
        needs:
          all:
            - {set: device.pointer}
            - {set: device.display}
      focus:
        needs: {set: device.intent.move-focus}
      scan-group:
        needs:
          any:
            - {set: device.scanning}
            - all:
                - {set: device.intent.activate}
                - {set: device.display}
      name:
        needs: {set: device.language}
    available: {always: true}
  aim-commit:
    values:
      press:
        needs: {set: device.intent.activate}
      hold:
        needs:
          is: [axis.aim-with, point]
    available: {always: true}
  date-by:
    values:
      point:
        needs:
          all:
            - {set: device.pointer}
            - {set: device.display}
            - {set: device.intent.activate}
      focus:
        needs:
          all:
            - {set: device.intent.move-focus}
            - {set: device.intent.activate}
            - {set: device.display}
      relative-continuous:
        needs:
          all:
            - {set: device.continuous-relative}
            - {set: device.intent.activate}
      spoken:
        needs: {set: device.language}
      scan-group:
        needs: {set: device.scanning}
      menu:
        needs:
          any:
            - {set: device.intent.activate}
            - {set: device.language}
    available: {always: true}
  open-by:
    values:
      physical-keys:
        needs: {set: device.types-characters}
      more-key:
        needs:
          all:
            - {set: device.more-input}
            - {set: device.display}
      spoken:
        needs: {set: device.language}
      scan-group:
        needs: {set: device.scanning}
      assistive:
        needs:
          all:
            - {set: device.assistive-tech}
            - {set: device.intent.named-action}
      control:
        needs:
          all:
            - {set: device.intent.activate}
            - any:
                - {set: device.display}
                - {set: device.audio}
    available: {always: true}
  chart-by:
    values:
      point:
        needs:
          all:
            - {set: device.pointer}
            - {set: device.display}
      focus:
        needs: {set: device.intent.move-focus}
      relative-continuous:
        needs: {set: device.continuous-relative}
      scan-group:
        needs: {set: device.scanning}
      spoken:
        needs: {set: device.language}
      menu:
        needs: {set: device.display}
    available: {always: true}
  chart-encoding:
    values:
      fill:
        needs:
          all:
            - {set: device.display}
            - not: {set: device.one-bit}
            - not: {set: device.low-color}
      outline:
        needs: {set: device.display}
      name:
        needs: {always: true}
    available: {always: true}
  chart-output:
    values:
      visual:
        needs:
          all:
            - {set: device.display}
            - not: {set: device.room-for-one-thing}
      summary:
        needs: {set: device.display}
      spoken:
        needs: {always: true}
      sonified:
        needs: {set: device.audio}
    available: {always: true}
  send-by:
    values:
      physical-keys:
        needs: {set: device.types-characters}
      spoken:
        needs: {set: device.language}
      control:
        needs: {set: device.intent.activate}
    available: {always: true}
  incoming-by:
    values:
      visual:
        needs: {set: device.display}
      announced:
        needs:
          all:
            - {set: device.assistive-tech}
            - not: {set: device.scanning}
      spoken:
        needs: {always: true}
    available: {always: true}
  map-pins:
    values:
      menu:
        needs: {set: device.display}
      visual:
        needs:
          all:
            - {set: device.display}
            - not: {set: device.room-for-one-thing}
      spoken:
        needs: {always: true}
    available: {always: true}
  panel-anchor:
    values:
      screen:
        needs:
          all:
            - {set: device.display}
            - not: {set: device.head-worn}
      head:
        needs: {set: device.head-worn}
      world:
        needs: {set: device.world-frame}
    available: {always: true}
rules:
  - axis: targeting
    when: {set: device.assistive-tech}
    prefer: [focus]
    weight: 2
    why: Assistive tech moves focus, then activates.
  - axis: confirmation
    when:
      all:
        - {set: device.hold-to-activate}
        - not: {set: device.pointer}
    prefer: [hold]
    weight: 2
    why: 'Nothing points and a press holds: confirm in place, with no extra screen.'
  - axis: confirmation
    when: {set: device.assistive-tech}
    prefer: [dialog]
    weight: 3
    why: 'Assistive tech confirms in a dialog: a hold is hard to time.'
  - axis: confirmation
    when: {set: device.spoken-now}
    prefer: [dialog]
    weight: 4
    why: 'A spoken command confirms in a dialog: a misheard name must not destroy.'
  - axis: select-on
    when: {set: device.scanning}
    forbid: [follows-focus]
    why: 'Scanning moves focus by itself: an option is chosen only when the switch selects it.'
  - axis: feedback-audio
    when:
      not: {set: device.display}
    prefer: ['on']
    weight: 1
    why: 'No display: a sound marks the press.'
  - axis: feedback-haptic
    when:
      all:
        - not: {set: device.display}
        - not: {set: device.audio}
    prefer: ['on']
    weight: 1
    why: 'No display or audio: a tap marks the press.'
  - axis: feedback-phase
    when:
      any:
        - {set: device.low-color}
        - {set: device.slow-refresh}
        - {set: device.see-through}
    forbid: [hover]
    why: 'No tint possible: a hover would read as a press.'
  - axis: feedback-form
    when:
      any:
        - {set: device.low-color}
        - {set: device.slow-refresh}
        - {set: device.see-through}
    forbid: [tint]
    why: 'Under 16 tones, slow refresh or a see-through lens: no tints; invert.'
  - axis: feedback-form
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    forbid: [scale]
    why: 'Reduced motion or slow refresh: no scaling.'
  - axis: feedback-timing
    when: {set: device.slow-refresh}
    require: [instant]
    why: 'Slow refresh: show it at once.'
  - axis: feedback-release
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    require: [instant]
    why: 'Reduced motion or slow refresh: no fade.'
  - axis: focus-shown
    when:
      not: {set: device.pointer}
    prefer: [always]
    weight: 1
    why: 'No pointer: focus is the only cursor.'
  - axis: focus-form
    when: {set: device.low-color}
    forbid: [ring, fill]
    why: 'Under 16 tones: invert the focused element.'
  - axis: focus-motion
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    require: [still]
    why: 'Reduced motion or slow refresh: focus jumps.'
  - axis: mapping
    when: {set: device.assistive-tech}
    prefer: [stepped]
    weight: 4
    why: Assistive tech increments and decrements.
  - axis: mapping
    when: {set: device.pointer}
    prefer: [absolute]
    weight: 3
    why: A pointer drags the thumb.
  - axis: mapping
    when: {set: device.continuous-relative}
    prefer: [relative-continuous]
    weight: 3
    why: 'Crank, crown or twist: fine relative control.'
  - axis: mapping
    when:
      all:
        - {set: device.coarse-pointer}
        - {set: device.room-for-one-thing}
    prefer: [relative-continuous]
    weight: 1
    why: 'Tiny screen: a finger covers what it adjusts.'
  - axis: capture
    when:
      all:
        - is: [axis.mapping, stepped]
        - not: {set: device.intent.adjust-step}
        - not:
            all:
              - {set: device.assistive-tech}
              - any:
                  - {set: device.intent.adjust-step}
                  - {set: device.intent.named-action}
    prefer: [engaged]
    weight: 1
    why: 'Page-only keys never outrank fine steps: engage for unit steps.'
  - axis: channel
    when:
      not: {set: device.display}
    require: [spoken]
    why: 'No display: read it, then listen.'
  - axis: extent
    when:
      is: [axis.anchor, trigger]
    require: [fit]
    why: 'Beside its trigger: fit the content.'
  - axis: extent
    when:
      is: [axis.anchor, edge]
    require: [partial, full]
    why: 'From an edge: part of the screen.'
  - axis: extent
    when:
      is: [axis.anchor, edge]
    prefer: [partial]
    weight: 1
    why: 'From an edge: part of the screen.'
  - axis: extent
    when:
      is: [axis.anchor, center]
    require: [fit]
    why: 'Centered: fit the content.'
  - axis: extent
    when:
      is: [axis.anchor, unanchored]
    require: [full]
    why: 'Unanchored: the whole screen.'
  - axis: paging
    when: {set: device.room-for-one-thing}
    prefer: [one-at-a-time]
    weight: 1
    why: 'Room for one thing: one item at a time.'
  - axis: entry
    when:
      is: [axis.anchor, trigger]
    prefer: [from-trigger]
    weight: 2
    why: Grows from its trigger.
  - axis: entry
    when:
      is: [axis.anchor, edge]
    prefer: [from-edge]
    weight: 2
    why: Slides from its edge.
  - axis: entry
    when:
      any:
        - is: [axis.anchor, center]
        - is: [axis.anchor, unanchored]
    prefer: [fade]
    weight: 1
    why: 'No origin: fades in.'
  - axis: entry
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    require: [no-motion]
    why: 'Reduced motion or slow refresh: appears at once.'
  - axis: modality
    when:
      is: [axis.anchor, edge]
    prefer: [modal]
    weight: 1
    why: A sheet covers the page.
  - axis: modality
    when:
      is: [axis.extent, full]
    require: [modal]
    why: 'The whole screen: nothing behind is reachable.'
  - axis: backdrop
    when:
      any:
        - is: [axis.modality, non-modal]
        - is: [axis.extent, full]
    require: [no-backdrop]
    why: 'Non-modal or full screen: nothing to dim.'
  - axis: backdrop
    when:
      is: [axis.modality, modal]
    prefer: [dim]
    weight: 2
    why: 'Modal: dim the page behind.'
  - axis: backdrop
    when:
      is: [axis.modality, modal]
    prefer: [clear]
    weight: 1
    why: 'Modal: block the page behind.'
  - axis: backdrop
    when:
      any:
        - {set: device.see-through}
        - {set: device.one-bit}
    forbid: [dim]
    why: 'See-through or 1-bit: no dark scrim.'
  - axis: dismiss-drag
    when:
      is: [axis.anchor, edge]
    prefer: ['on']
    weight: 1
    why: 'From an edge: drag it back to dismiss.'
  - axis: actions-trigger
    when: {set: device.assistive-tech}
    prefer: [assistive]
    weight: 4
    why: Assistive tech lists the row's actions (AST-057 AR1).
  - axis: actions-trigger
    when: {set: device.direct-contact}
    prefer: [gesture]
    weight: 3
    why: A finger or pen on the screen swipes the row; a mouse never swipes (AST-057 AR2).
  - axis: actions-trigger
    when: {set: device.more-input}
    prefer: [more-key]
    weight: 2
    why: The device's more input lists the actions.
  - axis: actions-trigger
    when: {always: true}
    prefer: [control]
    weight: 1
    why: A more-actions control focus can reach (AST-057 AR3).
  - axis: actions-surface
    when:
      is: [axis.actions-trigger, gesture]
    require: [reveal]
    why: A swipe uncovers the actions in the row.
  - axis: actions-surface
    when:
      not: {set: device.display}
    require: [spoken]
    why: 'No display: read the actions.'
  - axis: extent
    when: {set: device.shared-surface}
    forbid: [full]
    why: 'Shared surface: never take the whole screen.'
  - axis: modality
    when: {set: device.shared-surface}
    forbid: [modal]
    why: 'Shared surface: never block the other person.'
  - axis: anchor
    when: {set: device.shared-surface}
    prefer: [trigger]
    weight: 2
    why: 'Shared surface: stay beside the person who opened it.'
  - axis: dismiss-close
    when:
      not:
        any:
          - is: [axis.dismiss-back, 'on']
          - is: [axis.dismiss-outside, 'on']
          - is: [axis.dismiss-drag, 'on']
    require: ['on']
    why: 'No other way out: show a close control.'
  - axis: tip-presentation
    when: {always: true}
    prefer: [overlay]
    weight: 3
    why: Beside its trigger, hoverable and dismissible (Tooltip FR1, AR2).
  - axis: tip-presentation
    when: {set: device.display}
    prefer: [inline]
    weight: 1
    why: 'No room for an overlay, or a slow display: shown inline under the trigger.'
  - axis: tip-hover
    when: {set: device.intent.hover}
    prefer: ['on']
    weight: 3
    why: A hovering pointer opens it after the delay (Tooltip FR3).
  - axis: tip-focus
    when: {set: device.intent.move-focus}
    prefer: ['on']
    weight: 3
    why: Keyboard and D-pad focus opens it (Tooltip FR4).
  - axis: tip-touch
    when: {set: device.direct-contact}
    prefer: [tap]
    weight: 3
    why: A tap on a trigger that performs no action opens it (Tooltip FR5).
  - axis: tip-entry
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    require: [no-motion]
    why: 'Reduced motion or a slow display: appears without travel.'
  - axis: entry-method
    when: {set: device.types-characters}
    prefer: [physical-keys]
    weight: 6
    why: A keyboard types.
  - axis: entry-method
    when: {set: device.scanning}
    prefer: [scan-keyboard]
    weight: 5
    why: One switch scans a keyboard by rows.
  - axis: entry-method
    when: {set: device.direct-contact}
    prefer: [touch-keyboard]
    weight: 4
    why: A finger on the screen types on its keyboard.
  - axis: entry-method
    when: {set: device.language}
    prefer: [dictation]
    weight: 3
    why: Say the words; the field reads them back.
  - axis: entry-method
    when: {set: device.continuous-relative}
    prefer: [character-wheel]
    weight: 2
    why: A crank or crown turns through the letters.
  - axis: entry-method
    when: {set: device.stylus}
    prefer: [handwriting]
    weight: 2
    why: A pen writes in the field.
  - axis: entry-method
    when: {always: true}
    prefer: [grid-keyboard]
    weight: 1
    why: A D-pad moves over an on-screen keyboard.
  - axis: entry-confirm
    when:
      any:
        - not: {set: device.display}
        - {set: device.assistive-tech}
    prefer: [read-back]
    weight: 3
    why: 'The person cannot see what was entered: read it back.'
  - axis: entry-confirm
    when:
      is: [axis.entry-method, dictation]
    prefer: [read-back]
    weight: 2
    why: Dictation confirms what it heard.
  - axis: notice-reach
    when: {set: device.scanning}
    prefer: [scan-group]
    weight: 6
    why: The scan offers the toasts as a group.
  - axis: notice-reach
    when: {set: device.assistive-tech}
    prefer: [landmark-key]
    weight: 5
    why: A screen reader jumps to the notifications region.
  - axis: notice-reach
    when: {set: device.types-characters}
    prefer: [landmark-key]
    weight: 4
    why: F6 jumps to the newest toast.
  - axis: notice-reach
    when: {set: device.more-input}
    prefer: [more-key]
    weight: 3
    why: The device's more input opens notifications.
  - axis: notice-reach
    when: {set: device.language}
    prefer: [spoken]
    weight: 3
    why: Say notifications.
  - axis: notice-reach
    when: {set: device.direct-contact}
    prefer: [direct]
    weight: 2
    why: Tap the toast.
  - axis: scroll-by
    when: {set: device.scanning}
    prefer: [scan-group]
    weight: 6
    why: The scan offers scroll steps.
  - axis: scroll-by
    when:
      all:
        - {set: device.assistive-tech}
        - any:
            - {set: device.intent.scroll}
            - {set: device.intent.adjust-page}
    prefer: [stepped]
    weight: 5
    why: A screen reader scrolls by pages.
  - axis: scroll-by
    when: {set: device.pointer}
    prefer: [point]
    weight: 4
    why: Drag, wheel or trackpad.
  - axis: scroll-by
    when: {set: device.continuous-relative}
    prefer: [relative-continuous]
    weight: 3
    why: A crank or crown scrolls by lines.
  - axis: scroll-by
    when: {set: device.language}
    prefer: [spoken]
    weight: 3
    why: Say scroll down.
  - axis: scroll-by
    when:
      any:
        - {set: device.intent.scroll}
        - {set: device.intent.adjust-page}
    prefer: [stepped]
    weight: 2
    why: Page keys.
  - axis: scroll-motion
    when: {set: device.slow-refresh}
    require: [page]
    why: A slow display redraws once per page.
  - axis: scroll-motion
    when:
      all:
        - {set: device.reduced-motion}
        - not: {set: device.slow-refresh}
    require: [instant]
    why: 'Reduced motion: jump, no fling or smooth scroll.'
  - axis: scroll-motion
    when: {always: true}
    prefer: [animate]
    weight: 1
    why: Smooth, with momentum.
  - axis: grid-focus
    when: {always: true}
    prefer: [rows]
    weight: 2
    why: Rows are the stops (Core's grid).
  - axis: transfer-by
    when: {set: device.scanning}
    prefer: [scan-group]
    weight: 6
    why: The scan offers every valid place.
  - axis: transfer-by
    when:
      all:
        - {set: device.assistive-tech}
        - {set: device.direct-contact}
    prefer: [menu]
    weight: 5
    why: A screen reader's Move to… action.
  - axis: transfer-by
    when: {set: device.pointer}
    prefer: [point]
    weight: 4
    why: Drag onto a place.
  - axis: transfer-by
    when: {set: device.continuous-relative}
    prefer: [relative-continuous]
    weight: 3
    why: A crank steps through places.
  - axis: transfer-by
    when:
      all:
        - {set: device.language}
        - not: {set: device.display}
    prefer: [spoken]
    weight: 3
    why: Say move Milk to Done.
  - axis: transfer-by
    when:
      all:
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
    prefer: [stepped]
    weight: 2
    why: Pick up, move, drop by keys.
  - axis: transfer-by
    when: {always: true}
    prefer: [menu]
    weight: 1
    why: A Move to… list of the valid places.
  - axis: scrub-by
    when: {set: device.scanning}
    prefer: [scan-group]
    weight: 6
    why: The scan offers the transport.
  - axis: scrub-by
    when:
      all:
        - {set: device.assistive-tech}
        - {set: device.intent.adjust-step}
    prefer: [stepped]
    weight: 5
    why: A screen reader adjusts the timeline slider by steps.
  - axis: scrub-by
    when: {set: device.pointer}
    prefer: [point]
    weight: 4
    why: Drag the timeline.
  - axis: scrub-by
    when: {set: device.continuous-relative}
    prefer: [relative-continuous]
    weight: 3
    why: A crank moves by chapters.
  - axis: scrub-by
    when:
      all:
        - {set: device.language}
        - not: {set: device.display}
    prefer: [spoken]
    weight: 3
    why: Say skip 30 seconds.
  - axis: scrub-by
    when:
      any:
        - {set: device.intent.adjust-step}
        - {set: device.intent.activate}
    prefer: [stepped]
    weight: 2
    why: Keys and skip buttons.
  - axis: media-progress
    when:
      not: {set: device.display}
    require: [spoken]
    why: 'No display: the position is spoken.'
  - axis: media-progress
    when: {set: device.slow-refresh}
    require: [still]
    why: 'A slow display: no live progress.'
  - axis: media-progress
    when: {always: true}
    prefer: [animate]
    weight: 1
    why: Live progress.
  - axis: aim-with
    when: {set: device.pointer}
    prefer: [point]
    weight: 3
    why: A ray, gaze or pointer aims.
  - axis: aim-with
    when: {set: device.scanning}
    prefer: [scan-group]
    weight: 4
    why: The scan highlights targets in turn.
  - axis: aim-with
    when: {set: device.intent.move-focus}
    prefer: [focus]
    weight: 2
    why: 1-D focus.
  - axis: aim-commit
    when: {set: device.intent.activate}
    prefer: [press]
    weight: 2
    why: A pinch or press commits.
  - axis: date-by
    when: {set: device.scanning}
    prefer: [scan-group]
    weight: 6
    why: Scan a week row, then a day.
  - axis: date-by
    when:
      all:
        - {set: device.assistive-tech}
        - not: {set: device.scanning}
        - {set: device.intent.move-focus}
    prefer: [focus]
    weight: 5
    why: A screen reader walks the grid.
  - axis: date-by
    when: {set: device.pointer}
    prefer: [point]
    weight: 4
    why: Press a day.
  - axis: date-by
    when: {set: device.continuous-relative}
    prefer: [relative-continuous]
    weight: 3
    why: A crank by day.
  - axis: date-by
    when:
      all:
        - {set: device.language}
        - not: {set: device.display}
    prefer: [spoken]
    weight: 3
    why: Say the date.
  - axis: date-by
    when: {set: device.intent.move-focus}
    prefer: [focus]
    weight: 2
    why: Arrows by day and week.
  - axis: date-by
    when: {always: true}
    prefer: [menu]
    weight: 1
    why: A month, then a day.
  - axis: open-by
    when: {set: device.scanning}
    prefer: [scan-group]
    weight: 6
    why: A palette step in the scan.
  - axis: open-by
    when:
      all:
        - {set: device.assistive-tech}
        - not: {set: device.scanning}
    prefer: [assistive]
    weight: 5
    why: A screen reader action.
  - axis: open-by
    when: {set: device.types-characters}
    prefer: [physical-keys]
    weight: 4
    why: Mod+K.
  - axis: open-by
    when: {set: device.more-input}
    prefer: [more-key]
    weight: 3
    why: The More or menu button.
  - axis: open-by
    when:
      all:
        - {set: device.language}
        - not: {set: device.display}
    prefer: [spoken]
    weight: 3
    why: Say command.
  - axis: open-by
    when: {always: true}
    prefer: [control]
    weight: 1
    why: A visible control.
  - axis: chart-by
    when: {set: device.scanning}
    prefer: [scan-group]
    weight: 6
    why: Scan a series, then points.
  - axis: chart-by
    when:
      all:
        - {set: device.assistive-tech}
        - not: {set: device.scanning}
        - {set: device.intent.move-focus}
    prefer: [focus]
    weight: 5
    why: A screen reader walks the points.
  - axis: chart-by
    when: {set: device.pointer}
    prefer: [point]
    weight: 4
    why: Point at the plot.
  - axis: chart-by
    when: {set: device.continuous-relative}
    prefer: [relative-continuous]
    weight: 3
    why: A crank by point.
  - axis: chart-by
    when:
      all:
        - {set: device.language}
        - not: {set: device.display}
    prefer: [spoken]
    weight: 3
    why: Ask the chart.
  - axis: chart-by
    when: {set: device.intent.move-focus}
    prefer: [focus]
    weight: 2
    why: Arrows by point and series.
  - axis: chart-encoding
    when:
      any:
        - {set: device.one-bit}
        - {set: device.low-color}
    require: [outline]
    why: 'One bit or few greys: patterns, never hue.'
  - axis: chart-encoding
    when:
      not: {set: device.display}
    require: [name]
    why: 'No display: series by name.'
  - axis: chart-encoding
    when: {always: true}
    prefer: [fill]
    weight: 1
    why: Hue with dash and marker.
  - axis: chart-output
    when:
      not: {set: device.display}
    require: [spoken, sonified]
    why: 'No display: spoken (or tones by choice).'
  - axis: chart-output
    when: {set: device.room-for-one-thing}
    require: [summary]
    why: 'Room for one thing: one summary line.'
  - axis: chart-output
    when: {always: true}
    prefer: [visual]
    weight: 2
    why: The plot.
  - axis: chart-output
    when: {always: true}
    prefer: [spoken]
    weight: 1
    why: The spoken summary over tones unless chosen.
  - axis: send-by
    when: {set: device.types-characters}
    prefer: [physical-keys]
    weight: 4
    why: Enter sends.
  - axis: send-by
    when:
      all:
        - {set: device.language}
        - not: {set: device.display}
    prefer: [spoken]
    weight: 3
    why: Say send.
  - axis: send-by
    when:
      all:
        - {set: device.language}
        - not: {set: device.types-characters}
        - not: {set: device.direct-contact}
    prefer: [spoken]
    weight: 2
    why: 'Dictating: say send.'
  - axis: send-by
    when: {always: true}
    prefer: [control]
    weight: 1
    why: The send button.
  - axis: incoming-by
    when:
      not: {set: device.display}
    require: [spoken]
    why: 'No display: spoken.'
  - axis: incoming-by
    when:
      all:
        - {set: device.assistive-tech}
        - not: {set: device.scanning}
    prefer: [announced]
    weight: 5
    why: 'A screen reader: batched announcements.'
  - axis: incoming-by
    when: {always: true}
    prefer: [visual]
    weight: 1
    why: Seen; an unread count.
  - axis: map-pins
    when:
      not: {set: device.display}
    require: [spoken]
    why: 'No display: spoken.'
  - axis: map-pins
    when:
      any:
        - {set: device.assistive-tech}
        - {set: device.room-for-one-thing}
    prefer: [menu]
    weight: 5
    why: The list reaches every pin.
  - axis: map-pins
    when: {always: true}
    prefer: [visual]
    weight: 2
    why: Pins on the map.
  - axis: anchor
    when:
      all:
        - any:
            - below: [device.display.width, 768]
            - below: [device.display.height, 500]
        - {set: device.primary-coarse}
    prefer: [edge]
    weight: 5
    why: 'Compact (width < md or height < 500) under a coarse primary pointer: a sheet from the edge (AST-094).'
  - axis: anchor
    when:
      not:
        all:
          - any:
              - below: [device.display.width, 768]
              - below: [device.display.height, 500]
          - {set: device.primary-coarse}
    prefer: [trigger]
    weight: 5
    why: Otherwise beside the trigger (AST-094).
  - axis: targeting
    when:
      all:
        - not: {set: device.pointer}
        - {set: device.intent.move-focus}
        - {set: device.intent.activate}
    prefer: [focus]
    weight: 2
    why: 'No pointer: move focus, then activate.'
  - axis: dismiss-close
    when:
      not: {set: device.intent.dismiss}
    prefer: ['on']
    weight: 2
    why: 'No back input: show a close control.'
  - axis: actions-trigger
    when:
      all:
        - not: {set: device.more-input}
        - not: {set: device.assistive-tech}
    prefer: [control]
    weight: 2
    why: 'No more key: a focusable more-actions control.'
  - axis: targeting
    when: {set: device.language}
    prefer: [name]
    weight: 2
    why: 'Language: the accessible name is the target.'
  - axis: paging
    when: {set: device.room-for-one-thing}
    prefer: [one-at-a-time]
    weight: 2
    why: 'Room for one thing: one item at a time.'
  - axis: feedback-form
    when: {set: device.low-color}
    prefer: [inversion, outline]
    weight: 2
    why: 'Few tones: invert instead of tinting.'
  - axis: focus-form
    when: {set: device.low-color}
    prefer: [inversion]
    weight: 2
    why: 'Few tones: invert instead of tinting.'
  - axis: backdrop
    when:
      any:
        - {set: device.one-bit}
        - {set: device.see-through}
    prefer: [clear, no-backdrop]
    weight: 2
    why: 'One bit or additive light: no dim scrim.'
  - axis: focus-shown
    when:
      all:
        - {set: device.intent.move-focus}
        - {set: device.display}
    prefer: [after-keys, always]
    weight: 2
    why: 'Focus moves: show it after non-pointer input.'
  - axis: focus-form
    when: {set: device.low-color}
    prefer: [inversion]
    weight: 2
    why: 'Few tones: invert the focused element.'
  - axis: entry
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    prefer: [no-motion]
    weight: 2
    why: Appear and change at once.
  - axis: feedback-release
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    prefer: [instant]
    weight: 2
    why: Appear and change at once.
  - axis: focus-motion
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    prefer: [still]
    weight: 2
    why: Appear and change at once.
  - axis: feedback-form
    when:
      any:
        - {set: device.reduced-motion}
        - {set: device.slow-refresh}
    prefer: [tint, inversion, outline]
    weight: 2
    why: No press scale.
  - axis: dismiss-close
    when:
      not: {set: device.intent.dismiss}
    prefer: ['on']
    weight: 2
    why: 'No back input: a close control in the focus order.'
  - axis: dismiss-outside
    when: {set: device.pointer}
    prefer: ['on']
    weight: 2
    why: 'A pointer: an outside press closes.'
  - axis: paging
    when: {set: device.room-for-one-thing}
    prefer: [one-at-a-time]
    weight: 2
    why: 'Room for one thing: one card at a time.'
  - axis: paging
    when: {set: device.room-for-one-thing}
    prefer: [one-at-a-time]
    weight: 2
    why: 'Room for one thing: one card at a time.'
regions:
  direct-press:
    targeting: [point]
  focus-activate:
    targeting: [focus]
  spoken-name:
    targeting: [name]
  hover-overlay+press-overlay:
    feedback-visual: ['on']
    feedback-phase: [hover]
    feedback-form: [tint]
  press-overlay:
    feedback-visual: ['on']
    feedback-phase: [press]
    feedback-form: [tint]
  press-invert:
    feedback-visual: ['on']
    feedback-phase: [press]
    feedback-form: [inversion, outline]
  activate-flash:
    feedback-visual: ['on']
    feedback-phase: [commit]
  earcon:
    feedback-visual: ['off']
    feedback-audio: ['on']
    or:
      - feedback-visual: ['off']
        feedback-audio: ['off']
        feedback-haptic: ['on']
  focus-ring-on-keys:
    focus-shown: [after-keys, always]
    focus-form: [ring]
  focus-invert:
    focus-shown: [after-keys, always]
    focus-form: [inversion]
  no-focus-indication:
    focus-shown: [never]
  assistive-adjust:
    mapping: [stepped]
    capture: [direct]
    granularity: [unit]
  drag-by-travel:
    mapping: [absolute]
    value-channel: [visual]
  rotary:
    mapping: [relative-continuous]
  step-keys:
    mapping: [stepped]
    capture: [direct]
    granularity: [unit]
  engage-then-step:
    mapping: [stepped]
    capture: [engaged]
  page-keys:
    mapping: [stepped]
    capture: [direct]
    granularity: [page]
  spoken-set:
    mapping: [absolute]
    value-channel: [spoken]
  tip-hover-focus:
    tip-presentation: [overlay]
    tip-hover: ['on']
    tip-focus: ['on']
  tip-hover:
    tip-presentation: [overlay]
    tip-hover: ['on']
    tip-focus: ['off']
  tip-focus:
    tip-presentation: [overlay]
    tip-hover: ['off']
    tip-focus: ['on']
    tip-touch: ['off']
  tip-always:
    tip-presentation: [inline, announced]
  tip-described-only:
    tip-presentation: [overlay]
    tip-hover: ['off']
    tip-focus: ['off']
    tip-touch: ['off']
  tip-overlay:
    tip-presentation: [overlay]
  tip-inline:
    tip-presentation: [inline]
  tip-announced:
    tip-presentation: [announced]
  centered-modal:
    anchor: [center]
    extent: [fit]
  lens-card:
    extent: [full]
    paging: [one-at-a-time]
  full-screen-focus:
    extent: [full]
    paging: [scroll]
  spoken:
    channel: [spoken]
  back-input:
    dismiss-back: ['on']
  outside-press:
    dismiss-outside: ['on']
  close-control:
    dismiss-close: ['on']
  anchored-popover:
    anchor: [trigger]
    extent: [fit]
  bottom-sheet:
    anchor: [edge]
    extent: [partial]
  drag-to-dismiss:
    dismiss-drag: ['on']
  assistive-actions:
    actions-trigger: [assistive]
  swipe-reveal:
    actions-trigger: [gesture]
  more-input:
    actions-trigger: [more-key]
  actions-control:
    actions-trigger: [control]
  spoken-actions:
    actions-trigger: [name]
  assistive-move:
    mapping: [stepped]
    capture: [direct]
  drag-handle:
    mapping: [absolute]
    value-channel: [visual]
  rotary-step:
    mapping: [relative-continuous]
  reorder-mode:
    mapping: [stepped]
    capture: [engaged]
  spoken-move:
    mapping: [absolute]
    value-channel: [spoken]
  assistive-zoom:
    mapping: [stepped]
    capture: [direct]
  pinch:
    mapping: [absolute]
    value-channel: [visual]
  rotary-zoom:
    mapping: [relative-continuous]
  zoom-steps:
    mapping: [stepped]
    capture: [direct]
  zoom-controls:
    mapping: [stepped]
    capture: [engaged]
  spoken-zoom:
    mapping: [absolute]
    value-channel: [spoken]
  drag-pan:
    mapping: [absolute]
    value-channel: [visual]
  scroll-pan:
    mapping: [relative-continuous, stepped]
  engaged-directions:
    mapping: [stepped]
    capture: [engaged]
  tip-tap:
    tip-presentation: [overlay]
    tip-hover: ['off']
    tip-touch: [tap]
  tip-long-press:
    tip-presentation: [overlay]
    tip-hover: ['off']
    tip-touch: [long-press]
  physical-keys:
    entry-method: [physical-keys]
  scan-keyboard:
    entry-method: [scan-keyboard]
  touch-keyboard:
    entry-method: [touch-keyboard]
  dictation:
    entry-method: [dictation]
  character-wheel:
    entry-method: [character-wheel]
  handwriting:
    entry-method: [handwriting]
  grid-keyboard:
    entry-method: [grid-keyboard]
  handoff:
    entry-method: [handoff]
  notice-scan:
    notice-reach: [scan-group]
  notice-landmark:
    notice-reach: [landmark-key]
  notice-more:
    notice-reach: [more-key]
  notice-spoken:
    notice-reach: [spoken]
  notice-direct:
    notice-reach: [direct]
  notice-focus-order:
    notice-reach: [focus-order]
  scroll-scan:
    scroll-by: [scan-group]
  scroll-drag:
    scroll-by: [point]
  scroll-rotary:
    scroll-by: [relative-continuous]
  scroll-spoken:
    scroll-by: [spoken]
  scroll-steps:
    scroll-by: [stepped]
  scroll-follows-focus:
    scroll-by: [follows-focus]
  scroll-smooth:
    scroll-motion: [animate]
  scroll-instant:
    scroll-motion: [instant]
  scroll-pages:
    scroll-motion: [page]
  grid-rows:
    grid-focus: [rows]
  grid-cells:
    grid-focus: [cells]
  grid-direct:
    grid-focus: [direct]
  transfer-scan:
    transfer-by: [scan-group]
  transfer-drag:
    transfer-by: [point]
  transfer-rotary:
    transfer-by: [relative-continuous]
  transfer-spoken:
    transfer-by: [spoken]
  transfer-keys:
    transfer-by: [stepped]
  transfer-menu:
    transfer-by: [menu]
  scrub-scan:
    scrub-by: [scan-group]
  scrub-drag:
    scrub-by: [point]
  scrub-rotary:
    scrub-by: [relative-continuous]
  scrub-spoken:
    scrub-by: [spoken]
  scrub-keys:
    scrub-by: [stepped]
  progress-live:
    media-progress: [animate]
  progress-still:
    media-progress: [still]
  progress-spoken:
    media-progress: [spoken]
  date-scan:
    date-by: [scan-group]
  date-point:
    date-by: [point]
  date-rotary:
    date-by: [relative-continuous]
  date-spoken:
    date-by: [spoken]
  date-grid-keys:
    date-by: [focus]
  date-choices:
    date-by: [menu]
  palette-scan:
    open-by: [scan-group]
  palette-assistive:
    open-by: [assistive]
  palette-chord:
    open-by: [physical-keys]
  palette-button:
    open-by: [more-key]
  palette-spoken:
    open-by: [spoken]
  palette-control:
    open-by: [control]
  chart-scan:
    chart-by: [scan-group]
  chart-point:
    chart-by: [point]
  chart-rotary:
    chart-by: [relative-continuous]
  chart-spoken:
    chart-by: [spoken]
  chart-keys:
    chart-by: [focus]
  chart-table:
    chart-by: [menu]
  chart-hue:
    chart-encoding: [fill]
  chart-patterns:
    chart-encoding: [outline]
  chart-named:
    chart-encoding: [name]
  chart-plot:
    chart-output: [visual]
  chart-glance:
    chart-output: [summary]
  chart-spoken-summary:
    chart-output: [spoken]
  chart-sonified:
    chart-output: [sonified]
  send-enter:
    send-by: [physical-keys]
  send-spoken:
    send-by: [spoken]
  send-button:
    send-by: [control]
  incoming-announced:
    incoming-by: [announced]
  incoming-visual:
    incoming-by: [visual]
  incoming-spoken:
    incoming-by: [spoken]
  pins-list:
    map-pins: [menu]
  pins-on-map:
    map-pins: [visual]
  pins-spoken:
    map-pins: [spoken]
```

## Current-state impact

- This record adds the resolution model on top of `spec:AST-082/FR2`,
  `spec:AST-082/FR3`, `spec:AST-082/FR10`, `spec:AST-012/FR2`,
  `spec:AST-012/FR9`, `spec:AST-094`, and `architecture:interaction-modality`.
- FR7 gap: Core chooses its presentations from the pointer and touch rules of
  `spec:AST-094` and produces no trace of the choice.
- FR4 gap: a module block states its ports, events, and timers, not its state
  machine; each implementation keeps its own behavior, held to the rows the
  module's owner record states.
- FR11 gap: no record carries traces with their expected results; each
  implementation tests against the rows a block cites.
- FR14 gap: Core re-evaluates the conditions a theme or component reads (width,
  pointer, contrast, motion) and does not resolve a mounted component again when
  an input attaches or leaves.

## Verification

| Contract | Verification                                                                          | Representative states                                                          | Mutation or failure expectation                                                                                     |
| -------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| FR1      | Review of each device description and each contract need against the facet vocabulary | phone, crank handheld, glasses                                                 | A contract that names a device or a preset                                                                          |
| FR2      | Trace tests per input kind: fixed, rotary, pointer, name, scan, none                  | each targeting kind; a reserved role pressed                                   | A reserved role reaching a component, or a component unreachable with no targeting                                  |
| FR3      | Tests that read each preference on the device and check what leaves it                | screen reader on and off; reduced motion                                       | A preference in any message that leaves the device                                                                  |
| FR4, FR5 | The contract check over every component's three layers; tests with a missing system   | each layer present; a system absent                                            | A component reading structure from a theme, or failing when a system is absent                                      |
| FR6      | Resolution tests that repeat one context and compare forms                            | the same contract, facts, and theme                                            | Two runs of one context giving different forms                                                                      |
| FR7      | Trace tests per slot with expected picks and traces                                   | contended and uncontended slots; a tie                                         | A pick with no trace, or a tie decided without a trace line                                                         |
| FR8      | The floor check over every component                                                  | every slot of every component                                                  | A slot with no floor candidate passing                                                                              |
| FR9      | Anchor tests against `spec:AST-094` and `spec:AST-012/FR9`                            | pointer, touch, compact, wide                                                  | The default anchor differing from Core                                                                              |
| FR10     | Tests per platform record with and without each system piece                          | system piece present, absent, below the floor                                  | A system piece chosen below the floor, or a platform record removing a core prop                                    |
| FR11     | Each implementation runs the shared traces                                            | every component on every platform                                              | An implementation passing with a different expected result                                                          |
| FR12     | Review of platform-specific visual props against theme rules                          | each platform rule                                                             | A component prop that exists only to change one platform's visuals                                                  |
| FR13     | Re-running every trace against a changed platform record                              | a capability added                                                             | A candidate that fails a trace being chosen                                                                         |
| FR14     | Session tests per fact change                                                         | module attach and detach on each device; a lens dock; screen reader mid-dialog | A step without a floor, lost focus or value, a re-render of an unchanged slot, or a private fact leaving the device |

## Decision log

### DEC-1 — A device is described by what it takes in and puts out

**Reference:** `spec:AST-150/DEC-1`
**Decider:** cixzhang, 2026-12-04

The device brings its input and output capabilities, Astryx brings the
definitions, and resolution finds the best pairing. Inputs are described by
signal shape and role, and needs are compositions of facet conditions, so a
new device needs no change in Astryx.

Rejected: named device categories or presets, which fail on the first device
between two categories.

### DEC-2 — The contract is a floor, never a ceiling

**Reference:** `spec:AST-150/DEC-2`
**Decider:** cixzhang, 2026-12-04

Every surface keeps its own ceiling; the contract guarantees only the floor
every surface meets. A component or feature a device cannot offer is absent,
not an error.

### DEC-3 — Resolution follows the context, not the device

**Reference:** `spec:AST-150/DEC-3`
**Decider:** cixzhang, 2026-12-04

The same device yields different forms as its context changes, so a form is
never keyed to a device.

### DEC-4 — Capabilities flow down, needs and constraints flow up, in one resolution

**Reference:** `spec:AST-150/DEC-4`
**Decider:** cixzhang, 2026-12-05

The system is one map of capabilities and constraints that resolves itself:
capabilities flow down, needs and constraints flow up, and one pure resolution
per context is checked at component, screen, and person level.

### DEC-5 — Each platform is a record of capabilities that only adds

**Reference:** `spec:AST-150/DEC-5`
**Decider:** cixzhang, 2026-12-18

Each platform is its own record of capabilities: system pieces, host features,
and add-only platform props. Resolution reads those records and names no
platform.

### DEC-6 — Live fact changes keep the floor and the person's state

**Reference:** `spec:AST-150/DEC-6`
**Decider:** proposed; pending owner review

A device fact that changes during a session applies in steps that keep the
floor, re-resolves only what changed, and keeps the person's value, focus, and
place, so attaching or removing an input never costs them their work.

## Open questions

- **OQ1 — Which of the person's outcome expectations, beyond the screen reader
  and reduced motion, change a candidate?** (`human-design`)
