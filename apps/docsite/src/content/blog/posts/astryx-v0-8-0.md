---
# Draft. Before publishing, confirm the "Breaking changes in 0.8.0" list against the v0.8.0 release.
title: 'Astryx v0.8.0: touch that feels native, motion you can use, and faster pages'
description: 'What shipped from v0.7.1 through v0.8.0: native-feeling touch, motion and gesture primitives, stacking sheets, calendars and entry errors in forms, windowed tables, five components new to Core, more theme control, and a CLI you install once.'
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

Astryx v0.8.0 brings together everything shipped in v0.7.1 through v0.7.24 and the breaking cleanups that waited for a minor release. Since v0.7.0, Astryx shipped 24 patch releases and about 2,800 changelog entries. The biggest change is how Astryx feels under a finger: menus, sheets, switches, lists and photos now move the way people expect from the phone in their hand. Pages also load less JavaScript, forms speak more calendars, tables scale to large data, and the CLI installs once for your computer.

## Touch that feels native

On a phone or a tablet, Astryx components now follow the touch behavior people know from their phones.

- **Menus open as you press.** Under a finger or a pen, a DropdownMenu or MoreMenu opens as its trigger is pressed and grows out of it. Slide onto an item and lift to pick it, as with a native menu. Pass `presentation="popover"` to keep the tap-to-open behavior.
- **Switches and segmented controls follow the finger.** Switch lifts its thumb on press and flips past the halfway point of a drag. SegmentedControl tracks a drag across its segments and slides the selection on a spring. Both also work with a mouse and a pen.
- **Photos page and zoom like a phone's photo viewer.** In Lightbox, drag or flick between items, pinch to zoom, and drag a photo down to close the viewer.
- **Dialogs and alerts grow into place.** AlertDialog scales into place under a finger, and anchored layers slide in from the side they open on.
- **Fields stay above the keyboard.** TextInput, TextArea, NumberInput and ChatLayout's composer keep themselves above the on-screen keyboard. Search fields ask for the keyboard's Search key, and `enterKeyHint` names what Return does.
- **Targets are easier to hit.** Checkboxes, radio options, switches and list rows grow their touch target toward 44 px where the layout has room.
- **Date ranges open in a sheet.** On a phone or tablet, DateRangeInput picks the range in a bottom sheet of scrolling months. Pass `presentation="popover"` to keep the popover.

![On a phone, a finger presses an Actions button and its menu of Edit, Duplicate, Download and Delete grows out of the button while the finger is still down. Without lifting, the finger slides down over Edit to Duplicate, each row highlighting under it, and lifts on Duplicate; the menu closes.](/blog/astryx-v0-8-0/menu-press-and-slide@2x.webp)

![A Day, Week, Month and Year to date segmented control on a phone. A finger presses Day and drags right; the selection follows the finger across Week and Month to Year to date, comes back to Month, and stays on Month when the finger lifts. A tap on Day slides the selection back.](/blog/astryx-v0-8-0/segmented-control-drag@2x.webp)

### Swipe a row to reveal its actions

Swipe actions on `Item` and `ListItem` now come from one prop, `swipe`, made by `createSwipe`. A full swipe runs the row's main action, as phone lists do, and a trackpad's two-finger swipe moves the row too.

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

Define the swipe once at module scope; each handler reads its row from `itemKey`. The swipe's code ships only where you import it. The older `swipeActions` and `swipeBehavior` props are deprecated, and `astryx upgrade` rewrites them for you.

## Motion and gestures you can use

The motion Astryx uses for its own components is now yours to use.

- **`createAnimator` and `useAnimator`** spring an element's position, scale, rotation and opacity, coast it from a release velocity, or set it directly. Reduce Motion is handled for every call.
- **`useAnimatedLayout`** makes a size change glide instead of jump. Pass the handle to Collapsible, TreeList, a Table's row expansion, or a List.
- **`createPanGesture`**, **`createDragToSnapPoints`** and their hooks report a drag on an element and settle it at the nearest snap point.
- **Themes control tempo.** A theme's `motion.tempo` (0.75–1.5) scales every duration and the springs of touch motion. The new `--ease-exit` token times things that leave the screen.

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

### Reorder a list by dragging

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

Each row with an `itemKey` gets a handle. On a touch screen, a finger held on the handle picks up the row, as phone lists do. A mouse drags the handle at once. On a keyboard, the handle's reorder mode moves the row with Move up and Move down.

## Sheets, popovers and layers

- **Bottom sheets stack.** A sheet opened over another sits on top of it. Only one backdrop dims the page, and Escape or a swipe closes only the top sheet. When one sheet closes as another opens, the new one replaces it smoothly, so multi-step flows no longer need `BottomSheetSwitcher`.
- **Popovers become sheets on phones.** `Popover` takes `presentation`: `'popover'`, `'bottom-sheet'` or `'adaptive'`. Adaptive menus and selectors share one rule for "phone-sized", and PowerSearch and Tokenizer take the same `presentation` choice.
- **More control over popovers.** `usePopover` takes `anchorRef` for a popover that sits on another element, and `tabBehavior` to choose whether Tab stays inside.
- **Drawer is in Core.** `Drawer` and `DrawerHeader` ship the full-height side panel, modal or not, with the shared dismissal stack.

![On a phone, a Places bottom sheet lists Lisbon, Kyoto and Oaxaca, each with a Details button, over a dimmed page. Tapping Kyoto's Details opens a Kyoto sheet on top of it: the Places sheet steps back and stays visible behind, under one dimmed backdrop. A finger swipes the Kyoto sheet down; only that sheet closes, and the Places sheet comes forward again.](/blog/astryx-v0-8-0/stacked-bottom-sheets@2x.webp)

```tsx
<Popover label="Filters" presentation="adaptive" content={<FilterForm />}>
  <Button label="Filters" variant="secondary" />
</Popover>
```

## Forms, dates and calendars

- **Dates in more calendars.** DateInput, DateTimeInput, DateRangeInput and Calendar take a `calendar` prop, such as `'persian'`, `'hebrew'`, `'japanese'` or `'buddhist'`, or follow the `InternationalizationProvider`. Values stay Gregorian ISO dates.

```tsx
<DateInput
  label="Start date"
  calendar="persian"
  value={start}
  onChange={setStart}
/>
```

![A right-to-left date field labeled تاریخ شروع, Persian for start date, shows 11 Aban 1405 with its calendar open below it: the month of Aban 1405 in Persian digits, with the 11th selected.](/blog/astryx-v0-8-0/date-input-persian@2x.webp)

- **Entry errors at the right time.** Date, time and number fields take `entryErrorBehavior`. `'blur-or-enter'` holds a field's own entry error until the person presses Enter or leaves the field. `FormLayout` sets a default for the whole form with `defaultEntryErrorBehavior`, and `onEntryErrorChange` tells your app why typed text was rejected.

```tsx
<FormLayout defaultEntryErrorBehavior="blur-or-enter">
  <DateInput label="Check-in" value={checkIn} onChange={setCheckIn} />
  <TimeInput label="Arrival time" value={arrival} onChange={setArrival} />
</FormLayout>
```

- **Edges people can find.** Text fields, checkboxes and radio boxes use a new theme role, `--color-border-control`, at 3:1 or more against the page (WCAG 2.2 non-text contrast).
- **Smaller additions.** `CheckboxList` takes `isRequired` and `isOptional`. `TextArea` takes `htmlMaxLength`. TimeInput and DateTimeInput default `hourFormat` to the locale's.

## Tables and data

- **Windowed tables.** Pass `useTableRowsVirtualization`, `useTableColumnsVirtualization` or both to a Table's `virtualization` prop. Table mounts only what is in view, keeps native table semantics and keeps the focused cell mounted. Row selection and row numbers keep working.
- **Infinite loading.** `useTableInfiniteScroll({hasMore, isLoading, onLoadMore})` loads the next batch as people scroll, with a busy button that announces progress.
- **Pagination links.** Pass `getPageHref` and Pagination's controls render as real links.
- **Headings that fit.** A cut-short heading or Button label shows the full text in a tooltip when keyboard focus reaches it.
- **Theme states for rows.** Body rows carry `parity`, and selected rows carry the `selected` state, so a theme can stripe and highlight them.

![A table of 10,000 account rows and 300 metric columns, with row numbers and checkboxes. It scrolls down past rows 200, 400 and 600 to row 900, every screen fully drawn, then scrolls sideways through the metric columns past Metric 200.](/blog/astryx-v0-8-0/table-windowing@2x.webp)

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

## New components

Five new components ship in Core:

- **Drawer** and **DrawerHeader**, a full-height side panel.
- **InfoTip**, an info button whose press pins its help.
- **CommentPin**, the avatar-first button that anchors a comment thread.
- **SelectableCardGroup**, a set of SelectableCards with radio-group or checkbox-group semantics.
- **TransferList** and **TransferListSelector**, for choosing and ordering a set, such as a table's columns.

If you used them from `@astryxdesign/lab`, import them from `@astryxdesign/core` now.

![A TransferList titled Visible fields. The left panel lists Name, Owner and Status, each with a remove button and a drag handle, under a Clear button. The right panel, Available fields, lists Priority, Team, Last updated and Created, each with an add button, under an Add all button.](/blog/astryx-v0-8-0/transfer-list@2x.webp)

`@astryxdesign/richtext` is also a stable package now, released with Core at the same version.

## Themes and icons

- **Status colors you can read.** Status text, icons and input borders use readable shades, and Info is a status of its own instead of borrowing your accent.
- **Icons by slot.** `defineTheme({componentIcons})` chooses which shared icon a component's own icon role uses, such as CodeBlock's copy button.

```ts
defineTheme({
  name: 'brand',
  componentIcons: {
    'code-block-copy': ({copied}) => ({icon: copied ? 'checkDouble' : 'copy'}),
  },
});
```

- **Icon variants and sizes.** `Icon` takes a `variant`, a theme lists the variants it supports, and a theme icon can pick its artwork by size.
- **Light and dark blocks.** A theme's component overrides can hold `@light` and `@dark` blocks that apply only in that color mode.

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

- **More parts to theme.** Banner, Pagination, Spinner, Stepper, MobileNav and others expose new theme targets. The default look does not change.
- **Color modes.** Every official theme exports `colorModes`, and `theme add` wires a one-mode theme in that mode.

## Code and content

- `CodeBlock` highlights C, C++, SQL, Rust, Kotlin, Swift and Go with no setup, takes your own languages through `createCodeLanguage`, and adds `isDiff`, `endContent` for your own controls, and `startLineNumber`.
- `Markdown`, `RichTextEditor` and `RichTextView` take the same `codeLanguages` list, so code looks the same everywhere. Long lines in fenced code wrap on narrow screens.

![Three CodeBlocks, each with its language name and a copy button: C++ that sums a vector, Rust that parses a port number, and SQL that selects this week's active users. Keywords, types, function names, strings and comments are highlighted with no setup.](/blog/astryx-v0-8-0/code-block-languages@2x.webp)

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

## Faster pages

Pages load less JavaScript and do less work on first paint. A few examples:

- A List without an animated layout, and so every CheckboxList, no longer loads the row layout animation: about 28–32 KB less before first paint.
- A page whose components bring no tooltip code loads about 9.6 KB less.
- Bottom-sheet frames, the mobile navigation drawer, DateRangeInput's calendar and Table's row windowing load only when a page needs them.
- Switch, truncating Text and Heading, and scrolling regions no longer measure layout when they mount.

## CLI and integrations

- **Install once for your computer.** `npm i -g @astryxdesign/cli`, then run `astryx` in any folder. In a project, the project's own CLI answers.
- **MCP for AI tools.** `astryx mcp` serves every command as a Model Context Protocol tool for tools that cannot run commands.
- **Skills where your agents read them.** `astryx init --to skills` writes the Astryx skill into the project's agent skill folders.
- **Share a theme in one command.** `astryx theme add` takes a shared theme's folder, `.tgz` archive or URL, checks it and installs it.
- **Shorter answers.** `astryx component`, `search`, `template --list` and `doctor` print short answers first.
- **New doctor checks.** `astryx doctor` warns about a button that does nothing when pressed and about a prop a Core component does not take. `astryx doctor --built` checks a finished build.
- **Experimental: share a page as one file.** `astryx experimental export` writes a page as one self-contained HTML file, and `astryx experimental import` turns it back into its page.

```bash
npm i -g @astryxdesign/cli
astryx init --to skills
```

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

## Upgrading to 0.8.0

Record the version you use today, update every stable Astryx package in your project to `0.8.0`, then run the new CLI's upgrade:

```bash
OLD_VERSION=0.7.22 # replace with the Core version your project uses today
npm i @astryxdesign/core@0.8.0 @astryxdesign/cli@0.8.0  # plus every other stable @astryxdesign/* package you use, at 0.8.0
npx @astryxdesign/cli upgrade --from "$OLD_VERSION" --apply
```

### Behavior changes since 0.7.0

These shipped in v0.7.x patches. If you are upgrading from 0.7.0, check them:

- Single-line Text and Heading truncation breaks at words. Pass `wordBreak="break-all"` for the old behavior.
- Under a coarse pointer, DateRangeInput picks the range in a bottom sheet. Pass `presentation="popover"` to keep the popover.
- Under a finger, an anchored DropdownMenu or MoreMenu opens on press. Pass `presentation="popover"` for the previous behavior.
- TimeInput and DateTimeInput default `hourFormat` to the locale's instead of `'12h'`.
- `--radius-chat` follows the container radius. `astryx upgrade` keeps each theme's chat corners.
- Field and checkbox edges use `--color-border-control`.
- `ChatSendButton`'s `sendIcon={null}` hides the glyph.

### Breaking changes in 0.8.0

**Handled by `astryx upgrade`:**

- **`swipeActions` and `swipeBehavior` are removed from `Item` and `ListItem`** → use `swipe={createSwipe(…)}`; `astryx upgrade` rewrites them.
- **`nativePicker` is removed from DateInput, DateTimeInput and TimeInput** → use `presentation`; `astryx upgrade` rewrites it.

  ```diff
   <DateInput
     label="Due date"
     value={due}
     onChange={setDue}
  -  nativePicker="never"
  +  presentation="adaptive-bottom-sheet"
   />
  ```

- **`TabList`'s `isFullBleed` is removed** → use `edge="bleed"`; `astryx upgrade` rewrites it.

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

**Manual changes:**

- **`IconRegistry` requires `drag`** → add a `drag` entry to every custom registry.

  ```diff
   const icons: IconRegistry = {
     ...brandIcons,
  +  drag: <GripVertical />,
   };
  ```

- **FieldStatus's `tooltip` variant is removed** → set `statusVariant="tooltip"` on the field control instead.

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

- **The Tooltip and HoverCard surface registry is removed** → `hasInteractiveAncestor` no longer answers true for a press inside a Tooltip or HoverCard surface.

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

**Behavior and tooling:**

- **The CLI's `@astryxdesign/core` peer is the CLI's own version** → install the CLI and Core at the same version.
- **The shadcn copy receipt moves to v3** → upgrade the CLI before you upgrade an item installed with 0.8.0 or later.

## Thank you

Thanks to the contributors behind v0.7.1 through v0.8.0: [@10k11](https://github.com/10k11), [@aashish254](https://github.com/aashish254), [@abu-abdullah22](https://github.com/abu-abdullah22), [@ahmed-technyx](https://github.com/ahmed-technyx), [@AKnassa](https://github.com/AKnassa), [@athz](https://github.com/athz), [@azure-553](https://github.com/azure-553), [@barm](https://github.com/barm), [@bezabyte](https://github.com/bezabyte), [@bhamodi](https://github.com/bhamodi), [@bstcoc](https://github.com/bstcoc), [@charlie5188](https://github.com/charlie5188), [@ChenyangLi4288](https://github.com/ChenyangLi4288), [@cixzhang](https://github.com/cixzhang), [@czarandy](https://github.com/czarandy), [@dante01yoon](https://github.com/dante01yoon), [@divyanshudhruv](https://github.com/divyanshudhruv), [@duytbp](https://github.com/duytbp), [@ejc3](https://github.com/ejc3), [@ejhammond](https://github.com/ejhammond), [@emilyhorsman](https://github.com/emilyhorsman), [@ernestt](https://github.com/ernestt), [@freddymeta](https://github.com/freddymeta), [@fullstackhacker](https://github.com/fullstackhacker), [@Geervan](https://github.com/Geervan), [@georgegiosue](https://github.com/georgegiosue), [@GuillaumeMMM](https://github.com/GuillaumeMMM), [@harjothkhara](https://github.com/harjothkhara), [@HelloOjasMutreja](https://github.com/HelloOjasMutreja), [@hskl18](https://github.com/hskl18), [@humbertovirtudes](https://github.com/humbertovirtudes), [@hurrymaplelad](https://github.com/hurrymaplelad), [@i-m-akash](https://github.com/i-m-akash), [@imdreamrunner](https://github.com/imdreamrunner), [@inesgomas](https://github.com/inesgomas), [@jaideepkrishna2008-ui](https://github.com/jaideepkrishna2008-ui), [@JasonOA888](https://github.com/JasonOA888), [@JatinAggarwal04](https://github.com/JatinAggarwal04), [@jibin7jose](https://github.com/jibin7jose), [@jimmyallinai](https://github.com/jimmyallinai), [@jiunshinn](https://github.com/jiunshinn), [@jonxsong](https://github.com/jonxsong), [@josephfarina](https://github.com/josephfarina), [@karlmoriaty](https://github.com/karlmoriaty), [@kentonquatman](https://github.com/kentonquatman), [@kevin9327](https://github.com/kevin9327), [@korkt-kim](https://github.com/korkt-kim), [@ksying](https://github.com/ksying), [@kyu-rong](https://github.com/kyu-rong), [@Kyujenius](https://github.com/Kyujenius), [@latxh](https://github.com/latxh), [@LekhNayak](https://github.com/LekhNayak), [@LetMeSleep8h](https://github.com/LetMeSleep8h), [@light-merlin-dark](https://github.com/light-merlin-dark), [@lzcmian](https://github.com/lzcmian), [@maheshrijal](https://github.com/maheshrijal), [@mahmed74](https://github.com/mahmed74), [@MannXo](https://github.com/MannXo), [@ManoharPaturi](https://github.com/ManoharPaturi), [@marie-lucas](https://github.com/marie-lucas), [@matthewfuaux](https://github.com/matthewfuaux), [@mego1123](https://github.com/mego1123), [@mohamedhassank20](https://github.com/mohamedhassank20), [@MuhammadAusafJamal](https://github.com/MuhammadAusafJamal), [@nbozidarevic](https://github.com/nbozidarevic), [@neol1no](https://github.com/neol1no), [@nynexman4464](https://github.com/nynexman4464), [@oyobbeb](https://github.com/oyobbeb), [@parinith-web](https://github.com/parinith-web), [@popsiclelmlm](https://github.com/popsiclelmlm), [@potatowagon](https://github.com/potatowagon), [@prath47](https://github.com/prath47), [@Pushpak731](https://github.com/Pushpak731), [@quocluongg](https://github.com/quocluongg), [@Rajatendu1](https://github.com/Rajatendu1), [@Rajratna-D](https://github.com/Rajratna-D), [@rapsealk](https://github.com/rapsealk), [@ravindrasinghshah](https://github.com/ravindrasinghshah), [@rheatkhs](https://github.com/rheatkhs), [@rubyycheung](https://github.com/rubyycheung), [@Sainath-Reddy7](https://github.com/Sainath-Reddy7), [@SajanGhimire1](https://github.com/SajanGhimire1), [@SebTardif](https://github.com/SebTardif), [@seragAhmed](https://github.com/seragAhmed), [@shashank03-dev](https://github.com/shashank03-dev), [@Sufiyan-MSA](https://github.com/Sufiyan-MSA), [@Sunil56224972](https://github.com/Sunil56224972), [@TbhVishal](https://github.com/TbhVishal), [@thecodebasedot](https://github.com/thecodebasedot), [@thedjpetersen](https://github.com/thedjpetersen), [@thewebartisan7](https://github.com/thewebartisan7), [@utkarshpatwa393-sys](https://github.com/utkarshpatwa393-sys), [@utsavo-afk](https://github.com/utsavo-afk), [@Vaibhav2824](https://github.com/Vaibhav2824), [@Varshavia](https://github.com/Varshavia), [@vittoriobusatta](https://github.com/vittoriobusatta), [@vjeux](https://github.com/vjeux), [@wbaha](https://github.com/wbaha), [@WeAreResilience](https://github.com/WeAreResilience), [@whispering3](https://github.com/whispering3).

Read the complete package-by-package notes on the [Astryx v0.8.0 release page](https://github.com/meta/astryx/releases/tag/v0.8.0).
