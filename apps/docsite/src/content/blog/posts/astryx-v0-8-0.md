---
# Draft. Before publishing, confirm the "Breaking changes in 0.8.0" list against the v0.8.0 release.
title: 'Astryx v0.8.0: touch that feels native, motion you can use, and faster pages'
description: 'What shipped from v0.7.1 through v0.8.0: native-feeling touch, motion and gesture tools, stacking sheets, more calendars and better-timed entry errors, windowed tables, five components new to Core, more theme control, and a CLI you install once.'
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

Astryx v0.8.0 brings together everything shipped in 24 patch releases, v0.7.1 through v0.7.24 (about 2,800 changelog entries), and the breaking cleanups that waited for a minor release. The release makes the experiences people touch most—menus, switches, lists, sheets and photos on a phone—feel native under a finger and gives you the motion behind them, while pages load less JavaScript, tables window large data, date fields show more calendars, and the CLI installs once for your computer.

## Touch

On a phone or a tablet, Astryx components now behave the way people expect under a finger.

### Pick a menu item by sliding

With a finger or a pen, a DropdownMenu or MoreMenu now opens as you press its button, so you can slide onto an item and lift to pick it, as native menus do. Tapping works as before: tap to open, then tap an item.

![On a phone, a finger presses an Actions button and its menu of Edit, Duplicate, Download and Delete grows out of the button while the finger is still down. Without lifting, the finger slides down over Edit to Duplicate, each row highlighting under it, and lifts on Duplicate; the menu closes.](/blog/astryx-v0-8-0/menu-press-and-slide@2x.webp)

### Drag a switch or a segmented control

You can now drag a Switch's thumb: it lifts on press and flips once a drag passes halfway. SegmentedControl now tracks a drag across its segments and springs the selection into place. Tapping works as before, and both also work with a mouse and a pen.

![A Day, Week, Month and Year to date segmented control on a phone. A finger presses Day and drags right; the selection follows the finger across Week and Month to Year to date, comes back to Month, and stays on Month when the finger lifts. A tap on Day slides the selection back.](/blog/astryx-v0-8-0/segmented-control-drag@2x.webp)

### Run a row's action with a swipe

Swipe actions on `Item` and `ListItem` come from one prop, `swipe`, made by `createSwipe`. A full swipe runs the row's main action, as phone lists do, and a two-finger swipe on a trackpad moves the row too.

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

Define the swipe once at module scope; each handler reads its row from `itemKey`. The swipe's code loads only where you import it. `swipe` replaces the older `swipeActions` and `swipeBehavior` props, which 0.8.0 removes; `astryx upgrade` rewrites them for you.

### Reorder a list by dragging

Give a List a `reorderable` made by `createReorderable`, and each row with an `itemKey` gets a drag handle. On a touch screen, hold the handle to pick up the row, as phone lists do. A mouse drags the handle at once. With a keyboard, the handle's reorder mode moves the row with Move up and Move down.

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

### Get phone behavior in more places

- **Photos page and zoom like a phone's photo viewer.** In Lightbox, drag or flick between items, pinch to zoom, and drag a photo down to close the viewer.
- **Layers grow into place.** AlertDialog scales into place under a finger, and anchored layers slide in from the side they open on.
- **Fields stay above the keyboard.** TextInput, TextArea, NumberInput and ChatLayout's composer stay above the on-screen keyboard. Search fields ask for the keyboard's Search key, and `enterKeyHint` names what the Enter key does.
- **Targets are easier to hit.** Checkboxes, radio options, switches and list rows grow their touch target toward 44 px where the layout has room.
- **Date ranges open in a sheet.** On a phone or a tablet, DateRangeInput picks the range in a bottom sheet of scrolling months. Pass `presentation="popover"` to keep the popover.

## Motion

The motion Astryx uses for its own components is now yours to use.

### Animate an element or a size change

`createAnimator` and `useAnimator` spring an element's position, scale, rotation and opacity, let it coast from a release velocity, or set those values directly. Every call respects the reduced-motion preference.

Pass the handle from `useAnimatedLayout` to Collapsible, TreeList, a Table's row expansion, or a List, and a size change glides instead of jumping.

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

`createPanGesture`, `createDragToSnapPoints` and their hooks report a drag on an element and settle it at the nearest snap point.

### Set the tempo in your theme

A theme's `motion.tempo` (0.75–1.5) scales every duration and the springs of touch motion. The new `--ease-exit` token times things that leave the screen.

## Sheets and popovers

Sheets stack the way people expect, and popovers become sheets on phones.

### Stack one sheet on another

A sheet opened over another sits on top of it. Only one backdrop dims the page, and Escape or a swipe closes only the top sheet. When one sheet closes as another opens, the new one replaces it smoothly, so multi-step flows no longer need `BottomSheetSwitcher`.

![On a phone, a Places bottom sheet lists Lisbon, Kyoto and Oaxaca, each with a Details button, over a dimmed page. Tapping Kyoto's Details opens a Kyoto sheet on top of it: the Places sheet steps back and stays visible behind, under one dimmed backdrop. A finger swipes the Kyoto sheet down; only that sheet closes, and the Places sheet comes forward again.](/blog/astryx-v0-8-0/stacked-bottom-sheets@2x.webp)

### Show a popover as a sheet on phones

`Popover` takes `presentation`: `'popover'`, `'bottom-sheet'` or `'adaptive'`. PowerSearch and Tokenizer take the same choice, and adaptive menus and selectors share one rule for what counts as phone-sized.

```tsx
<Popover label="Filters" presentation="adaptive" content={<FilterForm />}>
  <Button label="Filters" variant="secondary" />
</Popover>
```

`usePopover` takes `anchorRef` to sit a popover on another element, and `tabBehavior` to choose whether Tab stays inside.

### Open a full-height side panel

Drawer is in Core: `Drawer` and `DrawerHeader` ship the full-height side panel. See [New components](#new-components).

## Forms and dates

Date fields show the calendar people use, and fields hold an entry error until the person is done.

### Show dates in the calendar people use

DateInput, DateTimeInput, DateRangeInput and Calendar take a `calendar` prop, such as `'persian'`, `'hebrew'`, `'japanese'` or `'buddhist'`, or follow the `InternationalizationProvider`. Values stay Gregorian ISO dates.

```tsx
<DateInput
  label="Start date"
  calendar="persian"
  value={start}
  onChange={setStart}
/>
```

![A right-to-left date field labeled تاریخ شروع, Persian for start date, shows 11 Aban 1405 with its calendar open below it: the month of Aban 1405 in Persian digits, with the 11th selected.](/blog/astryx-v0-8-0/date-input-persian@2x.webp)

### Hold entry errors until the person is done

Date, time and number fields take `entryErrorBehavior`. With `'blur-or-enter'`, a field holds its own entry error until the person presses Enter or leaves the field. `FormLayout` sets a default for the whole form with `defaultEntryErrorBehavior`, and `onEntryErrorChange` tells your app why typed text was rejected.

```tsx
<FormLayout defaultEntryErrorBehavior="blur-or-enter">
  <DateInput label="Check-in" value={checkIn} onChange={setCheckIn} />
  <TimeInput label="Arrival time" value={arrival} onChange={setArrival} />
</FormLayout>
```

### Find field edges and set more options

- **Edges people can find.** Text fields, checkboxes and radio boxes use a new theme role, `--color-border-control`, at 3:1 or more against the page (WCAG 2.2 non-text contrast).
- **Smaller additions.** `CheckboxList` takes `isRequired` and `isOptional`. `TextArea` takes `htmlMaxLength`. TimeInput and DateTimeInput default `hourFormat` to the locale's.

## Tables

Tables window large data and load more rows as people scroll.

### Window the rows and columns of a large table

Pass `useTableRowsVirtualization`, `useTableColumnsVirtualization` or both to a Table's `virtualization` prop, and Table mounts only the rows and columns in view. It keeps native table semantics and keeps the focused cell mounted. Row selection and row numbers keep working.

![A table of 10,000 account rows and 300 metric columns, with row numbers and checkboxes. It scrolls down past rows 200, 400 and 600 to row 900, every screen fully drawn, then scrolls sideways through the metric columns past Metric 200.](/blog/astryx-v0-8-0/table-windowing@2x.webp)

### Load more rows as people scroll

`useTableInfiniteScroll({hasMore, isLoading, onLoadMore})` loads the next batch as people scroll, with a busy button that announces progress. This example uses both:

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

### Link pages, read cut-off headings and theme rows

- **Pagination links.** Pass `getPageHref` and Pagination's controls render as real links.
- **Full text on focus.** A column heading or Button label that is cut short shows its full text in a tooltip when keyboard focus reaches it.
- **Theme states for rows.** Body rows carry `parity`, and selected rows carry the `selected` state, so a theme can stripe and highlight them.

## Faster pages

Pages load less JavaScript and do less work on first paint. A few examples:

- A List without an animated layout, and so every CheckboxList, no longer loads the row layout animation: about 28–32 KB less before first paint.
- A page whose components bring no tooltip code loads about 9.6 KB less.
- Bottom-sheet frames, the mobile navigation drawer, DateRangeInput's calendar and Table's row windowing load only when a page needs them.
- Switch, truncating Text and Heading, and scrolling regions no longer measure layout when they mount.

## New components

Five new components ship in Core:

- **Drawer** and **DrawerHeader**: a full-height side panel, modal or not, with the shared dismissal stack.
- **InfoTip**: an info button whose press pins its help.
- **CommentPin**: the avatar-first button that anchors a comment thread.
- **SelectableCardGroup**: a set of SelectableCards with radio-group or checkbox-group semantics.
- **TransferList** and **TransferListSelector**: choose and order a set, such as a table's columns.

If you used them from `@astryxdesign/lab`, import them from `@astryxdesign/core` now.

![A TransferList titled Visible fields. The left panel lists Name, Owner and Status, each with a remove button and a drag handle, under a Clear button. The right panel, Available fields, lists Priority, Team, Last updated and Created, each with an add button, under an Add all button.](/blog/astryx-v0-8-0/transfer-list@2x.webp)

`@astryxdesign/richtext` is also a stable package now, released with Core at the same version.

## Themes and icons

Themes read more clearly and reach more of each component.

### Read status colors clearly

Status text, icons and input borders use more readable shades, and Info is a status of its own instead of borrowing your accent.

### Choose icons by slot, variant and size

`defineTheme({componentIcons})` chooses which shared icon a component's own icon role uses, such as CodeBlock's copy button.

```ts
defineTheme({
  name: 'brand',
  componentIcons: {
    'code-block-copy': ({copied}) => ({icon: copied ? 'checkDouble' : 'copy'}),
  },
});
```

`Icon` takes a `variant`, a theme lists the variants it supports, and a theme icon can pick its artwork by size.

### Style light and dark modes separately

A theme's component overrides can hold `@light` and `@dark` blocks that apply only in that color mode.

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

Banner, Pagination, Spinner, Stepper, MobileNav and others expose new theme targets. The default look does not change. Every official theme exports `colorModes`, and `theme add` wires a one-mode theme in that mode.

## Code blocks and Markdown

Code blocks highlight more languages with no setup and look the same everywhere.

### Highlight more languages

`CodeBlock` highlights C, C++, SQL, Rust, Kotlin, Swift and Go with no setup. Add your own languages with `createCodeLanguage`, show a diff with `isDiff`, add your own controls with `endContent`, and set the first line number with `startLineNumber`.

![Three CodeBlocks, each with its language name and a copy button: C++ that sums a vector, Rust that parses a port number, and SQL that selects this week's active users. Keywords, types, function names, strings and comments are highlighted with no setup.](/blog/astryx-v0-8-0/code-block-languages@2x.webp)

### Use your own languages everywhere

Pass the same `codeLanguages` list to `Markdown`, `RichTextEditor` and `RichTextView`, and code looks the same everywhere. Long lines in fenced code wrap on narrow screens.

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

## CLI and AI tools

The CLI installs once for your computer and works with AI tools.

### Install the CLI once and add the Astryx skill

`npm i -g @astryxdesign/cli`, then run `astryx` in any folder. In a project, the project's own CLI answers. `astryx init --to skills` writes the Astryx skill into the project's agent skill folders.

```bash
npm i -g @astryxdesign/cli
astryx init --to skills
```

### Connect AI tools over MCP

For tools that cannot run commands, `astryx mcp` serves every command as a Model Context Protocol tool.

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

- **Share a theme in one command.** `astryx theme add` takes a shared theme's folder, `.tgz` archive or URL, checks it and installs it.
- **Shorter answers.** `astryx component`, `search`, `template --list` and `doctor` print the short answer first.
- **New doctor checks.** `astryx doctor` warns about a button that does nothing when pressed and about a prop a Core component does not take. `astryx doctor --built` checks a finished build.
- **Experimental: share a page as one file.** `astryx experimental export` writes a page as one self-contained HTML file, and `astryx experimental import` turns it back into its page.

## Upgrading to 0.8.0

Record the Core version you use today, install every stable Astryx package you use at `0.8.0` in one command, then run the new CLI's upgrade:

```bash
OLD_VERSION=0.7.22 # replace with the Core version your project uses today
npm i @astryxdesign/core@0.8.0 @astryxdesign/cli@0.8.0  # plus every other stable @astryxdesign/* package you use, at 0.8.0
npx @astryxdesign/cli upgrade --from "$OLD_VERSION" --apply
```

Then check the items below. Three need a manual code edit, two change how you install and upgrade with the CLI, three change how date, time and number fields behave, and `astryx upgrade` handles three. If you are upgrading from 0.7.0, also check the seven behavior changes since 0.7.0.

### Manual code edits — no codemod (3)

- **`IconRegistry`:** a registry now requires `drag`. Add a `drag` entry to every custom registry.

  ```diff
   const icons: IconRegistry = {
     ...brandIcons,
  +  drag: <GripVertical />,
   };
  ```

- **FieldStatus:** the `tooltip` variant is removed. Put the status on the field control and set `statusVariant="tooltip"` there.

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

- **Tooltip and HoverCard:** the surface registry is removed, so `hasInteractiveAncestor` no longer answers true just because a press is inside a Tooltip or HoverCard surface. This matters only in capture-phase and native listeners; a bubble-phase handler such as `onClick` never sees a press inside a layer. If your handler should ignore those presses, check the surface yourself:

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

- **DateInput, DateTimeInput, TimeInput and NumberInput in a form:** a rejected entry now stops the form from submitting by default. When a person presses a submit button or Enter, focus moves to the first rejected field, and only the field's own message shows, with no browser bubble. To let the form submit anyway, use `noValidate` on the form, `formNoValidate` on a submit button, or `form.submit()`. The same applies inside a form to the page box of a Pagination with `variant="input"`, the date and time filters of the Table filter, and PowerSearch's open number and date editors.
- **DateInput and DateTimeInput:** when your app passes an `error` status with a message, the field shows your message instead of its own rejection message, as NumberInput and TimeInput already do. Before, your message won only with `onEntryErrorChange`. If you relied on the field's own message, read the rejection with `onEntryErrorChange` and word your error for it.
- **Calendar from the locale:** a `-u-ca-` keyword in the `InternationalizationProvider` locale, such as `th-TH-u-ca-buddhist`, now selects that calendar when no `calendar` prop is set. Stored values stay Gregorian ISO dates. To keep Gregorian dates, set `calendar="gregory"`.

### Behavior changes since 0.7.0 — check your app (7)

These shipped in 0.7.x patches. If you are upgrading from 0.7.0, check them:

- **Text and Heading:** single-line truncation breaks at words. Pass `wordBreak="break-all"` for the old behavior.
- **DateRangeInput:** under a coarse pointer, it picks the range in a bottom sheet. Pass `presentation="popover"` to keep the popover.
- **DropdownMenu and MoreMenu:** under a finger or a pen, an anchored menu opens as its button is pressed, which adds slide-to-pick; tapping still works. Pass `presentation="popover"` to open on release as before.
- **TimeInput and DateTimeInput:** `hourFormat` defaults to the locale's instead of `'12h'`.
- **Chat corners:** `--radius-chat` follows the container radius. `astryx upgrade` keeps each theme's chat corners.
- **Field and checkbox edges:** both use `--color-border-control`.
- **`ChatSendButton`:** `sendIcon={null}` hides the glyph.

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

- **`TabList`:** `isFullBleed` is removed. Use `edge="bleed"`.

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
