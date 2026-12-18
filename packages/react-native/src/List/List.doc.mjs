// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "List",
  displayName: "List",
  import: "@astryxdesign/react-native",
  group: "List",
  category: "Table & List",
  keywords: [
    "list",
    "listitem",
    "listbox",
    "menu",
    "collection",
    "items",
    "ul",
    "navlist",
  ],
  usage: {
    description: "A vertical collection of items with consistent spacing, dividers, and optional markers. Supports headers, icons, avatars, badges, and interactive items with press or link behavior. Use it to display ordered or unordered groups of related content.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- listStyle markers (disc, circle, decimal) and start are not offered: upstream’s contract reader treats every prop name ending in Style as a web styling input\n- edge='flush' clips row backgrounds at the list’s edges, so their outer corners are cut square instead of being drawn inside the content line\n- edge='bleed' reaches the container’s edges, but row text keeps the row padding instead of moving onto the heading’s line, and rows keep Item’s rounded corners\n- header is not linked to the list as its name (React Native has no aria-labelledby); it is read before the rows\n- Data mode: data + renderItem draw one row per item, windowed and recycled when the List is its own scroller (it then needs a bounded height and a width from its parent: rows are placed absolutely). A row’s own state starts fresh for each item; hasRowReuse keeps row components across items for rows without state. No sticky section headers; a screen reader moves through the drawn rows. Inside an owner’s ScrollView every item is drawn in flow (a numColumns grid keeps its columns). The data props are declared on the component, not in the generated contract.\n- scrollProps (as CodeBlock’s scrollable + scrollProps): a data-mode List that is its own scroller takes the scroll-view props a screen gives its body scroller (useScreenScrollProps() fits), so a screen whose body is one List collapses its large title and minimizes its tab bar with it; its ref, onScroll, onLayout, onScrollEndDrag, onMomentumScrollEnd and onContentSizeChange run beside the List’s own, contentContainerStyle’s numeric padding is laid out by the list (percentages are dropped), the List’s onRefresh wins over a given refreshControl and Android keeps nested scrolling on. Ignored when the List flows inside a parent’s scroll. The List provides its scroller as the chrome scroll source of what it holds (its header’s windowed content).\n- ref (data mode, its own scroller): a ListHandle with FlatList’s scrollToOffset, scrollToIndex (viewPosition) and scrollToEnd. The rows at the target are drawn in the render that moves the scroll, so a jump (a grid that changes its column count and keeps the item under the fingers) shows no rows not drawn yet; on Android a jump past the end the native scroller still has is sent again once the new content height lands. On iOS scrollToOffset keeps an offset above 0 (a page rests under the bars at minus its adjusted top inset); everything else stops at the top. Core’s web List has no scroll handle. In flow inside a parent’s scroll, or with children, the ref stays null.\n- insetGrouped owns the page edge: on iOS it insets itself by UIKit’s layout margin, as Settings (16 pt up to 402 pt wide, 20 from 414), so its container must not pad horizontally (a padded container puts the cards at 32 and the text at 48 instead of 16 and 32); ListGroupedPage holds the groups on one scroll and applies the edge once on every platform (iOS nothing, Android and the web the screen gutter). A dev warning fires only for ListGroupedPage’s own content style: a List cannot see its parent’s padding. insetGrouped’s page metrics and header/footer are public (useGroupedListMetrics, ListGroupedHeader, ListGroupedFooter; List reads the same hook), so a grouped page that windows its own rows lines up with List. In data mode an insetGrouped List keeps its header and footer outside the windowed card, so they do not scroll with the rows, and it takes no header or footer rows inside the card: such a page draws its own FlatList with those parts.\n- On Android and the web, insetGrouped’s card draws its hairline frame where its surface is faint against the page (backgroundBody): the List cannot read a sheet’s or a card’s own colour behind it, so on those the frame follows the page rule (the same caveat as SearchField’s auto fill).\n- Ahead of core 0.7.17: density=\"table\" (Item’s table rows) and separatorInset (auto by default; full, text, content, none). auto: a row with a leading icon/glyph takes the text inset to the trailing margin, a row without one the symmetric content inset, and the upper row of a boundary decides (each row’s line is its own bottom line, as UIKit’s); core draws full-width dividers. Also added here: variant=\"insetGrouped\" (iOS Settings’ grouped list: the rows in a rounded surface card, the header and footer outside it on the rows’ text line, dividers auto by default; no frame on iOS, as Settings; on Android and the web a frame only where its surface is faint on the page), footer, and separatorColor (auto, or border: the plain border in every mode); rowMinHeight (the rows’ minimum height at the default text size, grown with the text size and raised to the platform’s minimum touch target: 44 pt iOS, 48 dp Android); ListItem toggle (a switch row: one switch element; iOS flips from the switch only, Android from the whole row) and tone=\"destructive\". separatorInset is declared on the component, not in the generated contract (the generator types only props core documents), so the doc site’s contract table does not list it. A text inset follows the Item’s reported text inset; a measured start slot (anything but an ItemGlyph) moves the hairline after its first layout. A content inset is the density’s inline padding at both ends, known without a report.\n\nNative additions: inset-grouped, windowed data mode, scrollProps.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide a header to label the list and give context to screen readers.",
      },
      {
        guidance: true,
        description: "Use start and end content slots to add icons, avatars, or badges to each item.",
      },
      {
        guidance: true,
        description: "Set edge to line row text up with a heading above the list: flush for static rows, outset or bleed for rows in a Card, Section, or Dialog.",
      },
      {
        guidance: true,
        description: "To line text up with a heading and keep room around the highlight where there is no Card, such as a sidebar, put the heading and the list in a Section with variant=\"transparent\" and set edge=\"outset\".",
      },
      {
        guidance: false,
        description: "Place interactive elements inside an interactive list item; it creates nested press targets and confusing focus behavior.",
      },
      {
        guidance: false,
        description: "Use a list for a single item or for laying out unrelated content; lists imply a meaningful collection.",
      },
      {
        guidance: false,
        description: "Mix pressable and non-pressable items in the same list without clear visual distinction.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "List items (ListItem components).",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious' | 'table'",
      description: "Spacing density for items. Under a finger, an interactive row's hit target reaches 44 dp where its neighbors leave room, with no change to how rows look or lay out.",
      default: "'balanced'",
    },
    {
      name: "hasDividers",
      type: "boolean",
      description: "Show dividers between items.",
      default: "false",
    },
    {
      name: "edge",
      type: "'padded' | 'flush' | 'outset' | 'bleed'",
      description: "Where each row's text, dividers, and selection backgrounds sit, relative to the list's edges and the container around it. 'padded' keeps text inside each row's padding, so it starts a little in from a heading above the list and backgrounds have room around it. 'flush' drops the rows' side padding: text starts on the heading's line, and dividers and backgrounds stop at the row's content, with no room beyond it on either side. It works anywhere and suits static rows. 'outset' puts text on the heading's line and reaches dividers and backgrounds a little past it into the container's padding; it suits interactive rows in a container. 'bleed' puts text on the heading's line and reaches dividers and backgrounds to the container's edges, like Table rows in a Card. Rows are square, except that when the list is the first or last child of a rounded Card or Dialog that holds no other Table or bleeding List deeper inside, its first row (when it has no header) or last row takes the container's corner, less the container padding above or below it. A row's first content is what lines up with the heading: its marker, icon, or avatar when it has one, otherwise its label. 'outset' and 'bleed' reach into the padding of the nearest container that shares its padding: a Card, Section, Dialog, or BottomSheet, or a transparent container such as a Layout region with explicit padding or a padded ScrollableArea. Place the List directly in that container's padding: padding that Stack, Center, or your own styles add in between is not counted. Drawers and the automatic padding of LayoutContent and LayoutPanel aren't supported yet. With no such container, including in a Popover, they look like 'padded'. In a container with less padding than the rows' own, text starts a little after the heading's line. A theme's inline padding on `item` replaces the row padding of every value, including the zero padding of flush.",
      default: "'padded'",
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "Header content, read before the rows.",
    },
    {
      name: "itemHeight",
      type: "ListItemHeight",
      description: "Row heights with no measuring: one number for every row, or a function that gives each item's row its exact height. A result that is not a finite number of at least 0 measures that row instead. Unset: rows are measured. Applies while the List is its own scroller.",
    },
    {
      name: "itemType",
      type: "ListItemType",
      description: "The kind of row an item draws: a row reuses views only from rows of the same kind (a header row never becomes a photo row). Unset: one kind. Applies while the List is its own scroller.",
    },
  ],
  examples: [
    {
      label: "List",
      code: `
import {List, ListItem} from '@astryxdesign/react-native';

<List>
  <ListItem label="Inbox" />
  <ListItem label="Drafts" />
  <ListItem label="Archive" />
</List>
`,
    },
    {
      label: "Separator insets: content, text, full",
      code: `
import {Icon, ItemGlyph, List, ListItem, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={4}
>
  <VStack gap={1}>
    <Text type="label" color="secondary">content</Text>
    <List
      hasDividers
      density="table"
      separatorInset="content"
    >
      <ListItem
        label="Button"
        startContent={<ItemGlyph monogram="B" />}
        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
      />
      <ListItem
        label="TopNav"
        startContent={<ItemGlyph monogram="TN" />}
        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
      />
    </List>
  </VStack>
  <VStack gap={1}>
    <Text type="label" color="secondary">text</Text>
    <List hasDividers density="table" separatorInset="text">
      <ListItem
        label="Button"
        startContent={<ItemGlyph monogram="B" />}
        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
      />
      <ListItem
        label="TopNav"
        startContent={<ItemGlyph monogram="TN" />}
        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
      />
    </List>
  </VStack>
  <VStack gap={1}>
    <Text type="label" color="secondary">full</Text>
    <List hasDividers density="table" separatorInset="full">
      <ListItem
        label="Button"
        startContent={<ItemGlyph monogram="B" />}
        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
      />
      <ListItem
        label="TopNav"
        startContent={<ItemGlyph monogram="TN" />}
        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
      />
    </List>
  </VStack>
</VStack>
`,
    },
    {
      label: "Grouped page (Settings)",
      code: `
import {Icon, ItemGlyph, List, ListGroupedPage, ListItem} from '@astryxdesign/react-native';

<ListGroupedPage id="list-grouped-page">
  <List
    variant="insetGrouped"
    hasDividers
    density="table"
    header="Connections"
  >
    <ListItem
      label="Wi-Fi"
      startContent={<ItemGlyph monogram="W" />}
      endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
    />
    <ListItem
      label="Bluetooth"
      startContent={<ItemGlyph monogram="B" />}
      endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
    />
  </List>
  <List
    variant="insetGrouped"
    hasDividers
    density="table"
    header="General"
    footer="Signing out keeps your files on this device."
  >
    <ListItem
      label="About"
      endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
    />
    <ListItem
      label="Sign out"
      tone="destructive"
      onClick={handleClick}
    />
  </List>
</ListGroupedPage>
`,
    },
    {
      label: "Header, icons and badges",
      code: `
import {Badge, Heading, Icon, List, ListItem, Text} from '@astryxdesign/react-native';

<List
  hasDividers
  header={<Heading level={3}>Folders</Heading>}
>
  <ListItem
    label="Inbox"
    description="Unread messages"
    startContent={<Icon icon="info" size="sm" color="secondary" />}
    endContent={<Badge label="12" variant="info" />}
  />
  <ListItem
    label="Sent"
    startContent={<Icon icon="check" size="sm" color="secondary" />}
    endContent={<Text type="supporting" color="secondary">Today</Text>}
  />
  <ListItem
    label="Flagged"
    startContent={<Icon icon="warning" size="sm" color="warning" />}
    endContent={<Badge label="2" variant="warning" />}
  />
</List>
`,
    },
    {
      label: "Pressable rows",
      code: `
import {Icon, List, ListItem, Text} from '@astryxdesign/react-native';

<List
  header={<Text type="label" color="secondary">Mailboxes</Text>}
>
  <ListItem
    label="Inbox"
    isSelected
    onClick={handleClick}
    endContent={<Icon icon="check" size="sm" color="accent" />}
  />
  <ListItem
    label="Drafts"
    isSelected={false}
    onClick={handleClick}
  />
  <ListItem
    label="Archive"
    isSelected={false}
    onClick={handleClick}
  />
  <ListItem
    label="Help centre"
    description="Opens in the browser"
    href="https://example.com/help"
  />
  <ListItem label="Unavailable" isDisabled onClick={handleClick} />
</List>
`,
    },
    {
      label: "Edges in a container",
      code: `
import {Heading, Icon, List, ListItem, VStack} from '@astryxdesign/react-native';

// ContainerSample is the doc site’s padded container (it tells the List its container inset), not a library component.
<VStack
  gap={4}
>
  <ContainerSample>
    <VStack gap={2}>
      <Heading level={4}>padded</Heading>
      <List hasDividers edge="padded">
        <ListItem
          label="Profile"
          onClick={handleClick}
          isSelected
          endContent={<Icon icon="check" size="sm" color="accent" />}
        />
        <ListItem label="Notifications" onClick={handleClick} />
      </List>
    </VStack>
  </ContainerSample>
  <ContainerSample>
    <VStack gap={2}>
      <Heading level={4}>flush</Heading>
      <List hasDividers edge="flush">
        <ListItem
          label="Profile"
          onClick={handleClick}
          isSelected
          endContent={<Icon icon="check" size="sm" color="accent" />}
        />
        <ListItem label="Notifications" onClick={handleClick} />
      </List>
    </VStack>
  </ContainerSample>
  <ContainerSample>
    <VStack gap={2}>
      <Heading level={4}>outset</Heading>
      <List hasDividers edge="outset">
        <ListItem
          label="Profile"
          onClick={handleClick}
          isSelected
          endContent={<Icon icon="check" size="sm" color="accent" />}
        />
        <ListItem label="Notifications" onClick={handleClick} />
      </List>
    </VStack>
  </ContainerSample>
  <ContainerSample>
    <VStack gap={2}>
      <Heading level={4}>bleed</Heading>
      <List hasDividers edge="bleed">
        <ListItem
          label="Profile"
          onClick={handleClick}
          isSelected
          endContent={<Icon icon="check" size="sm" color="accent" />}
        />
        <ListItem label="Notifications" onClick={handleClick} />
      </List>
    </VStack>
  </ContainerSample>
</VStack>
`,
    },
    {
      label: "1,200 rows from data",
      code: `
import {Card, List} from '@astryxdesign/react-native';

<Card
  padding={0}
>
  <List
    hasDividers
    data={files}
    keyOf={keyOf}
    renderItem={renderItem}
  />
</Card>
`,
    },
  ],
};
