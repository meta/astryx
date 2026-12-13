---
schema_version: 3
template_version: 7
kind: component
id: component:PowerSearchToken
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/PowerSearch/PowerSearchToken.test.tsx,
    packages/core/src/PowerSearch/PowerSearch.missingProps.test.tsx,
    packages/core/src/PowerSearch/PowerSearchDateZone.test.tsx,
    packages/core/src/PowerSearch/PowerSearch.calendarSystems.test.tsx,
    packages/core/src/__tests__/hostDataAttributes.test.tsx,
    packages/core/src/PowerSearch/__tests__/PowerSearchTokenAudit.a11y.chromium.spec.ts,
  ]
modules: []
families: []
design_specs: []
architecture:
  [
    architecture:public-component-api,
    architecture:internationalization,
    architecture:component-test-sufficiency,
  ]
contributing: []
system_specs: []
---

# PowerSearchToken component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | `PowerSearchToken` takes `PowerSearchTokenProps`: `config`, `filter`, `field`, `operator`, `maxLength`, and optional `onClick`, `onRemove`, `isDisabled` and `timezoneID`. It is exported from `@astryxdesign/core` and its `./PowerSearch` subpath, for a builder's `components.Token` override.                         |
| Behavior                | It renders a Token whose label is the field and operator and whose value follows in bold; in a locale whose token message is not "label value", the pill is the full text as one label. `onClick` gives it an action button; `onRemove` gives it a remove button. Both buttons are named by all the text the token shows. |
| End-user impact         | People who meet this token in a PowerSearch field read the filter, open its editor from the keyboard or the pointer, and remove it; a screen reader names each token and its remove button by the text the token shows: the field, operator and value.                                                                    |
| Builder impact          | A builder who overrides `components.Token` can render this component to start from a working token. PowerSearch's own token is a separate implementation, and the two differ (FR9).                                                                                                                                       |
| Compatibility/readiness | Released default preserved; authority draft. FR9 gap: it differs from PowerSearch's own token in value words, avatar, size and popup state (OQ1). FR10 gap: it takes no `ref` and no `className`, `style` or `xstyle` (OQ2).                                                                                              |
| Review checks           | Reject an action or remove button named without the value, a pill whose text is not the text that names it, a click that reaches an enclosing handler, a remove button without `onRemove`, or a disabled button that loses focus or acts.                                                                                 |
| Governing rules         | `component:PowerSearch` FR11, FR24, FR25; `component:Token` FR10; `spec:AST-085` FR1, FR2; `architecture:public-component-api` INV5, INV8; WCAG 2.2 2.5.3 and 4.1.2.                                                                                                                                                      |

This table is a review projection; the body below is authoritative.

## Intent

`PowerSearchToken` is the exported filter token a builder renders from a
custom `components.Token` override. PowerSearch hands every override the same
props (`component:PowerSearch` FR11, FR25), and this component turns them into
a Token. PowerSearch itself renders its own token for a value type with no
override; that token is not this component. The token owns its text, its
names and its buttons. The PowerSearch that renders it owns which filters
are editable, what `onClick` and `onRemove` do, and the editor they open.

## Compatibility and migration

- Released default preserved: yes.
- Compatibility class: none; this record states shipped behavior only.
- Controlled/uncontrolled behavior: stateless; it renders its props.
- Migration decision: none. The differences from PowerSearch's own token are
  OQ1; the `ref` and styling-input gap is OQ2.

## Ownership boundary

**Owns**

- The token's label, value text and the value's weight.
- The names of its action and remove buttons.
- Whether it renders an action and a remove button, from `onClick` and
  `onRemove`.

**Does not own / non-goals**

- Which filters are editable, and the editor `onClick` opens — owned by
  `component:PowerSearch`.
- The Token's structure, focus ring, press feedback and disabled behavior —
  owned by `component:Token`. Token's internal naming override, which names
  the inner and remove buttons by a caller's text, has no record of its own;
  PowerSearch's own token is its other user (`component:PowerSearch` FR24).
- Date semantics — owned by `component:PowerSearch` FR25 and FR26.

## Public concepts

| Concept  | Closed values or states | Meaning                                                                                   | Availability by variant/orientation/state | Default                         | Owner                        | Stability | Invalid-value behavior                                                      |
| -------- | ----------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------- | ---------------------------- | --------- | --------------------------------------------------------------------------- |
| action   | absent; `onClick`       | With `onClick` the token has an action button that calls it.                              | Always.                                   | absent: no action               | `component:PowerSearchToken` | released  | —                                                                           |
| removal  | absent; `onRemove`      | With `onRemove` the token has a remove button that calls it.                              | Always.                                   | absent: no remove button        | `component:PowerSearchToken` | released  | —                                                                           |
| disabled | `false`; `true`         | The action and remove buttons stay focusable and do nothing (`spec:AST-085` FR1, FR2).    | Always.                                   | `false`                         | `component:Token`            | released  | Boolean-constrained.                                                        |
| budget   | `maxLength`, a number   | The token's text budget; the value gets the rest after the labels, and at least 10 (FR2). | Always.                                   | required                        | `component:PowerSearchToken` | released  | Required by the type.                                                       |
| zone     | absent; IANA zone id    | The zone date values are read in (`component:PowerSearch` FR25, FR26).                    | Date value types.                         | as `component:PowerSearch` FR25 | `component:PowerSearch`      | released  | Follows `component:PowerSearch` FR25.                                       |
| config   | the PowerSearch config  | The config of the PowerSearch the token belongs to.                                       | Always.                                   | required                        | `component:PowerSearchToken` | released  | Throws a development error when missing; a production build does not check. |

## Behavioral and layout contract

| ID   | Candidate invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Basis                                                                | Draft review state |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------ |
| FR1  | The token renders a Token whose label is the catalog message `@astryx.powersearch.token.fieldOperator` with the field's label and the operator's label (an operator's `i18nKey` resolves through the translator), or the field label alone when the operator label is empty. The formatted value follows the label in its own element, in the bold font weight, except in a locale whose `labelValue` message is not the label, a space, then the value, where the pill shows the full text as one label (FR3); a value that formats to an empty string renders no value element.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current source and tests                                             | verify             |
| FR2  | The value's budget is `maxLength` minus the lengths of the field and operator labels, and at least 10 characters. A longer string, `enum` label, absolute date, date range or `custom` value of a `custom` operator, and a single list item, end in "…". A list of two or more items whose joined text is longer reads as its count (`itemsCount`, or `entitiesCount` for an entity list); an `enum_list` whose operator is not `enum_list` reads as its count from two items. A relative date, a time and a number are not cut. A number reads through the locale's number format, with grouping, at most three fraction digits, and the operator's `units`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                                             | verify             |
| FR3  | The action button and the remove button are named by all the text the token shows: the catalog message `@astryx.powersearch.token.labelValue` with the label and the value, or the label alone when there is no value. The remove button's name is `@astryx.token.remove` with that text. When a locale's `labelValue` message is not the label, a space, then the value, the pill shows that full text as its label, in one weight, so the visible text and the names stay the same.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | WCAG 2.2 2.5.3, 4.1.2; `component:PowerSearch` FR24, FR25            | verify             |
| FR4  | With `onClick` the token has an action button. Activating it calls `onClick` once and stops the click there, so a handler around the token does not receive it. Without `onClick` the token has no action button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Current source and tests                                             | verify             |
| FR5  | With `onRemove` the token has a remove button that calls it; without `onRemove` it has none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Current source and tests; `component:Token`                          | verify             |
| FR6  | With `isDisabled` both buttons stay focusable, carry `aria-disabled="true"` and do nothing (`spec:AST-085` FR1, FR2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `spec:AST-085` FR1, FR2; `component:Token`                           | settled            |
| FR7  | Date values read in `timezoneID` as `component:PowerSearch` FR25 and FR26 state, in the provider's locale and calendar. On the server and in the hydrating render a `date_range` with a `NOW` or `RELATIVE` part reads as "date range" until the next render reads its days.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `component:PowerSearch` FR25, FR26                                   | settled            |
| FR8  | A development build throws a development error when `config` is missing. Host `data-*` attributes reach the Token's root (`architecture:public-component-api` INV5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Current source and tests; `architecture:public-component-api` INV5   | verify             |
| FR9  | Implementation gap: PowerSearch's own token, which it renders for a value type with no override, is a separate implementation, and this token differs from it. Its value words differ in the four places `component:PowerSearch`'s first open question lists (the "{n} entities" count, the locale number format with rounding and `units`, the length at which a list becomes a count, and the cut length and mark), and it does not cut a relative date. It also shows no photo for a single person, renders at the Token's default size whatever PowerSearch's `size`, moves focus to its action button on a pointer press where PowerSearch's token keeps focus where it was, and carries no `aria-haspopup` or `aria-expanded`, so PowerSearch's editor opens from it as an unnamed popover (`component:PowerSearch` FR24 names the editor only for its own tokens). `PowerSearchTokenProps` carries neither `size` nor the editor's open state. Conflict with `component:PowerSearch`: it calls this token the `components.Token` default (its overview and FR25), and PowerSearch does not render it. Whether the two converge is OQ1. | `component:PowerSearch` FR11, FR24, FR25 and its first open question | human decision     |
| FR10 | A public DOM component MUST accept `ref` (`architecture:public-component-api` INV8). Implementation gap: the token takes no `ref`, and no `className`, `style` or `xstyle`; `PowerSearchTokenProps` is the props type every custom token shares. Which element they name is OQ2.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `architecture:public-component-api` INV8                             | human decision     |

### Allowed variation

- **AV1 — Value type.** Each value type formats its own text (FR2, FR7).
- **AV2 — Surface.** A `components.Token` override that renders this token
  shows it in the popover presentation's field and on the bottom-sheet
  presentation's trigger, where PowerSearch passes no `onClick` or `onRemove`
  (`component:PowerSearch` FR11).

### Representative states

| State      | Required invariant                                                                                           | Allowed variation |
| ---------- | ------------------------------------------------------------------------------------------------------------ | ----------------- |
| editable   | Action and remove buttons, both named by the token's full text.                                              | Any value type.   |
| static     | No `onClick` and no `onRemove`: a static Token with the label and value.                                     | Any value type.   |
| disabled   | Both buttons focusable with `aria-disabled="true"`; neither acts.                                            | —                 |
| no value   | An `empty` value: the label alone, which also names the buttons.                                             | —                 |
| reordering | A locale whose `labelValue` message is not the label, a space, then the value: one label with the full text. | Any locale.       |

### Transformation and precedence order

- **ORD1 — Text.** The label first (FR1), then the value within its budget
  (FR2), then the full text from `labelValue` (FR3), which names the buttons
  and, in a reordering locale, is the pill's label.

### Performance and resources

- **PR1 — No retained resource.** The token adds no listener, observer,
  Effect or state.

## Accessibility contract

- **AR1 — Names.** The action and remove buttons are named by all the text
  the token shows (FR3), so the visible text is in each name (WCAG 2.2 2.5.3).
  Two tokens whose shown text differs have different names; a value that
  reads as a count (FR2) names the token by that count.
- **AR2 — Keyboard.** Tab reaches the action button, then the remove button;
  Enter or Space activates the focused one (`component:Token`).
- **AR3 — Disabled.** Disabled buttons keep their tab stops (FR6).

## Design relationships

No current design record governs component-local visual tuning. The token is
the shared Token; its value uses the bold font-weight token.

## Family and system relationships

- `component:PowerSearch` owns the props it passes (FR11, FR25), the editor,
  and its own token (FR24, its first open question).
- `component:Token` owns the Token's structure and routes the naming and
  popup attributes a caller passes to the inner button (FR10).
- `architecture:public-component-api` owns the `data-*` and `ref`
  requirements in FR8 and FR10.

## Verification map

| Contract | Verification                                                                                                                                            | Representative states                                                                       | Mutation or failure expectation                                                               | Audit section                          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------- |
| FR1      | `PowerSearchToken.test.tsx` label and value cases                                                                                                       | Colon join; empty operator label; `i18nKey`; empty value                                    | A missing value element, or a label not from the catalog, fails.                              | `audit:PowerSearchToken/behavior`      |
| FR2      | `PowerSearchToken.test.tsx` budget cases; evidence gap: the list, date, number and relative-date words have no test of their own                        | Full value; label-shrunk budget; the 10-character floor                                     | A budget that ignores the labels or drops below 10 fails.                                     | `audit:PowerSearchToken/behavior`      |
| FR3, AR1 | `PowerSearchToken.test.tsx` naming cases; `PowerSearchTokenAudit.a11y.chromium.spec.ts` rest receipts                                                   | Editable token; no value; a reordering locale; four tokens in light, dark and right to left | Removing the naming makes the naming cases and the receipts fail.                             | `audit:PowerSearchToken/accessibility` |
| FR4      | `PowerSearchToken.test.tsx` click and stop cases; audit spec keyboard and press steps                                                                   | Click; enclosing handler; Enter; pointer press                                              | A click that reaches the enclosing handler, or an action that does not call `onClick`, fails. | `audit:PowerSearchToken/behavior`      |
| FR5      | `PowerSearchToken.test.tsx` remove cases; audit spec remove step                                                                                        | With and without `onRemove`                                                                 | A remove button without `onRemove`, or a removal of another filter, fails.                    | `audit:PowerSearchToken/behavior`      |
| FR6, AR3 | `PowerSearchToken.test.tsx` disabled case                                                                                                               | Disabled                                                                                    | A native `disabled` attribute, or no `aria-disabled`, fails.                                  | `audit:PowerSearchToken/accessibility` |
| FR7      | `PowerSearchDateZone.test.tsx`; `PowerSearch.calendarSystems.test.tsx`                                                                                  | Host zones; provider calendars                                                              | A day read outside `timezoneID`, or a Gregorian date in another calendar, fails.              | `audit:PowerSearchToken/behavior`      |
| FR8      | `PowerSearch.missingProps.test.tsx`; `__tests__/hostDataAttributes.test.tsx`                                                                            | Missing config; host `data-*`                                                               | No development error, or a `data-*` attribute that does not reach the root, fails.            | `audit:PowerSearchToken/api`           |
| FR9      | Audit spec receipts of this token and of PowerSearch's own tokens (recorded, not failing); evidence gap: nothing fails when the two drift further apart | The override story; the multi-value story                                                   | —                                                                                             | `audit:PowerSearchToken/api`           |
| FR10     | Evidence gap: nothing covers the missing `ref` and styling inputs, which the type omits                                                                 | —                                                                                           | —                                                                                             | `audit:PowerSearchToken/api`           |

## Decision log

No component-local decision.

## Open questions

- **OQ1 — Should PowerSearch render `PowerSearchToken` as its own token, or should `PowerSearchToken` match PowerSearch's token — its value words, the single person's photo, PowerSearch's `size` and the editor's popup state — and should `PowerSearchTokenProps`, which every custom token shares, carry `size` and the open state for that?** (`human-api`)
- **OQ2 — Should the token accept `ref`, `className`, `style` and `xstyle` on its root, and should `PowerSearchTokenProps` carry them?** (`human-api`)

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
