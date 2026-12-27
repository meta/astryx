// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {FlatList, View, VirtualizedList} from 'react-native';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {Card} from '../Card/Card';
import {Icon} from '../Icon/Icon';
import {Item} from '../Item/Item';
import {ItemGlyph} from '../Item/itemGlyph';
import {PlaceholderArt} from '../internal/placeholderArt/PlaceholderArt';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {ContainerSample} from './internal/samples';
import {List, type ListProps} from './List';
import {LIST_CONTRACT} from './List.contract';
import {useListSampleStyles, useListStyles} from './List.styles';
import {ListItem} from './ListItem';
import {
  ListGroupedFooter,
  ListGroupedHeader,
  ListGroupedPage,
  useGroupedListMetrics,
} from './groupedListMetrics';
import {ListRowFrame} from './listRowFrame';
import {groupedBackground, groupedCard} from '../theme/contrast';
import {useAstryx} from '../theme/useAstryx';

const ROWS = ['Inbox', 'Drafts', 'Archive'] as const;
const GLYPH_ROWS = [
  ['Button', 'B'],
  ['TopNav', 'TN'],
  ['AlertDialog', 'AD'],
] as const;
const SEPARATOR_INSETS = ['content', 'text', 'full'] as const;

interface FileRow {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}
const FILE_KINDS = [
  'Notes',
  'Budget',
  'Roadmap',
  'Photos',
  'Interview',
  'Slides',
] as const;
/** 1,200 files for data mode: only the rows near the viewport are mounted. */
const FILES: readonly FileRow[] = Array.from({length: 1200}, (_, index) => ({
  id: `file-${index + 1}`,
  name: `${FILE_KINDS[index % FILE_KINDS.length]} ${index + 1}`,
  detail:
    (index % 28) + 1 === 1
      ? 'Edited 1 day ago'
      : `Edited ${(index % 28) + 1} days ago`,
}));
const TILES: readonly FileRow[] = FILES.slice(0, 300);

/** A frame of bounded height, which a data-mode list windows by; set in a Card, which the stage gives its full width. */
function Bounded({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useListSampleStyles();
  return <View style={s.bounded}>{children}</View>;
}

/** One grouped list of glyph rows with the given props (the separator-inset stories draw one inset each). */
const glyphList = (props: Partial<ListProps>): React.ReactElement => (
  <List {...props}>
    {GLYPH_ROWS.map(([label, monogram]) => (
      <ListItem
        key={label}
        label={label}
        startContent={<ItemGlyph monogram={monogram} />}
        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
      />
    ))}
  </List>
);

/**
 * A Settings-like screen: ListGroupedPage (one scroll on the grouped page colour) holding two borderless inset groups.
 * insetGrouped owns the page edge, so nothing here pads horizontally: on iOS each List insets itself by UIKit's layout
 * margin (cards at 16 pt, text at 32 up to 402 pt wide; 20 and 36 from 414), and the page pads the screen gutter elsewhere.
 */
function GroupedScreen(): React.ReactElement {
  return (
    <Bounded>
      <ListGroupedPage id="list-grouped-page">
        <List
          variant="insetGrouped"
          hasDividers
          density="table"
          header="Connections">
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
          footer="Signing out keeps your files on this device.">
          <ListItem
            label="About"
            endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
          />
          <ListItem
            label="Sign out"
            tone="destructive"
            onClick={() => undefined}
          />
        </List>
      </ListGroupedPage>
    </Bounded>
  );
}

/**
 * React Native's nested-list context (VirtualizedList's `contextType`). A FlatList inside another vertical FlatList
 * (a story stage sits in the Storybook's) joins it: it draws as a plain View windowed by the outer list's scroll, so it
 * cannot scroll by touch on either platform. A grouped page that windows its own rows is a screen's own scroller, so
 * the sample clears that context (what React Native's VirtualizedListContextResetter does) to scroll as it would there.
 */
const OuterListContext = (
  VirtualizedList as unknown as {contextType?: React.Context<unknown>}
).contextType;

/** Draws `children` as a screen's own list, outside any list it is nested in (see OuterListContext). */
function OwnList({children}: {children: React.ReactNode}): React.ReactElement {
  return OuterListContext !== undefined ? (
    <OuterListContext.Provider value={null}>
      {children}
    </OuterListContext.Provider>
  ) : (
    <>{children}</>
  );
}

/**
 * A grouped page that windows its own rows (a FlatList): useGroupedListMetrics gives List insetGrouped's margin and text
 * line, ListGroupedHeader / ListGroupedFooter its header and footer, so the page lines up with List's groups; the header,
 * the rows and the footer all scroll together.
 */
function WindowedGroupedPage(): React.ReactElement {
  const a = useAstryx();
  const m = useGroupedListMetrics('table');
  const page = useListStyles().groupedPage;
  const last = TILES.length - 1;
  const radius = a.tokens.radius.container;
  return (
    <Bounded>
      <OwnList>
        <FlatList
          nestedScrollEnabled
          style={{backgroundColor: groupedBackground(a)}}
          contentContainerStyle={{
            paddingVertical: page.paddingVertical,
            paddingHorizontal: m.pageInset,
          }}
          data={TILES}
          keyExtractor={file => file.id}
          ListHeaderComponent={
            <ListGroupedHeader>Recent files</ListGroupedHeader>
          }
          renderItem={({item: file, index}) => (
            <View
              style={{
                backgroundColor: groupedCard(a),
                overflow: 'hidden',
                borderTopStartRadius: index === 0 ? radius : 0,
                borderTopEndRadius: index === 0 ? radius : 0,
                borderBottomStartRadius: index === last ? radius : 0,
                borderBottomEndRadius: index === last ? radius : 0,
              }}>
              <ListRowFrame
                hasSeparator={index > 0}
                separatorInset="content"
                density="table">
                <Item
                  density="table"
                  label={file.name}
                  description={file.detail}
                />
              </ListRowFrame>
            </View>
          )}
          ListFooterComponent={
            <ListGroupedFooter>Files stay on this device.</ListGroupedFooter>
          }
        />
      </OwnList>
    </Bounded>
  );
}

/** A Settings-style group: a toggle row (its own state) and a destructive row. */
function SettingsRows(props: Partial<ListProps>): React.ReactElement {
  const [isOn, setOn] = React.useState(true);
  return (
    <List {...props}>
      <ListItem
        label="Wi-Fi"
        startContent={<ItemGlyph monogram="W" />}
        toggle={{isOn, onChange: setOn}}
      />
      <ListItem label="Sign out" tone="destructive" onClick={() => undefined} />
    </List>
  );
}

const LONG_ROWS = [
  [
    'Quarterly planning notes for the regional design and engineering offsite in the spring',
    'Shared with 14 people, last edited by the facilitator on Tuesday afternoon after the review',
  ],
  ['Budget', 'Edited yesterday'],
  [
    'Customer interview transcripts, northern region, part three of five (raw audio pending)',
    undefined,
  ],
] as const;
const MANY_ROWS = Array.from({length: 30}, (_, index) => `Folder ${index + 1}`);

/** App state, not a List prop: the selected row moves with presses. */
function MailboxList(props: Partial<ListProps>): React.JSX.Element {
  const [selected, setSelected] = React.useState<string>('Inbox');
  return (
    <List
      {...props}
      header={
        <Text type="label" color="secondary">
          Mailboxes
        </Text>
      }>
      {ROWS.map(row => (
        <ListItem
          key={row}
          label={row}
          isSelected={selected === row}
          onClick={() => setSelected(row)}
          endContent={
            selected === row ? (
              <Icon icon="check" size="sm" color="accent" />
            ) : undefined
          }
        />
      ))}
      <ListItem
        label="Help centre"
        description="Opens in the browser"
        href="https://example.com/help"
      />
      <ListItem label="Unavailable" isDisabled onClick={() => undefined} />
    </List>
  );
}

export const examples = defineExamples<ListProps>({
  name: 'List',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'listStyle markers (disc, circle, decimal) and start are not offered: upstream’s contract reader treats every prop name ending in Style as a web styling input',
    },
    {
      kind: 'missing',
      text: "edge='flush' clips row backgrounds at the list’s edges, so their outer corners are cut square instead of being drawn inside the content line",
    },
    {
      kind: 'missing',
      text: "edge='bleed' reaches the container’s edges, but row text keeps the row padding instead of moving onto the heading’s line, and rows keep Item’s rounded corners",
    },
    {
      kind: 'platform',
      text: 'header is not linked to the list as its name (React Native has no aria-labelledby); it is read before the rows',
    },
    {
      kind: 'platform',
      text: 'Data mode: data + renderItem draw one row per item, windowed and recycled when the List is its own scroller (it then needs a bounded height and a width from its parent: rows are placed absolutely). A row’s own state starts fresh for each item; hasRowReuse keeps row components across items for rows without state. No sticky section headers; a screen reader moves through the drawn rows. Inside an owner’s ScrollView every item is drawn in flow (a numColumns grid keeps its columns). The data props are declared on the component, not in the generated contract.',
    },
    {
      kind: 'platform',
      text: 'scrollProps (as CodeBlock’s scrollable + scrollProps): a data-mode List that is its own scroller takes the scroll-view props a screen gives its body scroller (useScreenScrollProps() fits), so a screen whose body is one List collapses its large title and minimizes its tab bar with it; its ref, onScroll, onLayout, onScrollEndDrag, onMomentumScrollEnd and onContentSizeChange run beside the List’s own, contentContainerStyle’s numeric padding is laid out by the list (percentages are dropped), the List’s onRefresh wins over a given refreshControl and Android keeps nested scrolling on. Ignored when the List flows inside a parent’s scroll. The List provides its scroller as the chrome scroll source of what it holds (its header’s windowed content).',
    },
    {
      kind: 'platform',
      text: 'ref (data mode, its own scroller): a ListHandle with FlatList’s scrollToOffset, scrollToIndex (viewPosition) and scrollToEnd. The rows at the target are drawn in the render that moves the scroll, so a jump (a grid that changes its column count and keeps the item under the fingers) shows no rows not drawn yet; on Android a jump past the end the native scroller still has is sent again once the new content height lands. On iOS scrollToOffset keeps an offset above 0 (a page rests under the bars at minus its adjusted top inset); everything else stops at the top. Core’s web List has no scroll handle. In flow inside a parent’s scroll, or with children, the ref stays null.',
    },
    {
      kind: 'platform',
      text: 'insetGrouped owns the page edge: on iOS it insets itself by UIKit’s layout margin, as Settings (16 pt up to 402 pt wide, 20 from 414), so its container must not pad horizontally (a padded container puts the cards at 32 and the text at 48 instead of 16 and 32); ListGroupedPage holds the groups on one scroll and applies the edge once on every platform (iOS nothing, Android and the web the screen gutter). A dev warning fires only for ListGroupedPage’s own content style: a List cannot see its parent’s padding. insetGrouped’s page metrics and header/footer are public (useGroupedListMetrics, ListGroupedHeader, ListGroupedFooter; List reads the same hook), so a grouped page that windows its own rows lines up with List. In data mode an insetGrouped List keeps its header and footer outside the windowed card, so they do not scroll with the rows, and it takes no header or footer rows inside the card: such a page draws its own FlatList with those parts.',
    },
    {
      kind: 'platform',
      text: 'On Android and the web, insetGrouped’s card draws its hairline frame where its surface is faint against the page (backgroundBody): the List cannot read a sheet’s or a card’s own colour behind it, so on those the frame follows the page rule (the same caveat as SearchField’s auto fill).',
    },
    {
      kind: 'platform',
      text: 'Ahead of core 0.7.17: density="table" (Item’s table rows) and separatorInset (auto by default; full, text, content, none). auto: a row with a leading icon/glyph takes the text inset to the trailing margin, a row without one the symmetric content inset, and the upper row of a boundary decides (each row’s line is its own bottom line, as UIKit’s); core draws full-width dividers. Also added here: variant="insetGrouped" (iOS Settings’ grouped list: the rows in a rounded surface card, the header and footer outside it on the rows’ text line, dividers auto by default; no frame on iOS, as Settings; on Android and the web a frame only where its surface is faint on the page), footer, and separatorColor (auto, or border: the plain border in every mode); rowMinHeight (the rows’ minimum height at the default text size, grown with the text size and raised to the platform’s minimum touch target: 44 pt iOS, 48 dp Android); ListItem toggle (a switch row: one switch element; iOS flips from the switch only, Android from the whole row) and tone="destructive". separatorInset is declared on the component, not in the generated contract (the generator types only props core documents), so the doc site’s contract table does not list it. A text inset follows the Item’s reported text inset; a measured start slot (anything but an ItemGlyph) moves the hairline after its first layout. A content inset is the density’s inline padding at both ends, known without a report.',
    },
  ],
  nativeAdditions: ['inset-grouped', 'windowed data mode', 'scrollProps'],
  platforms: ['ios', 'android'],
  covers: ['ListItem'],
  grid: ['density', 'edge'],
  examples: [
    {
      id: 'default',
      title: 'List',
      props: {...seed<ListProps>('List', LIST_CONTRACT)},
      source: [
        '<List>',
        '  <ListItem label="Inbox" />',
        '  <ListItem label="Drafts" />',
        '  <ListItem label="Archive" />',
        '</List>',
      ].join('\n'),
      render: props => (
        <List {...props}>
          {ROWS.map(row => (
            <ListItem key={row} label={row} />
          ))}
        </List>
      ),
    },
    {
      id: 'separator-inset',
      title: 'Separator insets: content, text, full',
      description: 'Where each divider starts and ends in a grouped list.',
      props: {hasDividers: true, density: 'table', separatorInset: 'content'},
      source: [
        '<VStack',
        '  gap={4}',
        '>',
        '  <VStack gap={1}>',
        '    <Text type="label" color="secondary">content</Text>',
        '    <List',
        '      hasDividers',
        '      density="table"',
        '      separatorInset="content"',
        '    >',
        '      <ListItem',
        '        label="Button"',
        '        startContent={<ItemGlyph monogram="B" />}',
        '        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '      />',
        '      <ListItem',
        '        label="TopNav"',
        '        startContent={<ItemGlyph monogram="TN" />}',
        '        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '      />',
        '    </List>',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <Text type="label" color="secondary">text</Text>',
        '    <List hasDividers density="table" separatorInset="text">',
        '      <ListItem',
        '        label="Button"',
        '        startContent={<ItemGlyph monogram="B" />}',
        '        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '      />',
        '      <ListItem',
        '        label="TopNav"',
        '        startContent={<ItemGlyph monogram="TN" />}',
        '        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '      />',
        '    </List>',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <Text type="label" color="secondary">full</Text>',
        '    <List hasDividers density="table" separatorInset="full">',
        '      <ListItem',
        '        label="Button"',
        '        startContent={<ItemGlyph monogram="B" />}',
        '        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '      />',
        '      <ListItem',
        '        label="TopNav"',
        '        startContent={<ItemGlyph monogram="TN" />}',
        '        endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '      />',
        '    </List>',
        '  </VStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={4}>
          {SEPARATOR_INSETS.map(inset => (
            <VStack key={inset} gap={1}>
              <Text type="label" color="secondary">
                {inset}
              </Text>
              <List {...props} separatorInset={inset}>
                {GLYPH_ROWS.slice(0, 2).map(([label, monogram]) => (
                  <ListItem
                    key={label}
                    label={label}
                    startContent={<ItemGlyph monogram={monogram} />}
                    endContent={
                      <Icon icon="chevronRight" size="sm" color="tertiary" />
                    }
                  />
                ))}
              </List>
            </VStack>
          ))}
        </VStack>
      ),
    },
    {
      id: 'grouped-page',
      title: 'Grouped page (Settings)',
      description:
        'insetGrouped owns the page edge: don’t pad its container horizontally (iOS already insets it UIKit’s layout margin: 16 pt, 20 from 414 pt wide).',
      props: {},
      source: [
        '<ListGroupedPage id="list-grouped-page">',
        '  <List',
        '    variant="insetGrouped"',
        '    hasDividers',
        '    density="table"',
        '    header="Connections"',
        '  >',
        '    <ListItem',
        '      label="Wi-Fi"',
        '      startContent={<ItemGlyph monogram="W" />}',
        '      endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '    />',
        '    <ListItem',
        '      label="Bluetooth"',
        '      startContent={<ItemGlyph monogram="B" />}',
        '      endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '    />',
        '  </List>',
        '  <List',
        '    variant="insetGrouped"',
        '    hasDividers',
        '    density="table"',
        '    header="General"',
        '    footer="Signing out keeps your files on this device."',
        '  >',
        '    <ListItem',
        '      label="About"',
        '      endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '    />',
        '    <ListItem',
        '      label="Sign out"',
        '      tone="destructive"',
        '      onClick={() => …}',
        '    />',
        '  </List>',
        '</ListGroupedPage>',
      ].join('\n'),
      render: () => <GroupedScreen />,
    },
    {
      id: 'header',
      title: 'Header, icons and badges',
      description:
        'A header names the list; start and end content add an icon and a count to each row.',
      props: {hasDividers: true},
      source: [
        '<List',
        '  hasDividers',
        '  header={<Heading level={3}>Folders</Heading>}',
        '>',
        '  <ListItem',
        '    label="Inbox"',
        '    description="Unread messages"',
        '    startContent={<Icon icon="info" size="sm" color="secondary" />}',
        '    endContent={<Badge label="12" variant="info" />}',
        '  />',
        '  <ListItem',
        '    label="Sent"',
        '    startContent={<Icon icon="check" size="sm" color="secondary" />}',
        '    endContent={<Text type="supporting" color="secondary">Today</Text>}',
        '  />',
        '  <ListItem',
        '    label="Flagged"',
        '    startContent={<Icon icon="warning" size="sm" color="warning" />}',
        '    endContent={<Badge label="2" variant="warning" />}',
        '  />',
        '</List>',
      ].join('\n'),
      render: props => (
        <List {...props} header={<Heading level={3}>Folders</Heading>}>
          <ListItem
            label="Inbox"
            description="Unread messages"
            startContent={<Icon icon="info" size="sm" color="secondary" />}
            endContent={<Badge label="12" variant="info" />}
          />
          <ListItem
            label="Sent"
            startContent={<Icon icon="check" size="sm" color="secondary" />}
            endContent={
              <Text type="supporting" color="secondary">
                Today
              </Text>
            }
          />
          <ListItem
            label="Flagged"
            startContent={<Icon icon="warning" size="sm" color="warning" />}
            endContent={<Badge label="2" variant="warning" />}
          />
        </List>
      ),
    },
    {
      id: 'interactive',
      title: 'Pressable rows',
      description:
        'Rows with onClick are buttons and rows with href are links; pressing selects a row here.',
      props: {},
      source: [
        '<List',
        '  header={<Text type="label" color="secondary">Mailboxes</Text>}',
        '>',
        '  <ListItem',
        '    label="Inbox"',
        '    isSelected',
        '    onClick={() => …}',
        '    endContent={<Icon icon="check" size="sm" color="accent" />}',
        '  />',
        '  <ListItem',
        '    label="Drafts"',
        '    isSelected={false}',
        '    onClick={() => …}',
        '  />',
        '  <ListItem',
        '    label="Archive"',
        '    isSelected={false}',
        '    onClick={() => …}',
        '  />',
        '  <ListItem',
        '    label="Help centre"',
        '    description="Opens in the browser"',
        '    href="https://example.com/help"',
        '  />',
        '  <ListItem label="Unavailable" isDisabled onClick={() => …} />',
        '</List>',
      ].join('\n'),
      render: props => <MailboxList {...props} />,
    },
    {
      id: 'edges',
      title: 'Edges in a container',
      description:
        'flush lines text up with the heading; outset and bleed reach into the padding.',
      props: {hasDividers: true},
      source: [
        '// ContainerSample is the doc site’s padded container (it tells the List its container inset), not a library component.',
        '<VStack',
        '  gap={4}',
        '>',
        '  <ContainerSample>',
        '    <VStack gap={2}>',
        '      <Heading level={4}>padded</Heading>',
        '      <List hasDividers edge="padded">',
        '        <ListItem',
        '          label="Profile"',
        '          onClick={() => …}',
        '          isSelected',
        '          endContent={<Icon icon="check" size="sm" color="accent" />}',
        '        />',
        '        <ListItem label="Notifications" onClick={() => …} />',
        '      </List>',
        '    </VStack>',
        '  </ContainerSample>',
        '  <ContainerSample>',
        '    <VStack gap={2}>',
        '      <Heading level={4}>flush</Heading>',
        '      <List hasDividers edge="flush">',
        '        <ListItem',
        '          label="Profile"',
        '          onClick={() => …}',
        '          isSelected',
        '          endContent={<Icon icon="check" size="sm" color="accent" />}',
        '        />',
        '        <ListItem label="Notifications" onClick={() => …} />',
        '      </List>',
        '    </VStack>',
        '  </ContainerSample>',
        '  <ContainerSample>',
        '    <VStack gap={2}>',
        '      <Heading level={4}>outset</Heading>',
        '      <List hasDividers edge="outset">',
        '        <ListItem',
        '          label="Profile"',
        '          onClick={() => …}',
        '          isSelected',
        '          endContent={<Icon icon="check" size="sm" color="accent" />}',
        '        />',
        '        <ListItem label="Notifications" onClick={() => …} />',
        '      </List>',
        '    </VStack>',
        '  </ContainerSample>',
        '  <ContainerSample>',
        '    <VStack gap={2}>',
        '      <Heading level={4}>bleed</Heading>',
        '      <List hasDividers edge="bleed">',
        '        <ListItem',
        '          label="Profile"',
        '          onClick={() => …}',
        '          isSelected',
        '          endContent={<Icon icon="check" size="sm" color="accent" />}',
        '        />',
        '        <ListItem label="Notifications" onClick={() => …} />',
        '      </List>',
        '    </VStack>',
        '  </ContainerSample>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={4}>
          {(['padded', 'flush', 'outset', 'bleed'] as const).map(edge => (
            <ContainerSample key={edge}>
              <VStack gap={2}>
                <Heading level={4}>{edge}</Heading>
                <List {...props} edge={edge}>
                  <ListItem
                    label="Profile"
                    onClick={() => undefined}
                    isSelected
                    endContent={<Icon icon="check" size="sm" color="accent" />}
                  />
                  <ListItem label="Notifications" onClick={() => undefined} />
                </List>
              </VStack>
            </ContainerSample>
          ))}
        </VStack>
      ),
    },
    {
      id: 'long-data',
      title: '1,200 rows from data',
      description: 'Only the rows near the screen are mounted.',
      props: {hasDividers: true},
      source: [
        '<Card',
        '  padding={0}',
        '>',
        '  <List',
        '    hasDividers',
        '    data={files}',
        '    keyOf={() => …}',
        '    renderItem={() => …}',
        '  />',
        '</Card>',
      ].join('\n'),
      render: props => (
        <Card padding={0}>
          <Bounded>
            <List
              {...props}
              data={FILES}
              keyOf={file => file.id}
              renderItem={file => (
                <ListItem label={file.name} description={file.detail} />
              )}
            />
          </Bounded>
        </Card>
      ),
    },
  ],
  stories: [
    {id: 'dividers', label: 'Dividers', props: {hasDividers: true}},
    {
      id: 'separator-inset-text',
      label: 'Separator inset: text',
      example: 'separator-inset',
      props: {separatorInset: 'text'},
      render: glyphList,
    },
    {
      id: 'separator-inset-full',
      label: 'Separator inset: full',
      example: 'separator-inset',
      props: {separatorInset: 'full'},
      render: glyphList,
    },
    {
      id: 'separator-inset-none',
      label: 'Separator inset: none',
      example: 'separator-inset',
      props: {separatorInset: 'none'},
      render: glyphList,
    },
    {
      id: 'inset-grouped',
      label: 'Inset grouped (Settings): header, card, footer',
      props: {
        variant: 'insetGrouped',
        hasDividers: true,
        density: 'table',
        header: 'Connections',
        footer: 'Turn off Wi-Fi and Bluetooth to save battery when you travel.',
      },
      render: props => (
        <List {...props}>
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
          <ListItem
            label="About"
            endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
          />
        </List>
      ),
    },
    {
      id: 'inset-grouped-screen',
      label:
        'A grouped screen: two inset groups on the grouped page background',
      render: () => <GroupedScreen />,
    },
    {
      id: 'inset-grouped-windowed',
      label: 'A windowed grouped page: the List metrics on a FlatList',
      render: () => <WindowedGroupedPage />,
    },
    {
      id: 'inset-grouped-settings',
      label: 'Inset grouped: toggle and destructive rows',
      props: {
        variant: 'insetGrouped',
        hasDividers: true,
        density: 'table',
        footer: 'Signing out keeps your files on this device.',
      },
      render: props => <SettingsRows {...props} />,
    },
    {
      id: 'separator-inset-auto',
      label: 'Separator inset: auto (rows with and without a glyph)',
      example: 'separator-inset',
      props: {separatorInset: 'auto'},
      render: props => (
        <List {...props}>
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
          <ListItem
            label="About"
            endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
          />
          <ListItem
            label="Software update"
            endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
          />
        </List>
      ),
    },
    {
      id: 'row-min-height',
      label: 'Sheet rows: table padding, 50 pt minimum',
      props: {hasDividers: true, density: 'table', rowMinHeight: 50},
      render: glyphList,
    },
    {
      id: 'data-grid',
      label: 'A grid of tiles from data',
      props: {numColumns: 3},
      render: props => (
        <Card padding={0}>
          <Bounded>
            <List
              {...props}
              data={TILES}
              keyOf={file => file.id}
              renderItem={file => (
                <PlaceholderArt seed={file.id} ratio={1} radius="inner" />
              )}
            />
          </Bounded>
        </Card>
      ),
    },
    {
      id: 'separator-inset-content',
      label: 'Separator inset: content',
      example: 'separator-inset',
      props: {separatorInset: 'content'},
      render: glyphList,
    },
    {
      id: 'data-scroll-props',
      label: 'The scroller itself, padded through scrollProps',
      props: {
        hasDividers: true,
        scrollProps: {
          contentContainerStyle: {paddingTop: 24, paddingBottom: 48},
        },
      },
      render: props => (
        <Card padding={0}>
          <Bounded>
            <List
              {...props}
              data={FILES}
              keyOf={file => file.id}
              renderItem={file => (
                <ListItem label={file.name} description={file.detail} />
              )}
            />
          </Bounded>
        </Card>
      ),
    },
    {
      id: 'empty',
      label: 'Empty list',
      render: props => <List {...props}>{[]}</List>,
    },
    {
      id: 'empty-with-header',
      label: 'Empty list with a header',
      render: props => (
        <List {...props} header={<Heading level={3}>Folders</Heading>}>
          {[]}
        </List>
      ),
    },
    {
      id: 'empty-data',
      label: 'Empty data',
      props: {hasDividers: true},
      render: props => (
        <Card padding={0}>
          <Bounded>
            <List
              {...props}
              data={[] as FileRow[]}
              keyOf={file => file.id}
              renderItem={file => <ListItem label={file.name} />}
            />
          </Bounded>
        </Card>
      ),
    },
    {
      id: 'single-row',
      label: 'One row',
      props: {hasDividers: true},
      render: props => (
        <List {...props}>
          <ListItem label="Inbox" />
        </List>
      ),
    },
    {
      id: 'thirty-rows',
      label: '30 rows in flow, with dividers',
      props: {hasDividers: true},
      render: props => (
        <List {...props}>
          {MANY_ROWS.map(row => (
            <ListItem key={row} label={row} />
          ))}
        </List>
      ),
    },
    {
      id: 'long-text',
      label: 'Long labels and descriptions',
      props: {hasDividers: true},
      render: props => (
        <List {...props}>
          {LONG_ROWS.map(([label, description]) => (
            <ListItem
              key={label}
              label={label}
              {...(description !== undefined ? {description} : null)}
              endContent={<Badge label="128" variant="info" />}
            />
          ))}
        </List>
      ),
    },
    {
      id: 'unbroken-word',
      label: 'One long unbroken word',
      render: props => (
        <List {...props}>
          <ListItem
            label="https://files.example.com/shared/quarterly-planning/regional-offsite/final-notes-v12.pdf"
            startContent={<Icon icon="info" size="sm" color="secondary" />}
          />
        </List>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic rows',
      props: {hasDividers: true},
      render: props => (
        <List
          {...props}
          header={
            <Text type="label" color="secondary">
              联系人 · جهات الاتصال
            </Text>
          }>
          <ListItem label="李小龍" description="武術家" />
          <ListItem label="مرحبا بالعالم" description="رسالة جديدة" />
          <ListItem label="Mixed 李小龍 and مرحبا" />
        </List>
      ),
    },
    {
      id: 'long-header',
      label: 'Long header',
      render: props => (
        <List
          {...props}
          header={
            <Heading level={3}>
              Folders shared with you by everyone in the regional design and
              engineering group
            </Heading>
          }>
          {ROWS.map(row => (
            <ListItem key={row} label={row} />
          ))}
        </List>
      ),
    },
    {
      id: 'row-states',
      label: 'Selected, disabled and link rows together',
      props: {hasDividers: true},
      render: props => (
        <List {...props}>
          <ListItem
            label="Inbox"
            isSelected
            onClick={() => undefined}
            endContent={<Icon icon="check" size="sm" color="accent" />}
          />
          <ListItem label="Drafts" isDisabled onClick={() => undefined} />
          <ListItem
            label="Selected and disabled"
            isSelected
            isDisabled
            onClick={() => undefined}
          />
          <ListItem label="Help centre" href="https://example.com/help" />
        </List>
      ),
    },
    {
      id: 'table-density-glyphs',
      label: 'Table density, glyph rows',
      props: {density: 'table', hasDividers: true, separatorInset: 'text'},
      render: glyphList,
    },
    {
      id: 'data-one-column',
      label: 'Data grid, one column',
      props: {numColumns: 1},
      example: 'long-data',
      render: props => (
        <Card padding={0}>
          <Bounded>
            <List
              {...props}
              data={TILES}
              keyOf={file => file.id}
              renderItem={file => (
                <PlaceholderArt seed={file.id} ratio={2} radius="inner" />
              )}
            />
          </Bounded>
        </Card>
      ),
    },
    {
      id: 'data-six-columns',
      label: 'Data grid, six narrow columns',
      props: {numColumns: 6},
      render: props => (
        <Card padding={0}>
          <Bounded>
            <List
              {...props}
              data={TILES}
              keyOf={file => file.id}
              renderItem={file => (
                <PlaceholderArt seed={file.id} ratio={1} radius="inner" />
              )}
            />
          </Bounded>
        </Card>
      ),
    },
    {
      id: 'data-row-reuse',
      label: '1,200 rows with row reuse',
      example: 'long-data',
      props: {hasRowReuse: true},
    },
  ],
});
