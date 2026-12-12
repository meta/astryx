---
schema_version: 3
template_version: 7
kind: component
id: component:InputClearButton
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/Field/InputClearButton.test.tsx,
    packages/core/src/Field/__tests__/InputClearButtonTarget.a11y.chromium.spec.ts,
    packages/core/src/Field/__tests__/InputClearButtonAudit.a11y.chromium.spec.ts,
    packages/core/src/Button/__tests__/ButtonHitArea.interaction.browser.spec.ts,
    packages/core/src/Button/__tests__/ButtonTooltipInName.a11y.chromium.spec.ts,
    packages/core/src/theme/themingTargets.test.ts,
    apps/storybook/rtl-audit/targets.json,
  ]
modules: []
families: [family:input-fields]
design_specs: []
architecture:
  [
    architecture:public-component-api,
    architecture:component-theming-surface,
    architecture:component-test-sufficiency,
  ]
contributing: []
system_specs:
  [spec:AST-020/FR1, spec:AST-071/FR1, spec:AST-071/FR2, spec:AST-094/FR42]
---

# InputClearButton component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `InputClearButton` takes a required `label` and `onClick`, an optional `xstyle` for the button and an optional `iconClassName` for the glyph. It is exported from `@astryxdesign/core` and its `./Field` subpath; its props type is not exported.                                                                    |
| Behavior                | It renders a 20 px ghost, icon-only Button named by `label`, with the registry `close` glyph and the localized generic "Clear" tooltip. A mouse or pen press keeps focus in the field. Its target is 24 px under a fine pointer and Button's touch band under a coarse one.                                          |
| End-user impact         | People see one consistent clear action in every clearable field. Screen-reader users hear the contextual name, such as "Clear Search", once, when the name contains the tooltip text. Mouse, pen, touch and keyboard users can reach and press it.                                                                   |
| Builder impact          | A builder of a custom input chooses the contextual `label` and owns what clearing does and where focus goes next.                                                                                                                                                                                                    |
| Compatibility/readiness | Released default preserved; authority draft. FR7 gap: the button takes `xstyle` with no `className` or `style`, the glyph takes `iconClassName` alone, and there is no public `ref` (OQ1). `family:input-fields` FR11 gap: in nine locale catalogs some members' clear labels do not contain the tooltip text (FR2). |
| Review checks           | Reject a tooltip that repeats the field label, a lost contextual name, a tooltip that describes a button whose name contains its text, a glyph exposed to assistive technology, a target under 24 px, a fine-pointer target that grows toward the text, or a press that moves focus out of the field.                |
| Governing rules         | `family:input-fields` FR11, DEC-9; `component:Button` FR12; `spec:AST-020/FR1`; `spec:AST-094/FR42`; `spec:AST-071/FR1`, FR2; `architecture:public-component-api` INV1, INV6, INV8; WCAG 2.2 SC 2.5.3, SC 2.5.8, SC 4.1.2.                                                                                           |

This table is a review projection; the body below is authoritative.

## Intent

`InputClearButton` is the one clear action that every clearable input-family
member renders, and that a builder of a custom input can render too. It owns the
glyph, the button around it, its name and tooltip, its pointer target, and the
press behavior that keeps focus in the field. The field that renders it owns the
value, what clearing does, and where focus goes after the clear.

## Compatibility and migration

- Released default preserved: yes.
- Compatibility class: none; this record states shipped behavior only.
- Controlled/uncontrolled behavior: not applicable.
- Migration decision: none. The styling and `ref` gap is OQ1.

## Ownership boundary

**Owns**

- The clear glyph, its theme target, and its decorative exposure.
- The button's contextual name and its generic tooltip.
- The 20 px button box and its pointer target under each pointer type.
- Press behavior that keeps focus in the field for a mouse or a pen.
- The `input-clear-button` and `input-clear-icon` theme targets.

**Does not own / non-goals**

- When the clear shows, what a clear does to the value, and where focus goes
  after it — owned by each `family:input-fields` member.
- Where the clear sits in the field's end controls — owned by
  `family:input-fields` and each member.
- Tooltip timing, placement and dismissal — owned by `component:Tooltip`.
- Ghost-button paint, hover and press overlays, and the focus outline — owned
  by `component:Button`.

## Public concepts

| Concept         | Closed values or states | Meaning                                                                                      | Availability by variant/orientation/state | Default  | Owner                        | Stability | Invalid-value behavior |
| --------------- | ----------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------- | -------- | ---------------------------- | --------- | ---------------------- |
| contextual name | caller string           | The accessible name, such as "Clear Search"; the tooltip always reads the localized "Clear". | Always.                                   | required | `component:InputClearButton` | released  | Required by the type.  |
| clear action    | caller handler          | Called with the native click event for a pointer press, Enter, or Space.                     | Always.                                   | required | `component:InputClearButton` | released  | Required by the type.  |
| button styles   | absent; StyleX styles   | StyleX styles that compose on the button after its own.                                      | Always.                                   | absent   | `component:InputClearButton` | released  | — (FR7 gap)            |
| glyph classes   | absent; class names     | Class names merged on the glyph beside its `input-clear-icon` target.                        | Always.                                   | absent   | `component:InputClearButton` | released  | — (FR7 gap)            |

## Behavioral and layout contract

| ID  | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Basis                                                                         | Draft review state |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------ |
| FR1 | InputClearButton renders a native `<button type="button">` through `component:Button` as a ghost, `sm`, icon-only Button. Its accessible name is `label`, and it renders no visible text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current source and tests; WCAG 2.2 SC 4.1.2                                   | verify             |
| FR2 | On hover and on keyboard focus it shows the localized generic tooltip `@astryx.inputClearButton.tooltip` ("Clear" in English), whatever the label. When `label` contains the tooltip text, compared as written, the tooltip adds no description; otherwise the tooltip text also describes the button (`component:Button` FR12). In English, every `family:input-fields` member passes a label that contains it. `family:input-fields` FR11 gap: in the af-ZA, de-DE, fr-FR, he-IL, hu-HU, ko-KR, nl-NL, no-NO and tr-TR catalogs, some or all members' clear labels do not contain the tooltip text as written, so the tooltip also describes the button; in af-ZA, de-DE, he-IL, ko-KR and no-NO some labels use another word or word form. | `family:input-fields` FR11, DEC-9; `component:Button` FR12                    | settled            |
| FR3 | The glyph is the registry `close` icon at `sm` size in the secondary icon color, hidden from assistive technology, and carries the `input-clear-icon` target with any `iconClassName` beside it. A theme or `registerIcons` that replaces `close` changes the glyph in every clearable field.                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                                                      | verify             |
| FR4 | The button carries the `input-clear-button` target beside Button's own target. Its own 20 px height applies first and the caller's `xstyle` after it. Host `data-*` attributes reach the button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Current source and tests; `architecture:component-theming-surface`            | verify             |
| FR5 | A mouse or pen `pointerdown` and every `mousedown` on the button are cancelled, so a press keeps focus in the field. A touch `pointerdown` is not cancelled, so the tap still clicks in WebKit. Enter and Space on a focused button call `onClick`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Current source and tests                                                      | verify             |
| FR6 | Under a fine pointer the button's `::after` grows its target to 24 px: equally up and down into the field's padding, and toward the field's inline end, never toward the text, so a click at the end of the text places the caret. A hole over the button's own box keeps the glyph's hover. Under a coarse pointer the `::after` is off and Button's touch band grows the target, stopping at half the gap to the field's other parts and at most 2 px toward a part beside it.                                                                                                                                                                                                                                                              | `spec:AST-020/FR1`; WCAG 2.2 SC 2.5.8; `spec:AST-094/FR42`                    | settled            |
| FR7 | The button's and the glyph's styling inputs MUST come as a set, and a public DOM component MUST accept `ref`. Implementation gap: the button takes `xstyle` with no `className` or `style`, the glyph takes `iconClassName` with no `iconXstyle` or `iconStyle`, there is no public `ref`, and `InputClearButtonProps` is not exported. Which element the `ref` and root styles name is OQ1.                                                                                                                                                                                                                                                                                                                                                  | `spec:AST-071/FR1`, FR2; `architecture:public-component-api` INV1, INV6, INV8 | human decision     |

### Allowed variation

- **AV1 — Field context.** Each member places the clear among its end controls
  and decides when it shows; the button's own box and target do not change.
- **AV2 — Direction.** In right-to-left fields the fine-pointer target grows
  toward the inline end, which is on the left.

### Representative states

| State          | Required invariant                                                                           | Allowed variation                                 |
| -------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| rest           | 20 px button, decorative glyph, contextual name, no description.                             | Light or dark; any member field.                  |
| hover          | The tooltip reads "Clear"; Button's translucent hover overlay paints over the button's base. | Tooltip placement is Tooltip's.                   |
| keyboard focus | The tooltip reads "Clear"; Button's focus outline shows.                                     | Tooltip placement is Tooltip's.                   |
| forced colors  | The glyph and the focus outline take system colors.                                          | Page and system color schemes may differ.         |
| coarse pointer | The `::after` is off and Button's touch band grows the target.                               | Band size follows the field's neighbouring parts. |

### Transformation and precedence order

- **ORD1 — Button styles.** Button's styles apply first, then the clear
  button's own 20 px height and target, then the caller's `xstyle`.

### Performance and resources

- **PR1 — No retained resource.** InputClearButton adds no document or window
  listener, observer, timer, or Effect of its own. It reads its sibling parts'
  boxes only when Button's touch band measures its growth.

## Accessibility contract

- **AR1 — Contextual name.** The accessible name is the caller's `label`.
  In English, every `family:input-fields` member passes a name that contains
  the word the tooltip shows (WCAG 2.2 SC 2.5.3, `family:input-fields` FR11).
  FR2 lists the catalogs where a member's name does not.
- **AR2 — One announcement.** When the name contains the tooltip text, the
  tooltip adds no description, so a screen reader reads the action once (FR2).
- **AR3 — Decorative glyph.** The glyph is hidden from assistive technology.
- **AR4 — Target size.** The target is at least 24 by 24 px under every pointer
  type (FR6).

## Design relationships

No current design record governs component-local visual tuning. The button and
its overlays follow `component:Button`; the glyph uses the shared icon size and
the secondary icon color.

## Family and system relationships

- `family:input-fields` lists InputClearButton as a collaborator; FR11 and
  DEC-9 decide its tooltip, and each member owns what a clear does.
- `component:Button` owns the button's paint, overlays, focus outline and the
  tooltip-in-name rule (FR12).
- `spec:AST-094` FR42 owns the coarse-pointer band. The 24 px target is WCAG
  2.2 SC 2.5.8, which `spec:AST-020` FR1 makes the baseline.
- `architecture:public-component-api` and `spec:AST-071` own the styling-input
  and `ref` requirements in FR7.

## Verification map

| Contract | Verification                                                                                                                                                                                                                                                                | Representative states                                                                                                        | Mutation or failure expectation                                                                                                                                                                                               | Audit section                          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| FR1, AR3 | `InputClearButton.test.tsx` element, name, icon-only and decorative-glyph cases; `InputClearButtonAudit.a11y.chromium.spec.ts` rest receipts                                                                                                                                | TextInput, Selector and DateInput clears, light and dark                                                                     | A non-button element, a lost contextual name, visible text, or an exposed glyph fails.                                                                                                                                        | `audit:InputClearButton/accessibility` |
| FR2, AR2 | `InputClearButton.test.tsx` hover, keyboard-focus and locale cases; `InputClearButtonAudit.a11y.chromium.spec.ts` hover and focus receipts                                                                                                                                  | Long label; locale override; hover and keyboard focus in light and dark                                                      | A tooltip that repeats the label, is missing on hover or keyboard focus, or describes a button whose name contains its text fails. Evidence gap: no check compares each locale catalog's member labels with the tooltip text. | `audit:InputClearButton/accessibility` |
| FR3, FR4 | `InputClearButton.test.tsx` target, glyph, registry, `iconClassName` and `xstyle` cases; `themingTargets.test.ts`                                                                                                                                                           | Default and themed targets                                                                                                   | A lost target, a non-registry glyph, or a dropped caller class or `xstyle` fails.                                                                                                                                             | `audit:InputClearButton/theming`       |
| FR5      | `InputClearButton.test.tsx` pointer, touch and keyboard activation cases; `InputClearButtonAudit.a11y.chromium.spec.ts` Enter receipt                                                                                                                                       | Mouse, touch, Enter and Space                                                                                                | A press that is not cancelled for a mouse, a cancelled touch press, or a key that does not call `onClick` fails.                                                                                                              | `audit:InputClearButton/behavior`      |
| FR6, AR4 | `InputClearButtonTarget.a11y.chromium.spec.ts`; `InputClearButtonAudit.a11y.chromium.spec.ts` coarse-pointer receipts; `ButtonHitArea.interaction.browser.spec.ts` clear-band cases; `rtl-audit` D2 target (the clear follows the text in each direction, member placement) | Six members left to right and TextInput right to left (target spec); TextInput and Selector under a coarse pointer at 390 px | A target under 24 px, a target that takes the text side, or a clear that does not sit at the inline end in each direction fails.                                                                                              | `audit:InputClearButton/responsive`    |
| FR7      | Evidence gap: no test covers the missing styling inputs or `ref`; they are absent from the type                                                                                                                                                                             | —                                                                                                                            | —                                                                                                                                                                                                                             | `audit:InputClearButton/api`           |
| PR1      | Evidence gap: no test asserts the absence of retained resources                                                                                                                                                                                                             | —                                                                                                                            | —                                                                                                                                                                                                                             | `audit:InputClearButton/code-health`   |

## Decision log

No component-local decision. The tooltip text is `family:input-fields` DEC-9.

## Open questions

- **OQ1 — Which element do InputClearButton's `ref`, `className` and `style` name, and does the glyph take `iconXstyle` and `iconStyle` beside `iconClassName`?** (`human-api`)

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
