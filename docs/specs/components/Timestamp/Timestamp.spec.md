---
schema_version: 3
template_version: 7
kind: component
id: component:Timestamp
authority: current
archive_reason: null
superseded_by: null
approved_by: cixzhang
approved_at: 2026-10-27
owners: [cixzhang]
review_triggers: [public-api, behavior, layout, theming, accessibility]
verified_by:
  [
    packages/core/src/hooks/useClipboard.test.tsx,
    .github/visual-baseline/manifest.json,
    packages/core/src/Timestamp/Timestamp.test.tsx,
    packages/core/src/Timestamp/tooltipEntries.test.ts,
    packages/core/src/theme/themingTargets.test.ts,
    apps/storybook/stories/Timestamp.stories.tsx,
    scripts/check-knowledge.mjs,
  ]
modules: []
families: [family:navigation-destinations]
design_specs: []
architecture:
  [
    architecture:component-theming-surface,
    architecture:internationalization,
    architecture:public-component-api,
    architecture:react-component-runtime,
    architecture:icon-resolution-and-component-slots,
    architecture:component-import-boundaries,
  ]
contributing: []
system_specs: [spec:AST-009, spec:AST-013/FR12, spec:AST-085, spec:AST-111/FR18]
---

# Timestamp component contract

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public contract         | A `time` element for a `value` (Unix seconds, milliseconds, or ISO 8601) in one of twelve `format`s, with optional live updates, time-zone suffix, a copyable hover card, and a link (`href`, `as`, `target`, `rel`).                                                                                                                                                                                                                                                                                                                                      |
| Behavior                | Relative output carries the full absolute date as its default accessible name; relative output, or configured `tooltipEntries`, attach a keyboard-reachable hover card of copyable rows. With `href` the timestamp is a link that holds the tab stop and opens the card when one is attached.                                                                                                                                                                                                                                                              |
| End-user impact         | Readers see compact or exact times in their locale; screen-reader users hear the full date and time zone; keyboard users can open and copy the exact time.                                                                                                                                                                                                                                                                                                                                                                                                 |
| Builder impact          | Optional: pass `href` (with `as` or a `LinkProvider` component for a router) to make the timestamp a link. Optional: set `calendar` on the `InternationalizationProvider` to write dates in another calendar. Optional: map the hover card's copy glyph through the `timestamp-copy` icon slot (FR10).                                                                                                                                                                                                                                                     |
| Compatibility/readiness | No default changes. FR11 adds the optional `href`, `as`, `target`, and `rel`; FR10 adds the opt-in `timestamp-copy` theme slot. Without a provider calendar the output is unchanged; under one, date-bearing formats change calendar, and calendars that need `Temporal` fall back to Gregorian where it is missing (the `spec:AST-013` FR12 exception). A provider locale with a `-u-ca-` keyword keeps Gregorian dates (`spec:AST-111` DEC-2); set the provider's `calendar` to choose one. One implementation gap is listed under Current-state impact. |
| Review checks           | Reject a relative timestamp without the full absolute name when the caller names nothing, a hover card without a tab stop, a linked timestamp whose `time` adds a tab stop of its own, a change that makes more server markup depend on the server's zone, or a crash on an unparseable value.                                                                                                                                                                                                                                                             |
| Governing rules         | `architecture:internationalization/INV4,INV8,INV10`; `spec:AST-111/FR18`; `spec:AST-013` FR12; `architecture:react-component-runtime/INV1,INV3,INV5`; `architecture:public-component-api/INV5,INV6,INV8`; `architecture:icon-resolution-and-component-slots/INV2,INV4–INV8`; `family:navigation-destinations/FR1,FR2,FR4,FR6`; `architecture:component-import-boundaries/INV10`.                                                                                                                                                                           |

This table is a review projection; the body below is authoritative.

## Intent

Timestamp shows one instant as human-readable text with machine-readable
semantics. It owns choosing and formatting the display, keeping relative
output current, the accessible name, and the hover card that reveals and copies
the exact time.

## Compatibility and migration

- Released default preserved: `yes`
- Compatibility class: additive link props (FR11); without them, no public
  prop, default, DOM, or styling change;
  date-bearing text follows the provider's calendar, which is Gregorian unless
  the application selects another. A provider locale with a `-u-ca-` keyword
  keeps Gregorian dates (`spec:AST-111` DEC-2); set the provider's `calendar` to
  choose one
- Controlled/uncontrolled behavior: not applicable; the current clock is
  internal state
- Additive theme surface (FR10): a theme may map the copy glyph through
  `componentIcons['timestamp-copy']`; with no entry, the glyph is unchanged.
- Additive link (FR11): `href`, `as`, `target`, and `rel` make the timestamp a
  link. Without `href`, the output is unchanged.
- Migration decision: none

Consumer migration instructions belong in consumer docs and release notes.

## Current-state impact

- **Absolute formats depend on the server's zone (FR3).** An absolute format
  other than `unix_seconds` renders in the host's time zone unless the caller
  passes `timezoneID`, so without it the same instant reads "Mar 25" from a
  UTC server and "Mar 26" from a Tokyo server, and a viewer in another zone
  gets a hydration text mismatch. An explicit `timezoneID` pins the rendering
  on the server and the client alike.

## Ownership boundary

**Owns**

- The `time` element, its `datetime` attribute, and the Text wrapper carrying
  the `timestamp` target.
- Value parsing, format selection, formatting, the time-zone suffix, and live
  updates.
- The accessible name of relative output.
- The hover card's rows, layout, copy buttons, and copy announcement.
- The optional link around the time: its tab stop, its look, and its place as
  the hover card's trigger.

**Does not own / non-goals**

- Hover card opening, placement, and dismissal — owned by HoverCard.
- Typography — delegated to `component:Text`.
- Locale and calendar resolution — owned by `architecture:internationalization`
  helpers.
- Clipboard writing and its live-region announcement mechanics — owned by the
  shared clipboard hook.
- The destination decision — owned by the shared navigation rule
  (`spec:AST-005`); the router handoff — owned by `useLinkComponent`
  (`family:navigation-destinations`).

## Public concepts

| Concept         | Closed values or states                                                                                                                                          | Meaning                                                   | Availability by variant/orientation/state   | Default  | Owner                 | Stability | Invalid-value behavior                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------- | -------- | --------------------- | --------- | -------------------------------------------------------------- |
| Value           | Unix seconds (below 10¹²), Unix milliseconds, or an ISO 8601 string                                                                                              | The instant shown.                                        | Always                                      | Required | `component:Timestamp` | Stable    | An unparseable value renders nothing and warns in development. |
| Format          | `relative`, `relative_short`, `auto`, `date`, `date_long`, `date_weekday`, `date_time`, `time`, `system_date`, `system_date_time`, `system_time`, `unix_seconds` | How the instant is written.                               | Always                                      | `auto`   | `component:Timestamp` | Stable    | TypeScript rejects other values.                               |
| Hover card rows | default (one copyable full-date row); configured `tooltipEntries`                                                                                                | What the hover card shows; each row may opt into copying. | Relative output, or any output with entries | default  | `component:Timestamp` | Stable    | An empty entry list counts as no configuration.                |
| Live            | on; off                                                                                                                                                          | Whether relative output refreshes.                        | Relative output                             | off      | `component:Timestamp` | Stable    | —                                                              |
| Link            | none; accepted `href`; rejected `href`                                                                                                                           | Whether the timestamp is a link to a destination.         | Always                                      | none     | `component:Timestamp` | Stable    | A rejected destination renders no link (FR11).                 |

### Contract block

This record's contract, in the vocabulary of `architecture:component-contracts`. `pnpm check:contracts` validates it.

```astryx
component: Timestamp
cites: [FR1, AR1, FR3, FR9, ORD3, PR1, FR4, FR8]
outcome:
  role: generic
  name: unnamed
  reachable: never
  sequential: read-then-actions
parts:
  root: {}
  formatted text: {}
  hover card: {}
  hover card row: {}
  copy button: {}
props:
  value:
    type: union[string,number]
    required: true
    doc: The date/time to display.
  format:
    type: named(TimestampFormat:enum[relative,relative_short,auto,date,date_long,date_weekday,date_time,time,system_date,system_date_time,system_time,unix_seconds])
    default: auto
    doc: Display format.
  timezoneID:
    type: string
    doc: IANA time zone the absolute formats render in, such as 'UTC' or 'America/Los_Angeles'.
  autoThreshold:
    type: number
    default: 604800
    doc: Threshold in seconds for 'auto' format to switch from relative to date_time.
  hasTooltip:
    type: boolean
    default: true
    doc: Whether to show a copyable hover card with the full date/time on hover or keyboard focus.
  tooltipEntries:
    type: list[named(TimestampTooltipEntry:record{timezoneID?:string,format?:named(TimestampTooltipFormat:host-data),label?:string,isCopyable?:boolean})]
    doc: Lines to show on hover, so one instant can be read (and optionally copied) in several time zones and/or formats at once.
  isTimezoneShown:
    type: boolean
    default: false
    doc: Whether to append the timezone abbreviation to the visible text.
  isLive:
    type: boolean
    default: false
    doc: Whether the relative time should update live (e.g.
  type:
    type: open-enum[body,large,label,supporting,code,display-1,display-2,display-3,inherit]
    default: supporting
    doc: Semantic text type from Text.
  size:
    type: named(TextSize:enum[4xs,3xs,2xs,xsm,sm,base,lg,xl,2xl,3xl,4xl])
    doc: Explicit font size override.
  color:
    type: open-enum[primary,secondary,disabled,placeholder,accent,inherit]
    default: secondary
    doc: Text color.
  weight:
    type: named(TextWeight:enum[normal,medium,semibold,bold])
    doc: Font weight override.
  href:
    type: string
    doc: When set, the timestamp is a link to this destination, such as a comment's permalink.
uses:
  relative-clock:
    part: formatted text
    bind: {live: prop.isLive}
  copy-feedback:
    part: copy button
    bind: {}
```

### Relative clock module block

The behavior this component composes, in the vocabulary of `architecture:component-contracts`: the ports its contract binds and the host events the module takes. Only this component uses it.

```astryx
module: relative-clock
ports:
  live: {type: boolean, doc: The live the component binds.}
  relative: {type: boolean, doc: The output is relative.}
  date: {type: number, doc: The timestamp in ms.}
  nextDue:
    type: number
    doc: 'When the relative phrase next changes, by FR4''s tiers: every second under a minute, 30 seconds under an hour, a minute under a day, five minutes beyond.'
timers:
  tick: {after: 'until:prop.nextDue', fires: tick}
```

## Behavioral and layout contract

| ID   | Invariant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Basis                                                                                       |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| FR1  | Timestamp renders a Text element (default `type="supporting"`, `color="secondary"`, with `size` and `weight` passed through) carrying the `timestamp` target, which reflects the resolved format beside Text's type and color reflection; inside it an inline `time` element inherits the typography and carries the instant's ISO 8601 `datetime`. An unparseable value renders nothing and logs a development warning.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Current source and tests                                                                    |
| FR2  | `auto` shows `relative` when the instant is within `autoThreshold` seconds of now (default seven days) and `date_time` otherwise. `relative` uses the locale's long relative phrase and `relative_short` its narrow phrase; a value a few seconds in the future reads as "now". Past a day's span, `relative` and `relative_short` count whole calendar months between the instant and now, on the Gregorian calendar in the viewer's time zone: fewer than one reads in days, and twelve or more reads in whole calendar years. The past day count is whole calendar days in the same time zone, in both forms, so an instant on the day before yesterday reads "2 days ago" and "2d ago". For example, June 25 seen on December 22 reads "5 months ago". Absolute formats use the shared instant formatter in the provider locale. The date-bearing formats (`date`, `date_long`, `date_weekday`, `date_time`, and the full date of FR5 and FR7) write the date in the calendar that the provider resolves (`spec:AST-111` FR2, FR5, FR18), which is Gregorian unless the application selects another; a locale's default calendar never applies, and `date_time` keeps its time of day. Each names the month and day that `component:Calendar` shows. `time`, the relative formats, `system_*`, and `unix_seconds` do not depend on the provider's calendar. `system_*` formats are machine-readable Gregorian ISO, and `unix_seconds` is zone-independent. `isTimezoneShown` appends the zone abbreviation to `date_time` and `time` only.                                    | Current source and tests                                                                    |
| FR3  | Server markup does not depend on the server's time zone and hydrates without a mismatch. A format that needs the clock renders `date_time` in UTC and the Gregorian calendar with the zone shown until the client can read the clock; the client then shows the resolved format without committing the UTC placeholder. A calendar that needs `Temporal` hydrates without a mismatch only when the server and the browser resolve it the same way (the `spec:AST-013` FR12 exception). Implementation gap: absolute formats other than `unix_seconds` render in the host's time zone unless the caller passes `timezoneID`, so without it their server markup depends on the server's zone and hydrating it in another zone produces a text mismatch (Current-state impact).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Current source and tests                                                                    |
| FR4  | With `isLive` and relative output, the clock refreshes every second under a minute old, every 30 seconds under an hour, every minute under a day, and every five minutes beyond; the timer is cleared on unmount or when the inputs change. Locale changes update the output live.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Current source and tests                                                                    |
| FR5  | Relative output is named by its visible text, a comma, then the full absolute date and the long time-zone name, unless a caller names the element; absolute output adds no name. A caller's explicit `aria-label` reaches the element (`architecture:public-component-api` INV5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                                                                    |
| FR6  | When `hasTooltip` is true and the output is relative or `tooltipEntries` is non-empty, a lazily loaded HoverCard named "Timestamp details" attaches above the timestamp, opening on hover and on keyboard focus; the `time` element gains `tabIndex={0}`; under FR11 the link holds the tab stop instead. Otherwise no card renders and the `time` adds no tab stop. Focus placed on the timestamp stays there when the card attaches (`spec:AST-085` FR4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Current source and tests                                                                    |
| FR7  | The card is a description list in a grid: an optional label column (present when any row has a label), the value column, and a trailing action column (present when any row is copyable). Without entries it has one copyable row with the full absolute time in the viewer's zone. Each configured entry is one row in the given order, rendered in its own time zone and format, read-only unless `isCopyable`. An entry without its own `timezoneID` renders in the Timestamp's `timezoneID` when one is set, else the viewer's zone. An unknown time zone does not crash. A description list holds only name-value groups (WCAG 2.2 1.3.1). Each row is a name-value group; a row without a label is named by its time zone's long name, which is visually hidden. A copy button sits inside its row's value.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                                                                    |
| FR8  | A copy button is a small ghost IconButton on the `timestamp-copy-button` target, named "Copy {value}" with a "Copy" tooltip; activating it writes the row's value to the clipboard, switches to the copied glyph (`check` unless a theme maps `timestamp-copy`, FR10) and the "Copied" name and tooltip for 1.5 seconds, and announces "Copied" politely. A failed write shows the `close` glyph (with no theme mapping) and the name and tooltip "Failed to copy value to clipboard." for the same 1.5 seconds and announces that text once; the error itself is not shown (Owner decision, Nov 6 2026 (Cindy)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests                                                                    |
| FR9  | `ref`, `data-testid`, and other supported DOM, ARIA, data, and event props reach the `time` element, inside a link too (FR11); `xstyle`, `className`, and `style` reach the Text wrapper. A caller `aria-labelledby` names the element in place of FR5's name. A caller's explicit `tabIndex` reaches the element (`architecture:public-component-api` INV5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Current source and tests                                                                    |
| FR10 | The copy button's glyph resolves through the `timestamp-copy` component icon slot, passing `{copied}`, which is true while the copied state (FR8) shows. With no theme entry, the glyph is `copy`, `check` while copied, and `close` while a failed copy shows; `copied` is false during a failure, so a theme-mapped slot keeps its rest glyph then. When the slot resolves to no icon (a theme value of `null`, a slot function that returns `null`, or a request with `icon: null`), only the glyph is hidden: the button keeps its size, name, tooltip, and copy behavior, and shows no glyph at rest, while copied, or while a failed copy shows. A request `size` changes only the glyph, never the button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Current source and tests; `architecture:icon-resolution-and-component-slots/INV2,INV4–INV8` |
| FR11 | With `href`, the `time` renders inside a link from the shared link component (`as`, else the `LinkProvider` component, else a native anchor), inside the Text wrapper. The link takes `target` and `rel`, and a `_blank` target adds `noopener noreferrer` to `rel` through Link's shared rule. The link takes the text color, has no underline at rest, underlines on hover on hover-capable pointers, and shows the shared focus-visible outline. The link is the tab stop, and the `time` adds no `tabIndex`; a caller's own `tabIndex` still reaches the `time` (FR9). Safari puts links in the Tab order only under its "Press Tab to highlight each item" setting. While a card is attached (FR6), the link is its trigger: hover and focus on the link open the card, and the link carries `aria-haspopup="dialog"`, `aria-expanded`, and, while the card is open, `aria-controls`, which the link role supports (HoverCard's shared trigger rule). The link component renders an anchor with `href` and passes `ref`, `className`, and `style` to it; the card attaches to that element. On touch, a tap follows the link and opens no card (HoverCard's action-trigger rule). Event props, `onClick` included, stay on the `time` (FR9), so a keyboard activation of the link does not run `onClick`. The link takes its accessible name from its content, so relative output names it as FR5 says. A destination that the shared navigation rule rejects renders no link, and the timestamp behaves as without `href` (`family:navigation-destinations` FR1, FR4, AV1). | Current source and tests                                                                    |

### Allowed variation

- **AV1 — Locale wording.** Phrases, month names, and zone names follow the
  provider locale.
- **AV2 — Theme paint.** A theme may restyle `timestamp` per format, type, and
  color, and `timestamp-copy-button`, without changing the output text.

### Representative states

| State                 | Required invariant                                                                                                                                        | Allowed variation |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Relative, recent      | Relative phrase; full-date name; tab stop; hover card with one copyable row.                                                                              | Locale.           |
| Auto, old             | `date_time`; no name; no card unless entries are configured.                                                                                              | Threshold.        |
| Absolute with entries | Card attached with configured rows; tab stop; no added name.                                                                                              | Entries.          |
| Server render         | Markup identical across server zones; clock-dependent formats show UTC `date_time` with zone (absolute formats use the server's zone today, the FR3 gap). | —                 |
| Live                  | Relative phrase refreshes at the tier's interval.                                                                                                         | —                 |
| Unparseable           | Nothing rendered; development warning.                                                                                                                    | —                 |
| Provider calendar     | Date-bearing output, the card's full date, and the relative name in that calendar; `date_time` keeps its time; `system_*` stays Gregorian ISO.            | Calendar, locale. |
| `hasTooltip={false}`  | No card, and the `time` adds no tab stop, even with entries.                                                                                              | —                 |
| Linked                | Link holds the tab stop; while a card is attached, hover and focus on it open the card and it names the open card.                                        | Router component. |

### Transformation and precedence order

- **ORD1 — Display format.** Clock pending → UTC `date_time`; else `auto` →
  relative or `date_time` by threshold; else `format`.
- **ORD2 — Card rows.** Non-empty `tooltipEntries` → the default full-date row.
- **ORD3 — Time element attributes.** `datetime` and `data-testid` are set,
  then caller props; the relative name and the card's tab stop apply only
  where the caller sets no `aria-label` or `tabIndex`. With a link, the tab
  stop goes to the link (FR11).

### Performance and resources

- **PR1 — Bounded work.** Only relative output with `isLive` runs a timer, at
  most one per instance, cleared on change or unmount; the hover card module
  loads only when a card is attached; copy state exists only for copyable rows.

## Accessibility contract

- **AR1 — Machine-readable instant.** The `time` element carries the ISO 8601
  instant in `datetime`.
- **AR2 — Full name for relative output.** Relative output is named by its
  visible text, then the full absolute date with the spelled-out time zone
  (WCAG 2.2 3.1.4). A button, link, or radio named from content that includes
  the timestamp keeps the words it shows in its name (WCAG 2.2 2.5.3).
  While the Timestamp, or a control named from its content that holds it, has
  focus, a live refresh waits: the visible words and the accessible name stay
  as they were, and both update when focus leaves (`spec:AST-037` FR9; WCAG
  2.2 2.5.3).
- **AR3 — Keyboard-reachable card.** While a card is attached the timestamp is
  a tab stop and the card opens on focus. Without a card the `time` adds no
  tab stop; a link (FR11) is a tab stop of its own.
  The focusable `time` is the card's anchor and keeps focus while the card
  loads and attaches. While the card is open, the `time` names it through
  `aria-controls`; it carries no `aria-haspopup` or `aria-expanded`, which the
  time role does not support. Hover and focus on the `time` open the card;
  empty layout space around it does not. With a link (FR11), the link is the
  tab stop and the card's anchor in place of the `time`: it names the open
  card through `aria-controls` and carries `aria-haspopup` and
  `aria-expanded`, which the link role supports.
- **AR4 — Copy feedback.** Copy buttons are named with their value, and a copy
  is announced politely.

## Design relationships

| Anatomy or state | Design requirement                                                   | Representation authority | Hierarchy role | Component contract |
| ---------------- | -------------------------------------------------------------------- | ------------------------ | -------------- | ------------------ |
| Formatted text   | The instant in compact or exact form, in supporting type by default. | Current source and docs  | Prominent      | FR1–FR5, FR11      |
| Hover card       | A copyable card with the exact time or configured rows.              | Current source and docs  | Supporting     | FR6, FR7, AR3      |
| Hover card row   | An optional label beside one rendering of the instant.               | Current source and docs  | Supporting     | FR7                |
| Copy button      | Copies one row's value with brief confirmation.                      | Current source and docs  | Supporting     | FR8, FR10, AR4     |

### Theming anatomy

<!-- anatomy-theming:v1 -->

```json
{
  "Formatted text": {"target": "timestamp"},
  "Hover card": {
    "delegatesTo": {"owner": "component:HoverCard", "target": "hover-card"}
  },
  "Hover card row": {
    "none": {
      "reason": "reachability-gap: rows render inside the hover card content without a component-owned class"
    }
  },
  "Copy button": {"target": "timestamp-copy-button"}
}
```

## Family and system relationships

- `architecture:internationalization` owns locale resolution, live locale
  changes, the shared formatter, and calendar resolution with its Gregorian
  default; `spec:AST-111` FR18 sets which formats follow the calendar. FR2 and
  FR4 rely on them.
- `architecture:react-component-runtime` owns valid initial render and timer
  cleanup; FR3 and FR4 apply them.
- HoverCard owns the card surface; Timestamp supplies its content, name, and
  trigger focusability: the `time`'s tab stop, or the link under FR11.
- `family:navigation-destinations` owns the destination rule and the router
  handoff of FR11's link; Timestamp owns the link's tab stop, look, and place
  as the card's trigger.

### `spec:AST-013` FR12 exception — calendars that need `Temporal`

- **Capability:** date-bearing output in calendars other than the Gregorian,
  Buddhist, Minguo, and Japanese calendars, which need the runtime's `Temporal`.
- **Reduction:** where `Temporal` is missing or does not support the calendar,
  as in Safari on macOS and iOS, such a calendar resolves to `gregory` before
  the first render and warns once in development, on the server and in the
  browser, naming `temporal-polyfill/full/global` (`spec:AST-111` FR5). The
  date-bearing formats, the card's full date, and the relative name then write
  Gregorian dates. An application that loads a `Temporal` polyfill gets the
  full calendar. A server without `Temporal` renders Gregorian text, which a
  browser with `Temporal` does not match, so a server-rendered application
  loads `Temporal` on the server too.
- **Preserved obligations:** `spec:AST-013` FR7 and FR8, and FR9 whenever the
  server and the browser resolve the calendar the same way, outside the case of
  the Chinese and Dangi calendars in `spec:AST-111` FR19. The Gregorian output
  keeps the instant, its accessible name, the hover card, and copying; nothing
  throws.
- **Evidence:** `Timestamp.test.tsx` calendar-system tests with a `Temporal`
  polyfill and with `Temporal` removed, and "hydrates a clock format rendered
  on a server without Temporal". Evidence gap: no real-browser run, and no
  hydration test of an absolute date format, under a calendar that needs
  `Temporal`.
- **Owner:** `nynexman4464`.
- **Review condition:** Safari ships `Temporal`.

## Verification map

| Contract            | Verification                                                                                                                                                                                                                                                                                                                                                                                                                          | Representative states                                                                                                                                                                                                                                                                                                                                            | Mutation or failure expectation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Audit section              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| FR1, FR2            | `Timestamp.test.tsx` format, auto, locale, calendar-system, invalid-value, and target-reflection tests; `tooltipEntries.test.ts` calendar tests; stable visual baseline `core-timestamp--default`                                                                                                                                                                                                                                     | Every format; thresholds; calendar months (June 25 seen on December 22, January 31 seen on February 28, and eleven months against a year at 360 to 366 days); locales; `persian`, `hebrew`, and `buddhist` under English and native locales, with and without `Temporal`; `iso8601`; `chinese` where `Intl` and `Temporal` disagree; unparseable values; default | A wrong phrase, a crossed tier, a non-Gregorian year without a provider calendar, a date-bearing format that ignores the provider calendar or names another day than `component:Calendar`, a changed `system_*` or `time` output, a missing `time` element or `datetime`, a crash, or a missing development warning for an unparseable value fails; a changed default type or color comes back changed for review.                                                                                                                                                                                                                                                                  | `audit:Timestamp/behavior` |
| FR3                 | `Timestamp.test.tsx` server-rendering suite and "hydrates a clock format rendered on a server without Temporal"                                                                                                                                                                                                                                                                                                                       | Server zones; hydration                                                                                                                                                                                                                                                                                                                                          | Zone-dependent markup, a hydration mismatch, or a committed placeholder fails. Gap: no test covers an absolute format rendered on a server in another zone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `audit:Timestamp/behavior` |
| FR4, PR1            | `Timestamp.test.tsx` live-update, refresh-cadence, and locale tests                                                                                                                                                                                                                                                                                                                                                                   | Live relative output; each refresh tier; unmount and a switch off live; locale change                                                                                                                                                                                                                                                                            | A missing refresh, a refresh at another tier's interval, a timer left after unmount or after live stops, or a stale locale fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `audit:Timestamp/behavior` |
| FR5, AR2            | `Timestamp.test.tsx` naming tests                                                                                                                                                                                                                                                                                                                                                                                                     | Relative, absolute, time-zone spelling, inside a button and a radio label, a live refresh paused while a control it names has focus, and not for a control with its own name or a focused log                                                                                                                                                                    | A missing or short-zone name, a relative name that does not start with the visible text, a button or radio named from content that loses the timestamp's visible words, or a name on absolute output fails. A caller `aria-label` replaced on relative output fails.                                                                                                                                                                                                                                                                                                                                                                                                                | `audit:Timestamp/a11y`     |
| FR6, AR3            | `Timestamp.test.tsx` keyboard-reachability suite; `Timestamp.a11y.browser.spec.ts` (Chromium and WebKit): focus stays on the `time` across the lazy attach, `aria-controls` names the open card, and axe passes                                                                                                                                                                                                                       | Relative, absolute, disabled, entries removed                                                                                                                                                                                                                                                                                                                    | A missing tab stop, `aria-expanded` on the `time`, or a stray tab stop fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `audit:Timestamp/a11y`     |
| FR7, FR8, AR4       | `Timestamp.test.tsx` hover-card suites, including "keeps a copyable labelled card a valid description list" and the default card's hidden zone name, and "names and announces a failed copy, then returns to rest"; `tooltipEntries.test.ts`; `useClipboard.test.tsx`                                                                                                                                                                 | Default row, entries, copyable rows, unknown zone, a failed copy                                                                                                                                                                                                                                                                                                 | A wrong row count or order, an unpaired label, a copy button on a read-only row, a wrong copied value, a missing copied state, or a missing announcement fails, as do a copied state that does not last 1.5 seconds and a failed copy that keeps the rest name or tooltip or is not announced assertively. Axe runs on the open default card in `Timestamp.a11y.browser.spec.ts`, its `definition-list` rule included. Gap: the grid columns have no automated check.                                                                                                                                                                                                               | `audit:Timestamp/behavior` |
| FR9                 | `Timestamp.test.tsx` ref, test-id, pass-through, wrapper-style, and `aria-labelledby` tests                                                                                                                                                                                                                                                                                                                                           | Ref, test id, caller props                                                                                                                                                                                                                                                                                                                                       | A ref, test id, or caller prop missing from the `time` element fails. A caller `tabIndex` replaced while a card is attached fails. `xstyle`, `className`, or `style` missing from the Text wrapper, or a relative name in place of a caller `aria-labelledby`, fails.                                                                                                                                                                                                                                                                                                                                                                                                               | `audit:Timestamp/behavior` |
| FR10                | `Timestamp.test.tsx` copy icon slot suite; the slot inventory test                                                                                                                                                                                                                                                                                                                                                                    | No entry (including the failed-copy `close`), a slot function in both states and during a failure that follows a success, `null`, a size request                                                                                                                                                                                                                 | The glyph ignores the slot or its state, a failed copy draws anything but `close` with no entry or passes `copied: true` to a slot, `null` removes the button, its name, or its copy action, a size request resizes the button, or the consumer docs do not list the slot.                                                                                                                                                                                                                                                                                                                                                                                                          | `audit:Timestamp/theming`  |
| FR11, AR3           | `Timestamp.test.tsx` "as a link (href)" suite; `Timestamp.a11y.browser.spec.ts` linked case (Chromium and WebKit): the `time` adds no tab stop, the link names the open card, passes axe, and Enter follows it; before the card loads, a tap on the link follows it and opens no card, and keyboard or mouse focus on the link opens the card when it loads (tap and mouse: Chromium; WebKit does not focus a tapped or clicked link) | Native link with a new-tab target; `LinkProvider`; an `as` swap while the card is open; a rejected destination; an absolute format; a click on the `time` inside a link                                                                                                                                                                                          | A second tab stop, a card that opens from the `time` instead of the link, popup state missing from the link, a card left on a replaced link or a removed card still named, a rejected destination that renders a link or calls the router, a `_blank` link without `noopener noreferrer`, or an `onClick` that leaves the `time` fails. A card that opens on a tap, or one that stays shut for keyboard or mouse focus before it loads, fails. On an audit pull request, `TimestampAudit.a11y.chromium.spec.ts` also checks the link's text color, no underline at rest, the hover underline and a painted focus indicator. Gap: outside an audit, no test asserts the link's look. | `audit:Timestamp/a11y`     |
| Theming anatomy map | `scripts/check-knowledge.mjs`                                                                                                                                                                                                                                                                                                                                                                                                         | Consumer anatomy, targets, HoverCard delegate                                                                                                                                                                                                                                                                                                                    | Missing, extra, or stale mappings fail repository validation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `audit:Timestamp/theming`  |
| AR1                 | `Timestamp.test.tsx` `datetime` tests for a relative and an absolute format, and for a seconds and a milliseconds value                                                                                                                                                                                                                                                                                                               | `relative`, `date_long`; seconds and milliseconds                                                                                                                                                                                                                                                                                                                | A missing or wrong ISO `datetime` on those formats or values fails.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `audit:Timestamp/a11y`     |
| AR2, AR4            | Accessibility-tree evidence (`spec:AST-009` FR3)                                                                                                                                                                                                                                                                                                                                                                                      | Relative output; copy buttons                                                                                                                                                                                                                                                                                                                                    | Gap: no accessibility-tree check proves the computed name of relative output or the copy-button names; the unit tests query the DOM.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `audit:Timestamp/a11y`     |

## Decision log

### DEC-1 — A Timestamp loads the shared link path with it

**Reference:** `component:Timestamp/DEC-1`
**Decider:** `nynexman4464`, `2026-12-04`

FR11's link renders through `useLinkComponent`, which checks the destination
before any sink (`family:navigation-destinations` FR1). Timestamp imports that
path statically, so it is on first load wherever Timestamp is, with or without
`href`. It costs under 0.8
KB gzip on a page that renders only Timestamp, and under 0.3 KB on a page
that also renders Link and Avatar. The engineering owner accepts that cost
over the allowance of `architecture:component-import-boundaries` INV10.

Rejected: a separate import for a linked timestamp, which splits one
component's API to save under 1 KB.

## Open questions

None.

## Content boundary

This file does not duplicate consumer prop tables/examples, current audit
results, implementation steps, or family/system rules. It links to their owners.
