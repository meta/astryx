---
# Draft. Before publishing, confirm the "Breaking changes in 0.8.0" list against the v0.8.0 release.
title: 'Astryx v0.8.0: faster pages, smoother touch, and windowed tables'
description: 'What shipped from v0.7.1 through v0.8.0: less JavaScript on first load, smoother touch and sheets that stack, windowed tables, more calendars, new components in Core, a CLI you install once, and motion and theme tools.'
date: '2026-12-14'
type: 'update'
draft: true
authors:
  - 'team'
tags:
  - 'Release'
  - 'Components'
  - 'Theming'
  - 'Accessibility'
---

Astryx v0.8.0 brings together everything shipped in 24 patch releases, v0.7.1 through v0.7.24, and the breaking changes that waited for a minor release. Pages load less JavaScript, touch feels smoother and sheets stack on a phone, tables window large data, date fields show more calendars, and the CLI installs once for your computer. [Upgrading to 0.8.0](#upgrading-to-0-8-0) lists what to check.

## Faster pages

Pages load less JavaScript and do less work as they first paint, with no change to your code.

- A [`List`](/components/List) without `animatedLayout`, and so every [`CheckboxList`](/components/CheckboxList), no longer loads the row layout animation. Where nothing else on the page loads it, that is about 28–32 KB less JavaScript before first paint.
- A page whose components bring no tooltip code, such as one with only [`Text`](/components/Text) and [`Heading`](/components/Heading), loads about 9.6 KB less.
- [`Selector`](/components/Selector) and [`MultiSelector`](/components/MultiSelector) load their bottom-sheet frame, and the mobile navigation drawer loads, when someone first reaches for them. [`DateRangeInput`](/components/DateRangeInput) loads its popover calendar the same way, and [`Table`](/components/Table) loads row windowing only when you turn it on.
- [`Switch`](/components/Switch) measures its track at the first press. Truncating Text and Heading, and scrolling regions such as [`LayoutContent`](/components/LayoutContent), wait for the browser's own layout instead of forcing one when they mount.

## Touch and gestures

On a phone or a tablet, more components follow the finger. Taps work as before.

### Run a row's action with a swipe

With `swipe` on [`Item`](/components/Item) or [`ListItem`](/components/ListItem), a full swipe runs the row's outermost action, as phone lists do, and a two-finger swipe on a trackpad moves the row too.

![A phone list of five notifications. A finger drags Notification 2 to the left and a red Dismiss action with a trash icon slides out behind it. The finger keeps going, the action stretches across the whole row, and on release the row is removed and the rows below move up.](/blog/astryx-v0-8-0/swipe-to-dismiss@2x.webp)

```tsx
import {createSwipe} from '@astryxdesign/core/Swipe';

const mail = createSwipe({
  trailing: [
    {
      id: 'archive',
      label: 'Archive',
      onActivate: ({itemKey}) => archive(itemKey),
    },
  ],
});

<ListItem label="Inbox" itemKey={message.id} swipe={mail} />;
```

Define the swipe once with [`createSwipe`](/components/createSwipe) at module scope, or in `useMemo` when its handlers need component state; each handler reads its row from `itemKey`. `swipe` replaces the older `swipeActions` and `swipeBehavior` props, which 0.8.0 removes; `astryx upgrade` rewrites them for you.

### Drag a switch or a segmented control

A finger can now drag a Switch's thumb: it lifts on press and flips once the finger has crossed most of the track. [`SegmentedControl`](/components/SegmentedControl) tracks a drag across its segments and springs the selection into place. A tap still toggles or selects, and both also drag with a mouse or a pen.

![A Day, Week, Month and Year to date segmented control on a phone. A finger presses Day and drags right; the selection follows the finger across Week and Month to Year to date, comes back to Month, and stays on Month when the finger lifts. A tap on Day slides the selection back.](/blog/astryx-v0-8-0/segmented-control-drag@2x.webp)

### Reorder a list by dragging

Give a List a `reorderable` made by [`createReorderable`](/components/createReorderable), and each row with an `itemKey` gets a drag handle. On a touch screen, hold the handle to pick up the row. A mouse drags the handle at once. With a keyboard, the handle's reorder mode moves the row with Move up and Move down.

![A phone list of mail folders, each row with a grip handle at its end. A finger holds the handle on Sent until the row lifts, drags it down past Drafts and Archive while a line marks where it will land, and lets go; Sent settles below Archive.](/blog/astryx-v0-8-0/list-reorder@2x.webp)

```tsx
const reorderable = createReorderable({
  onReorder: ({key, to}) => moveTask(key, to),
});

<List reorderable={reorderable}>
  {tasks.map(task => (
    <ListItem key={task.id} itemKey={task.id} label={task.title} />
  ))}
</List>;
```

### Pick a menu item by sliding

You can still tap a [`DropdownMenu`](/components/DropdownMenu) or [`MoreMenu`](/components/MoreMenu) to open it, then tap an item. With a finger or a pen, an anchored menu now also opens as you press its button, so you can slide onto an item and lift to pick it in one gesture. Inside a scrolling area it waits a moment, so a scroll that starts on the button still scrolls.

![On a phone, a finger presses an Actions button and its menu of Edit, Duplicate, Download and Delete grows out of the button while the finger is still down. Without lifting, the finger slides down over Edit to Duplicate, each row highlighting under it, and lifts on Duplicate; the menu closes.](/blog/astryx-v0-8-0/menu-press-and-slide@2x.webp)

### Get phone behavior in more places

- **Photos page and zoom.** In [`Lightbox`](/components/Lightbox), drag or flick between items, pinch to zoom, and drag a photo down from its fitted size to close the viewer.
- **Layers grow into place.** [`AlertDialog`](/components/AlertDialog) scales into place under a finger. Anchored layers slide in from the side they land on, or scale in place when they open over their trigger.
- **Targets are easier to hit.** Under a finger, checkboxes, radio options, switches, buttons and list rows grow their touch target toward 44 px where neighboring controls leave room.

## Sheets and popovers

Sheets stack the way people expect, and popovers can become sheets on phones.

### Stack one sheet on another

A modal [`BottomSheet`](/components/BottomSheet) opened over another sits on top of it under one backdrop, and Escape or a swipe closes only the top sheet. When a step's own button closes its sheet and opens the next, the new sheet takes its place and the backdrop stays steady. New multi-step flows don't need [`BottomSheetSwitcher`](/components/BottomSheetSwitcher); existing ones keep working.

![On a phone, a Places bottom sheet lists Lisbon, Kyoto and Oaxaca, each with a Details button, over a dimmed page. Tapping Kyoto's Details opens a Kyoto sheet on top of it: the Places sheet steps back and stays visible behind, under one dimmed backdrop. A finger swipes the Kyoto sheet down; only that sheet closes, and the Places sheet comes forward again.](/blog/astryx-v0-8-0/stacked-bottom-sheets@2x.webp)

### Show a popover as a sheet on phones

[`Popover`](/components/Popover) takes `presentation`: `'popover'`, the default, `'bottom-sheet'` to always use a sheet, or `'adaptive'` for a sheet on compact touch screens. [`PowerSearch`](/components/PowerSearch) and [`Tokenizer`](/components/Tokenizer) default to `'adaptive'`; pass `presentation="popover"` to keep the popover. Adaptive menus and selectors share one rule for what counts as phone-sized.

```tsx
<Popover label="Filters" presentation="adaptive" content={<FilterForm />}>
  <Button label="Filters" variant="secondary" />
</Popover>
```

[`usePopover`](/components/usePopover) takes `anchorRef` to sit a popover on another element, and `tabBehavior` to choose whether Tab stays inside, which it does by default.

## Forms and dates

Date fields show the calendar people use, and fields hold an entry error until the person is done.

### Show dates in the calendar people use

Set `calendar` on [`DateInput`](/components/DateInput), [`DateTimeInput`](/components/DateTimeInput), [`DateRangeInput`](/components/DateRangeInput) or [`Calendar`](/components/Calendar), such as `'persian'`, `'hebrew'`, `'japanese'` or `'buddhist'`, or set it once on [`InternationalizationProvider`](/components/InternationalizationProvider). Below, the same field shows two calendars side by side. In each, the value your app stores stays a Gregorian ISO date.

```tsx
<DateInput
  label="Start date"
  calendar="persian"
  value={start}
  onChange={setStart}
/>
```

![Two date fields for the same day side by side, each with its calendar open. On the left, a right-to-left Persian field labeled تاریخ شروع, Persian for start date, shows 11 Aban 1405, with the month of Aban in Persian digits. On the right, a right-to-left Hebrew field labeled תאריך התחלה, Hebrew for start date, shows 22 Heshvan 5787, the same day in the Hebrew calendar.](/blog/astryx-v0-8-0/date-input-calendars@2x.webp)

Japanese and Buddhist dates work in every browser. Persian, Hebrew and the other calendars need `Temporal`, so load a polyfill where the browser lacks it; without one, the field shows Gregorian dates.

### Hold entry errors until the person is done

DateInput, DateTimeInput and [`TimeInput`](/components/TimeInput) take `entryErrorBehavior`. With `'blur-or-enter'`, a field holds its own entry error until the person presses Enter or leaves the field. Set `defaultEntryErrorBehavior` on [`FormLayout`](/components/FormLayout) for the whole form; [`NumberInput`](/components/NumberInput) takes the same value and already waits for Enter or blur. `onEntryErrorChange` tells your app why the field rejected the text.

```tsx
<FormLayout defaultEntryErrorBehavior="blur-or-enter">
  <DateInput label="Check-in" value={checkIn} onChange={setCheckIn} />
  <TimeInput label="Arrival time" value={arrival} onChange={setArrival} />
</FormLayout>
```

### Keep fields usable on a phone

- **Fields stay above the keyboard.** [`TextInput`](/components/TextInput), [`TextArea`](/components/TextArea) and NumberInput scroll just above the on-screen keyboard as it opens, with nothing to turn on, and [`ChatLayout`](/components/ChatLayout) keeps its composer above it.
- **Keys say what they do.** Search fields ask the keyboard for its Search key, and `enterKeyHint` sets the label on the Enter key without changing what Enter does.
- **Date ranges open in a sheet.** On a phone or a tablet, DateRangeInput now picks the range in a bottom sheet of scrolling months. Pass `presentation="popover"` to keep the popover.

### Find field edges and set more options

- **Edges people can find.** Text fields, checkboxes and radio boxes use a new theme role, `--color-border-control`, at 3:1 or more against the surface and the page (WCAG 2.2 non-text contrast).
- **Smaller additions.** CheckboxList takes `isRequired` and `isOptional`, and TextArea takes `htmlMaxLength`. TimeInput and DateTimeInput now default `hourFormat` to the locale's; pass `hourFormat="12h"` to keep 12-hour time.

## Tables

Tables window large data and load more rows as people scroll.

### Window the rows and columns of a large table

Pass [`useTableRowsVirtualization`](/components/useTableRowsVirtualization) for fixed-height, flat rows, [`useTableColumnsVirtualization`](/components/useTableColumnsVirtualization) for wide tables, or both, to a Table's `virtualization` prop. Table mounts only the cells near the viewport, keeps pinned columns and the focused cell mounted, and keeps native table semantics. Row numbers and row selection keep working.

![A table of 10,000 account rows and 300 metric columns, with row numbers and checkboxes. It scrolls down past rows 200, 400 and 600 to row 900, every screen fully drawn, then scrolls sideways through the metric columns past Metric 200.](/blog/astryx-v0-8-0/table-windowing@2x.webp)

### Load more rows as people scroll

[`useTableInfiniteScroll({hasMore, isLoading, onLoadMore})`](/components/useTableInfiniteScroll) loads the next batch as people scroll, with a busy button that announces progress. This example uses both:

```tsx
const virtualization = useTableRowsVirtualization({
  rowHeight: 56,
  initialViewportHeight: 480,
});
const infiniteScroll = useTableInfiniteScroll<Order>({
  hasMore,
  isLoading,
  onLoadMore: loadMoreOrders,
});

<Table
  data={orders}
  columns={columns}
  idKey="id"
  virtualization={virtualization}
  plugins={{infiniteScroll}}
/>;
```

### Link pages, read cut-off labels and theme rows

- **Pagination links.** Pass `getPageHref` and [`Pagination`](/components/Pagination)'s controls render as real links.
- **Full text on focus.** A [`Button`](/components/Button) label or a sortable column heading that is cut short shows its full text in a tooltip when keyboard focus reaches it.
- **Theme states for rows.** Body rows carry `parity`, and selected rows carry the `selected` state, so a theme can stripe and highlight them.

## New components

These components are new in Core:

- **[`Drawer`](/components/Drawer)** and **[`DrawerHeader`](/components/DrawerHeader)**: a full-height side panel, modal or not, with the shared dismissal stack.
- **[`InfoTip`](/components/InfoTip)**: an info button whose press pins its help.
- **[`CommentPin`](/components/CommentPin)**: the avatar-first button that anchors a comment thread.
- **[`SelectableCardGroup`](/components/SelectableCardGroup)**: a set of [`SelectableCard`](/components/SelectableCard)s with radio-group or checkbox-group semantics.
- **[`TransferList`](/components/TransferList)** and **[`TransferListSelector`](/components/TransferListSelector)**: choose and order a set, such as the columns a table shows.
- **[`ListInput`](/components/ListInput)**: an input for a compact, ordered collection of records with consistent fields, with built-in add and remove actions and optional reordering.
- **[`CodeDiff`](/components/CodeDiff)**: a read-only, syntax-highlighted diff of one file in unified or split view, from two versions of a file or a unified diff, with rows for review annotations.

If you used them from `@astryxdesign/lab`, import them from `@astryxdesign/core` now; Lab's `DiffViewer` is now `CodeDiff`, which takes the file as one `source` prop.

![A TransferList titled Visible fields. The left panel lists Name, Owner and Status, each with a remove button and a drag handle, under a Clear button. The right panel, Available fields, lists Priority, Team, Last updated and Created, each with an add button, under an Add all button.](/blog/astryx-v0-8-0/transfer-list@2x.webp)

`@astryxdesign/richtext` is also a stable package, released with Core at the same version.

## CLI and AI tools

The CLI installs once for your computer and works with AI tools.

### Install the CLI once and add the Astryx skill

`npm i -g @astryxdesign/cli`, then run `astryx` in any folder. In a project, the project's own CLI answers. `astryx init --to skills` writes the Astryx skill into the project's agent skill folders.

```bash
npm i -g @astryxdesign/cli
astryx init --to skills
```

### Connect AI tools over MCP

For AI tools that cannot run commands, `astryx mcp` serves each command that answers with `--json` as a Model Context Protocol tool.

```json
{
  "mcpServers": {
    "astryx": {
      "command": "npx",
      "args": ["@astryxdesign/cli", "mcp"]
    }
  }
}
```

### Share themes and check your work

- **Share a theme in one command.** `astryx theme add` takes a shared theme's folder, a `.tgz` archive of it, or an HTTPS URL to one, checks it and installs it.
- **Shorter answers.** `astryx component` prints the short answer first, `search` and `template --list` shorten their descriptions, and `doctor` shortens its cache summary.
- **New doctor checks.** `astryx doctor` warns about a Core button that does nothing when pressed and about a prop a Core component does not take. `astryx doctor --built` checks a finished build.
- **Experimental: share a page as one file.** `astryx experimental export` writes a page as one self-contained HTML file, and `astryx experimental import` turns it back into its page.

## Motion

The motion Astryx uses for its own components is now yours to use.

### Animate an element or a size change

[`createAnimator`](/components/createAnimator) and [`useAnimator`](/components/useAnimator) spring an element's position, scale, rotation and opacity, let it coast from a release velocity, or set those values directly. Every call respects the reduced-motion preference, and a throw keeps its momentum.

Pass the handle from [`useAnimatedLayout`](/components/useAnimatedLayout) to [`Collapsible`](/components/Collapsible), [`TreeList`](/components/TreeList), a Table's row expansion or a List, and a size change glides instead of jumping.

```tsx
import {useAnimatedLayout} from '@astryxdesign/core/hooks';

const containerRef = useRef<HTMLDivElement>(null);
const animatedLayout = useAnimatedLayout({containerRef});

<div ref={containerRef}>
  <Collapsible trigger="Shipping details" animatedLayout={animatedLayout}>
    <ShippingDetails />
  </Collapsible>
  <OrderTotals />
</div>;
```

### Snap a drag into place

[`createPanGesture`](/components/createPanGesture), [`createDragToSnapPoints`](/components/createDragToSnapPoints) and their hooks report a drag on an element and settle it at the nearest snap point, or at the next one after a quick flick.

### Set the tempo in your theme

A theme's [`motion.tempo`](/docs/motion) (0.75–1.5) scales every duration and the springs of touch motion; Spinner and Skeleton loops keep their timing. The new `--ease-exit` token times things that leave the screen.

## Themes and icons

Themes read more clearly and reach more of each component.

### Read status colors clearly

Status text, icons and input borders use more readable shades, and Info is a status of its own instead of borrowing your accent.

### Choose icons by slot, variant and size

`defineTheme({componentIcons})` chooses which shared icon a component's own icon role uses, such as [`CodeBlock`](/components/CodeBlock)'s copy button.

```ts
defineTheme({
  name: 'brand',
  componentIcons: {
    'code-block-copy': ({copied}) => ({icon: copied ? 'checkDouble' : 'copy'}),
  },
});
```

[`Icon`](/components/Icon) takes a `variant`, a theme lists the variants it supports, and a theme icon can pick its artwork by size.

### Style light and dark modes separately

A [theme's component overrides](/docs/theme) can hold `@light` and `@dark` blocks that apply only in that color mode.

```ts
defineTheme({
  name: 'brand',
  components: {
    card: {
      base: {
        '@dark': {boxShadow: 'none'},
      },
    },
  },
});
```

### Theme more parts

[`Banner`](/components/Banner), Pagination, [`Spinner`](/components/Spinner), [`Stepper`](/components/Stepper), [`MobileNav`](/components/MobileNav) and others expose new theme targets. The default look does not change. Every official theme exports `colorModes`, and `theme add` wires a one-mode theme in that mode.

## Code blocks and Markdown

Code blocks highlight more languages with no setup and look the same everywhere.

### Highlight more languages

CodeBlock highlights C, C++, SQL, Rust, Kotlin, Swift and Go with no setup. Add your own languages with `createCodeLanguage`, show a diff with `isDiff`, add your own controls with `endContent`, and set the first line number with `startLineNumber`.

### Use your own languages everywhere

Pass the same `codeLanguages` list to [`Markdown`](/components/Markdown), [`RichTextEditor`](/components/RichTextEditor) and [`RichTextView`](/components/RichTextView), and code looks the same everywhere. Long lines in fenced code wrap instead of scrolling sideways.

```tsx
import {CodeBlock, createCodeLanguage} from '@astryxdesign/core/CodeBlock';
import {Markdown} from '@astryxdesign/core/Markdown';

const zig = createCodeLanguage({
  name: 'zig',
  identifiers: ['zig'],
  fileExtensions: ['zig'],
  tokenize: zigTokens,
});

<CodeBlock language={zig} code={source} />
<CodeBlock language="tsx" isDiff code={patch} />
<Markdown codeLanguages={[zig]}>{readme}</Markdown>
```

## Upgrading to 0.8.0

Record the Core version you use today, install every stable Astryx package you use at `0.8.0` in one command, then run the new CLI's upgrade:

```bash
OLD_VERSION=0.7.22 # replace with the Core version your project uses today
npm i @astryxdesign/core@0.8.0 @astryxdesign/cli@0.8.0  # plus every other stable @astryxdesign/* package you use, at 0.8.0
npx @astryxdesign/cli upgrade --from "$OLD_VERSION" --apply
```

Then check the items below. Three need a manual code edit, two change how you install and upgrade with the CLI, three change how date, time and number fields behave, and `astryx upgrade` handles three. If you are upgrading from 0.7.0, also check the eight behavior changes since 0.7.0.

### Manual code edits — no codemod (3)

- **`IconRegistry`:** a complete registry now requires `drag`. Add a `drag` entry to every custom registry typed as `IconRegistry`; a partial `icons` map in a theme needs none.

  ```diff
   const icons: IconRegistry = {
     ...brandIcons,
  +  drag: <GripVertical />,
   };
  ```

- **[`FieldStatus`](/components/FieldStatus):** the `tooltip` variant is removed. Put the status on the field control and set `statusVariant="tooltip"` there.

  ```diff
  -<TextInput label="Email" value={email} onChange={setEmail} />
  -<FieldStatus type="error" message="Enter an email address" variant="tooltip" />
  +<TextInput
  +  label="Email"
  +  value={email}
  +  onChange={setEmail}
  +  status={{type: 'error', message: 'Enter an email address'}}
  +  statusVariant="tooltip"
  +/>
  ```

- **[`Tooltip`](/components/Tooltip) and [`HoverCard`](/components/HoverCard):** the surface registry is removed, so `hasInteractiveAncestor` no longer answers true just because a press is inside a Tooltip or HoverCard surface. This matters only in capture-phase and native listeners; a bubble-phase handler such as `onClick` never sees a press inside a layer. If your handler should ignore those presses, check the surface yourself:

  ```diff
   const cardRef = useRef<HTMLDivElement>(null);

   <div
     onClickCapture={event => {
       const target = event.target as Element;
  -    if (hasInteractiveAncestor(target, event.currentTarget)) {
  +    if (
  +      hasInteractiveAncestor(target, event.currentTarget) ||
  +      cardRef.current?.contains(target)
  +    ) {
         return;
       }
       openRow();
     }}>
  -  <HoverCard content={<OwnerCard />}>
  +  <HoverCard
  +    content={
  +      <div ref={cardRef}>
  +        <OwnerCard />
  +      </div>
  +    }>
       <Button label="Ada" variant="ghost" />
     </HoverCard>
   </div>
  ```

### CLI and tooling — no codemod (2)

- **Install the CLI and Core at the same version.** The CLI's optional `@astryxdesign/core` peer is now the CLI's own version, so install both in one command at one version. A CLI installed for your computer is not affected.
- **shadcn copy receipts move to v3.** A block, page or example you install through the Astryx shadcn registry comes with a small receipt file that lets `astryx upgrade` update the copy without losing your edits. Items installed with 0.8.0 or later get a v3 receipt, which older CLIs cannot read, so upgrade the CLI before you upgrade such an item.

### Behavior changes in date, time and number fields — check your app (3)

- **DateInput, DateTimeInput, TimeInput and NumberInput in a form:** a rejected entry now stops the form from submitting. When a person presses a submit button or Enter, focus moves to the first rejected field, and only the field's own message shows, with no browser bubble. To let the form submit anyway, use `noValidate` on the form, `formNoValidate` on a submit button, or `form.submit()`. The same applies inside a form to the page box of a Pagination with `variant="input"`, the date and time filters of the Table filter, and PowerSearch's open number and date editors.
- **DateInput and DateTimeInput:** when your app passes an `error` status with a message, the field shows your message instead of its own rejection message, as NumberInput and TimeInput already do. Before, your message won only with `onEntryErrorChange`. If you relied on the field's own message, read the rejection with `onEntryErrorChange` and word your error for it.
- **Calendar from the locale:** when neither the field nor InternationalizationProvider sets `calendar`, a `-u-ca-` keyword in the provider's locale, such as `th-TH-u-ca-buddhist`, now selects that calendar. Stored values stay Gregorian ISO dates. To keep Gregorian dates, set `calendar="gregory"`.

### Behavior changes since 0.7.0 — check your app (8)

These shipped in 0.7.x patches. If you are upgrading from 0.7.0, check them:

- **Text and Heading:** single-line truncation breaks at words. Pass `wordBreak="break-all"` for the old behavior.
- **DateRangeInput:** under a coarse pointer, it picks the range in a bottom sheet. Pass `presentation="popover"` to keep the popover.
- **PowerSearch and Tokenizer:** both default to `presentation="adaptive"`, so on a compact touch screen they open in a bottom sheet. Pass `presentation="popover"` to keep the popover.
- **DropdownMenu and MoreMenu:** under a finger or a pen, an anchored menu also opens as its button is pressed, which adds slide-to-pick; tapping still works.
- **TimeInput and DateTimeInput:** `hourFormat` defaults to the locale's instead of `'12h'`. Pass `hourFormat="12h"` to keep the old default.
- **Chat corners:** `--radius-chat` follows the container radius. `astryx upgrade` keeps each theme's chat corners, and leaves a TODO where it cannot read the base theme.
- **Field and checkbox edges:** both use `--color-border-control`.
- **[`ChatSendButton`](/components/ChatSendButton):** `sendIcon={null}` now hides the glyph instead of showing the default arrow.

### Handled by `astryx upgrade` (3)

- **`Item` and `ListItem`:** `swipeActions` and `swipeBehavior` are removed. Use `swipe={createSwipe(…)}`.
- **DateInput, DateTimeInput and TimeInput:** `nativePicker` is removed. Use `presentation`. For static values, the upgrade maps `touch` to `'adaptive-native'`, `always` to `'native'`, and `never` to `'adaptive-bottom-sheet'` (`'text-input'` on TimeInput).

  ```diff
   <DateInput
     label="Due date"
     value={due}
     onChange={setDue}
  -  nativePicker="never"
  +  presentation="adaptive-bottom-sheet"
   />
  ```

- **[`TabList`](/components/TabList):** `isFullBleed` is removed. Use `edge="bleed"`.

  ```diff
   <TabList
     value={tab}
     onChange={setTab}
     aria-label="Project"
  -  isFullBleed
  +  edge="bleed"
     hasDivider>
     <Tab value="overview" label="Overview" />
     <Tab value="activity" label="Activity" />
   </TabList>
  ```

### All 11 breaking changes

1. **`swipeActions` and `swipeBehavior` are removed** ([#14812](https://github.com/meta/astryx/pull/14812)) — use `swipe={createSwipe(…)}` on `Item` and `ListItem`; `astryx upgrade` rewrites them.
2. **`nativePicker` is removed** ([#14814](https://github.com/meta/astryx/pull/14814)) — use `presentation` on DateInput, DateTimeInput and TimeInput; `astryx upgrade` rewrites static values.
3. **TabList's `isFullBleed` is removed** ([#14808](https://github.com/meta/astryx/pull/14808)) — use `edge="bleed"`; `astryx upgrade` rewrites it.
4. **A complete `IconRegistry` requires `drag`** ([#14810](https://github.com/meta/astryx/pull/14810)) — add a `drag` entry drawn in your registry's style; no codemod.
5. **FieldStatus's `tooltip` variant is removed** ([#14825](https://github.com/meta/astryx/pull/14825)) — set `status` and `statusVariant="tooltip"` on the field control; no codemod.
6. **The Tooltip and HoverCard surface registry is removed** ([#14819](https://github.com/meta/astryx/pull/14819)) — a capture-phase or native listener that must ignore presses on the surface checks a ref around its content; no codemod.
7. **The CLI's optional Core peer is the CLI's own version** ([#14811](https://github.com/meta/astryx/pull/14811)) — install the CLI and Core at one version; no codemod.
8. **shadcn copy receipts move to v3** ([#14816](https://github.com/meta/astryx/pull/14816)) — upgrade the CLI before you upgrade an item installed with 0.8.0 or later; no codemod.
9. **A rejected entry stops a native form submission** ([#14783](https://github.com/meta/astryx/pull/14783), [#14786](https://github.com/meta/astryx/pull/14786)) — opt out with `noValidate`, `formNoValidate` or `form.submit()`; no codemod.
10. **An app's error message replaces a date field's rejection message** ([#14776](https://github.com/meta/astryx/pull/14776)) — use `onEntryErrorChange` where you relied on the field's own message; no codemod.
11. **A `-u-ca-` locale keyword selects the calendar** ([#10000](https://github.com/meta/astryx/pull/10000)) — set `calendar="gregory"` to keep Gregorian dates; no codemod.

## Thank you

Thanks to the contributors behind v0.7.1 through v0.8.0: [@10k11](https://github.com/10k11), [@aashish254](https://github.com/aashish254), [@abu-abdullah22](https://github.com/abu-abdullah22), [@ahmed-technyx](https://github.com/ahmed-technyx), [@AKnassa](https://github.com/AKnassa), [@athz](https://github.com/athz), [@azure-553](https://github.com/azure-553), [@barm](https://github.com/barm), [@bezabyte](https://github.com/bezabyte), [@bhamodi](https://github.com/bhamodi), [@bstcoc](https://github.com/bstcoc), [@charlie5188](https://github.com/charlie5188), [@ChenyangLi4288](https://github.com/ChenyangLi4288), [@cixzhang](https://github.com/cixzhang), [@czarandy](https://github.com/czarandy), [@dante01yoon](https://github.com/dante01yoon), [@divyanshudhruv](https://github.com/divyanshudhruv), [@duytbp](https://github.com/duytbp), [@ejc3](https://github.com/ejc3), [@ejhammond](https://github.com/ejhammond), [@emilyhorsman](https://github.com/emilyhorsman), [@ernestt](https://github.com/ernestt), [@freddymeta](https://github.com/freddymeta), [@fullstackhacker](https://github.com/fullstackhacker), [@Geervan](https://github.com/Geervan), [@georgegiosue](https://github.com/georgegiosue), [@GuillaumeMMM](https://github.com/GuillaumeMMM), [@harjothkhara](https://github.com/harjothkhara), [@HelloOjasMutreja](https://github.com/HelloOjasMutreja), [@hskl18](https://github.com/hskl18), [@humbertovirtudes](https://github.com/humbertovirtudes), [@hurrymaplelad](https://github.com/hurrymaplelad), [@i-m-akash](https://github.com/i-m-akash), [@imdreamrunner](https://github.com/imdreamrunner), [@inesgomas](https://github.com/inesgomas), [@jaideepkrishna2008-ui](https://github.com/jaideepkrishna2008-ui), [@JasonOA888](https://github.com/JasonOA888), [@JatinAggarwal04](https://github.com/JatinAggarwal04), [@jibin7jose](https://github.com/jibin7jose), [@jimmyallinai](https://github.com/jimmyallinai), [@jiunshinn](https://github.com/jiunshinn), [@jonxsong](https://github.com/jonxsong), [@josephfarina](https://github.com/josephfarina), [@karlmoriaty](https://github.com/karlmoriaty), [@kentonquatman](https://github.com/kentonquatman), [@kevin9327](https://github.com/kevin9327), [@korkt-kim](https://github.com/korkt-kim), [@ksying](https://github.com/ksying), [@kyu-rong](https://github.com/kyu-rong), [@Kyujenius](https://github.com/Kyujenius), [@latxh](https://github.com/latxh), [@LekhNayak](https://github.com/LekhNayak), [@LetMeSleep8h](https://github.com/LetMeSleep8h), [@light-merlin-dark](https://github.com/light-merlin-dark), [@lzcmian](https://github.com/lzcmian), [@maheshrijal](https://github.com/maheshrijal), [@mahmed74](https://github.com/mahmed74), [@MannXo](https://github.com/MannXo), [@ManoharPaturi](https://github.com/ManoharPaturi), [@marie-lucas](https://github.com/marie-lucas), [@matthewfuaux](https://github.com/matthewfuaux), [@mego1123](https://github.com/mego1123), [@mohamedhassank20](https://github.com/mohamedhassank20), [@MuhammadAusafJamal](https://github.com/MuhammadAusafJamal), [@nbozidarevic](https://github.com/nbozidarevic), [@neol1no](https://github.com/neol1no), [@nynexman4464](https://github.com/nynexman4464), [@oyobbeb](https://github.com/oyobbeb), [@parinith-web](https://github.com/parinith-web), [@popsiclelmlm](https://github.com/popsiclelmlm), [@potatowagon](https://github.com/potatowagon), [@prath47](https://github.com/prath47), [@Pushpak731](https://github.com/Pushpak731), [@quocluongg](https://github.com/quocluongg), [@Rajatendu1](https://github.com/Rajatendu1), [@Rajratna-D](https://github.com/Rajratna-D), [@rapsealk](https://github.com/rapsealk), [@ravindrasinghshah](https://github.com/ravindrasinghshah), [@rheatkhs](https://github.com/rheatkhs), [@rubyycheung](https://github.com/rubyycheung), [@Sainath-Reddy7](https://github.com/Sainath-Reddy7), [@SajanGhimire1](https://github.com/SajanGhimire1), [@SebTardif](https://github.com/SebTardif), [@seragAhmed](https://github.com/seragAhmed), [@shashank03-dev](https://github.com/shashank03-dev), [@Sufiyan-MSA](https://github.com/Sufiyan-MSA), [@Sunil56224972](https://github.com/Sunil56224972), [@TbhVishal](https://github.com/TbhVishal), [@thecodebasedot](https://github.com/thecodebasedot), [@thedjpetersen](https://github.com/thedjpetersen), [@thewebartisan7](https://github.com/thewebartisan7), [@utkarshpatwa393-sys](https://github.com/utkarshpatwa393-sys), [@utsavo-afk](https://github.com/utsavo-afk), [@Vaibhav2824](https://github.com/Vaibhav2824), [@Varshavia](https://github.com/Varshavia), [@vittoriobusatta](https://github.com/vittoriobusatta), [@vjeux](https://github.com/vjeux), [@wbaha](https://github.com/wbaha), [@WeAreResilience](https://github.com/WeAreResilience), [@whispering3](https://github.com/whispering3).

Read the complete package-by-package notes on the [Astryx v0.8.0 release page](https://github.com/meta/astryx/releases/tag/v0.8.0).
