// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Card} from '../Card/Card';
import {DropdownMenuDivider} from '../DropdownMenu/DropdownMenuDivider';
import {DropdownMenuGroup} from '../DropdownMenu/DropdownMenuGroup';
import {DropdownMenuItem} from '../DropdownMenu/DropdownMenuItem';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {
  ContextMenu,
  useContextMenuPressScope,
  type ContextMenuProps,
} from './ContextMenu';
import {CONTEXT_MENU_CONTRACT} from './ContextMenu.contract';

// The manifest's demoDefaults put a web Card in `children`, so the seed is restricted to the non-slot props (items);
// each area is real content in a library Card (a document, a file, a message).
const SEEDABLE = {
  ...CONTEXT_MENU_CONTRACT,
  core: Object.fromEntries(
    Object.entries(CONTEXT_MENU_CONTRACT.core).filter(
      ([prop]) => prop !== 'children',
    ),
  ),
};

function Area({
  title,
  detail,
}: {
  title: string;
  detail?: string;
}): React.JSX.Element {
  return (
    <Card padding={3}>
      <VStack gap={1}>
        <Heading level={4}>{title}</Heading>
        {detail !== undefined ? (
          <Text type="supporting" color="secondary">
            {detail}
          </Text>
        ) : null}
      </VStack>
    </Card>
  );
}

/** The scroll benchmark's rows: enough ContextMenu cells that scrolling mounts many of them. */
/** The benchmark list's bounded frame (a windowed list needs a height from its parent). */
const BENCH_FRAME = {height: 600} as const;
const BENCH_ROWS = Array.from(
  {length: 400},
  (_, index) => `Document ${index + 1}`,
);

/**
 * Three cells a hold opens a menu on: a pressable cell, a ListItem and a pressable deeper in a cell (guarded with
 * useContextMenuPressScope). The catalog uses the library's Pressable (source rule); React Native's own Pressable, an app's
 * cell, is covered by holdSwallowsPress/systemReleaseSwallow tests and the platform's touch cancel. Each press counts below, so a release that opened the menu shows as no new count.
 */
function ReleaseMatrix(): React.JSX.Element {
  const [presses, setPresses] = React.useState({plain: 0, item: 0, deep: 0});
  const count = (key: keyof typeof presses) => () =>
    setPresses(previous => ({...previous, [key]: previous[key] + 1}));
  return (
    <VStack gap={2} id="context-menu-release-matrix">
      <ContextMenu id="ctx-plain" items={MATRIX_ITEMS}>
        <Pressable
          testID="ctx-plain-cell"
          accessibilityRole="button"
          accessibilityLabel="Plain cell"
          onPress={count('plain')}
          style={MATRIX_CELL}>
          <Text>Plain cell</Text>
        </Pressable>
      </ContextMenu>
      <ContextMenu id="ctx-item" items={MATRIX_ITEMS}>
        <ListItem
          id="ctx-item-cell"
          label="List item"
          onClick={count('item')}
        />
      </ContextMenu>
      <ContextMenu id="ctx-deep" items={MATRIX_ITEMS}>
        <DeepCell onOpen={count('deep')} />
      </ContextMenu>
      <Text
        id="ctx-press-counts"
        color="secondary">{`Pressed: plain ${presses.plain} · item ${presses.item} · deep ${presses.deep}`}</Text>
    </VStack>
  );
}

function DeepCell({onOpen}: {onOpen: () => void}): React.JSX.Element {
  const {guard} = useContextMenuPressScope();
  return (
    <View style={MATRIX_CELL}>
      <Pressable
        testID="ctx-deep-cell"
        accessibilityRole="button"
        accessibilityLabel="Deep cell"
        onPress={guard(onOpen)}>
        <Text>Deep cell</Text>
      </Pressable>
    </View>
  );
}

const MATRIX_ITEMS: NonNullable<ContextMenuProps['items']> = [
  {label: 'Reply'},
  {label: 'Copy'},
  {type: 'divider'},
  {label: 'Delete', variant: 'destructive'},
];
const MATRIX_CELL = {paddingVertical: 14, paddingHorizontal: 16} as const;

export const examples = defineExamples<ContextMenuProps>({
  name: 'ContextMenu',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Opens on a long press (500 ms) instead of a right-click; a pointer’s secondary button is not read.',
    },
    {
      kind: 'platform',
      text: 'Hardware keyboard, Android: in a window that holds a stack screen, the Menu key or Shift+F10 on the focused element that carries the Show menu action (the single child when it passes accessibility props to its native view: a React Native Pressable, View or Text, the library’s Pressable, or an app component that does; an interactive Item or ListItem, a ClickableCard or a SelectableCard inside it; or an element using useContextMenuAccessibilityActions; a library Button, IconButton, Link, Text, CheckboxListItem, RadioListItem, TableRow or SideNavItem carries none) opens the menu against the area, as the web’s keyboard-opened menu does; the popover menu’s first row takes the keyboard focus (not checked for the bottom-sheet presentation), Back closes it, and so does Escape in the generated shell’s activity or a Modal’s window, and the trigger, if it is still on screen, takes the focus back. A trigger in a window without a stack screen (a Dialog, or a Drawer or BottomSheet with its scrim) gets no key, nor does a ContextMenu whose several children carry no element with the action. iOS (an iPad’s hardware keyboard): not built; no key opens the menu.',
    },
    {
      kind: 'missing',
      text: 'Drawn menu: the hold that opens the menu cancels the press of a library control inside the area (its highlight goes; the release does nothing); its single child’s own onPress/onClick (an app’s cell, a React Native Pressable) skips that release too; a pressable deeper inside an app’s cell guards its handler with useContextMenuPressScope. The drawn menu has no lifted preview or dimmed backdrop (audit row 3); the iOS system context menu (SystemMenuProvider with the platform package) has both and cancels every touch inside the area, as UIKit does.',
    },
    {
      kind: 'platform',
      text: 'iOS system context menu: UIContextMenuInteraction lifts the area itself as the preview and dims the backdrop (no custom preview content); unavailable rows are hidden (HIG › Context menus); rows with React content keep the drawn menu; opened from the screen-reader button it appears anchored at the area without the lifted preview (UIKit opens a context interaction only from a touch); Android draws the Material 3 look. Whether a Pressable inside the area still fires after the hold is not measured.',
    },
    {
      kind: 'missing',
      text: 'Press-drag-release is not built: lift the finger, then tap a row.',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the menu opens below the area, not at the touch point (and without light dismiss).',
    },
    {
      kind: 'missing',
      text: 'menuWidth is web-only (a number or CSS-length union): the menu is at least 160 dp wide (core default) and grows with its rows. triggerAs is web-only: the area is always a block.',
    },
    {
      kind: 'platform',
      text: 'No controlled open prop (core has none): the doc site cannot show it open without a gesture, so there is no open state.',
    },
    {
      kind: 'missing',
      text: 'Reaction row (ContextMenuGroup `layout="row"`, ContextMenuItem `glyph`): the system menu draws UIKit’s small elements (iOS 16+; earlier systems list the rows), the drawn menu a row of icon cells; there is no lifted reaction bar above the preview (UIKit has none) and no selected state in the row.',
    },
  ],
  nativeAdditions: ['iOS system menu', 'preview'],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Long-press an area',
      description:
        'While a screen reader runs, a "Context menu" button after the content opens the same menu.',
      props: {...seed<ContextMenuProps>('ContextMenu', SEEDABLE)},
      source: [
        '<ContextMenu',
        '  items={[',
        '    {label: "Edit"},',
        '    {label: "Duplicate"},',
        '    {type: "divider"},',
        '    {label: "Delete"},',
        '  ]}',
        '>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Project brief</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        Edited today',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '</ContextMenu>',
      ].join('\n'),
      render: props => (
        <ContextMenu {...props}>
          <Area title="Project brief" detail="Edited today" />
        </ContextMenu>
      ),
    },
    {
      id: 'compound',
      title: 'Compound menu content',
      props: {label: 'File actions'},
      source: [
        '<ContextMenu',
        '  label="File actions"',
        '  menuContent={',
        '    <>',
        '      <ContextMenuItem label="Open" />',
        '      <ContextMenuItem label="Rename" />',
        '      <ContextMenuDivider />',
        '      <ContextMenuItem label="Delete" variant="destructive" />',
        '    </>',
        '  }',
        '>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>report.pdf</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        2.4 MB · PDF',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '</ContextMenu>',
      ].join('\n'),
      render: props => (
        <ContextMenu
          {...props}
          menuContent={[
            <DropdownMenuItem key="open" label="Open" />,
            <DropdownMenuItem key="rename" label="Rename" />,
            <DropdownMenuDivider key="divider" />,
            <DropdownMenuItem
              key="delete"
              label="Delete"
              variant="destructive"
            />,
          ]}>
          <Area title="report.pdf" detail="2.4 MB · PDF" />
        </ContextMenu>
      ),
    },
    {
      id: 'reaction-row',
      title: 'Reaction row',
      description:
        'A row group sets its items side by side as icons named by their labels.',
      props: {label: 'Reactions'},
      source: [
        '<ContextMenu',
        '  label="Reactions"',
        '  menuContent={',
        '    <>',
        '      <ContextMenuGroup layout="row">',
        '        <ContextMenuItem label="Like" glyph="👍" />',
        '        <ContextMenuItem label="Love" glyph="❤️" />',
        '        <ContextMenuItem label="Laugh" glyph="😆" />',
        '        <ContextMenuItem label="Wow" glyph="😮" />',
        '      </ContextMenuGroup>',
        '      <ContextMenuItem label="Reply" icon="reply" />',
        '      <ContextMenuItem label="Copy" icon="copy" />',
        '    </>',
        '  }',
        '>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>Lunch at noon?</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        Maya · 9:41',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '</ContextMenu>',
      ].join('\n'),
      render: props => (
        <ContextMenu
          {...props}
          menuContent={[
            <DropdownMenuGroup key="reactions" layout="row">
              <DropdownMenuItem label="Like" glyph="👍" />
              <DropdownMenuItem label="Love" glyph="❤️" />
              <DropdownMenuItem label="Laugh" glyph="😆" />
              <DropdownMenuItem label="Wow" glyph="😮" />
            </DropdownMenuGroup>,
            <DropdownMenuItem key="reply" label="Reply" icon="reply" />,
            <DropdownMenuItem key="copy" label="Copy" icon="copy" />,
          ]}>
          <Area title="Lunch at noon?" detail="Maya · 9:41" />
        </ContextMenu>
      ),
    },
    {
      id: 'bottom-sheet',
      title: 'As an action sheet',
      props: {
        presentation: 'bottom-sheet',
        items: [
          {label: 'Reply'},
          {label: 'Copy'},
          {label: 'More', items: [{label: 'Pin'}, {label: 'Report'}]},
        ],
      },
      source: [
        '<ContextMenu',
        '  presentation="bottom-sheet"',
        '  items={[',
        '    {label: "Reply"},',
        '    {label: "Copy"},',
        '    {',
        '      label: "More",',
        '      items: [{label: "Pin"}, {label: "Report"}],',
        '    },',
        '  ]}',
        '>',
        '  <Card padding={3}>',
        '    <VStack gap={1}>',
        '      <Heading level={4}>On my way!</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        Sam · 9:42',
        '      </Text>',
        '    </VStack>',
        '  </Card>',
        '</ContextMenu>',
      ].join('\n'),
      render: props => (
        <ContextMenu {...props}>
          <Area title="On my way!" detail="Sam · 9:42" />
        </ContextMenu>
      ),
    },
  ],
  stories: [
    {
      id: 'scroll-bench',
      label: 'Many cells in a scrolling list (scroll performance)',
      render: props => (
        // A windowed list (its own scroller): cells mount as they scroll in, as in an app's library grid.
        <View style={BENCH_FRAME} testID="context-menu-scroll-bench">
          <List
            hasDividers
            data={BENCH_ROWS}
            keyOf={row => row}
            renderItem={row => (
              <ContextMenu {...props} label={`Actions for ${row}`}>
                <ListItem
                  label={row}
                  description="Hold for actions"
                  onClick={() => undefined}
                />
              </ContextMenu>
            )}
          />
        </View>
      ),
    },
    {
      id: 'release-matrix',
      label: 'Hold, release under the menu: nothing presses',
      render: () => <ReleaseMatrix />,
    },
    {
      id: 'scroll-bench-plain',
      label: 'The same list without menus (the benchmark’s control)',
      render: () => (
        <View style={BENCH_FRAME} testID="context-menu-scroll-bench-plain">
          <List
            hasDividers
            data={BENCH_ROWS}
            keyOf={row => row}
            renderItem={row => (
              <ListItem
                label={row}
                description="Hold for actions"
                onClick={() => undefined}
              />
            )}
          />
        </View>
      ),
    },
    {
      id: 'preview',
      label: 'iOS system menu with a preview card',
      props: {
        label: 'Message actions',
        items: [
          {label: 'Reply', icon: 'reply'},
          {label: 'Copy'},
          {type: 'divider'},
          {label: 'Delete', icon: 'trash', variant: 'destructive'},
        ],
        preview: (
          <Card>
            <VStack gap={2}>
              <Heading level={3}>Weekend plans</Heading>
              <Text color="secondary">
                Are we still on for the hike on Saturday? I can bring the map
                and lunch.
              </Text>
            </VStack>
          </Card>
        ),
      },
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'size-sm', label: 'Small rows', props: {size: 'sm'}},
    {id: 'size-lg', label: 'Large rows', props: {size: 'lg'}},
    {
      id: 'adaptive',
      label: 'Adaptive presentation',
      props: {presentation: 'adaptive'},
    },
    {
      id: 'icons-and-destructive',
      label: 'Icons, disabled and destructive rows',
      props: {
        label: 'Document actions',
        items: [
          {label: 'Edit', icon: 'create'},
          {label: 'Share', icon: 'share'},
          {label: 'Move', isDisabled: true},
          {type: 'divider'},
          {label: 'Delete', icon: 'trash', variant: 'destructive'},
        ],
      },
    },
    {
      id: 'sections',
      label: 'Titled sections',
      props: {
        items: [
          {
            type: 'section',
            title: 'Edit',
            items: [{label: 'Cut'}, {label: 'Copy'}, {label: 'Paste'}],
          },
          {
            type: 'section',
            title: 'Arrange',
            items: [{label: 'Bring to front'}, {label: 'Send to back'}],
          },
        ],
      },
    },
    {
      id: 'nested',
      label: 'Three levels of sub-menus',
      props: {
        items: [
          {label: 'Open'},
          {
            label: 'Move to',
            items: [
              {label: 'Inbox'},
              {
                label: 'Archive',
                items: [
                  {
                    label: '2026',
                    items: [{label: 'January'}, {label: 'February'}],
                  },
                  {label: '2025'},
                ],
              },
            ],
          },
        ],
      },
    },
    {
      id: 'long-labels',
      label: 'Long row labels',
      props: {
        label: 'Document actions for the quarterly planning brief',
        items: [
          {
            label:
              'Duplicate this document into the shared team folder and notify every collaborator',
          },
          {
            label:
              'Export as a PDF with comments, suggestions and the full revision history',
          },
          {type: 'divider'},
          {
            label: 'Delete permanently, including every copy in the trash',
            variant: 'destructive',
          },
        ],
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken row label (a URL)',
      props: {
        items: [
          {
            label:
              'https://docs.example.com/projects/brief/revisions/2026-03-21T14-30-00-final-approved',
          },
          {label: 'Copy link'},
        ],
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic rows',
      props: {
        label: '操作 · إجراءات',
        items: [
          {label: '编辑'},
          {label: '复制'},
          {type: 'divider'},
          {label: 'حذف', variant: 'destructive'},
          {label: 'مشاركة مع الفريق'},
        ],
      },
    },
    {
      id: 'many-items',
      label: '24 rows',
      props: {
        items: Array.from({length: 24}, (_, index) => ({
          label: `Move to folder ${index + 1}`,
        })),
      },
    },
    {id: 'single-item', label: 'One row', props: {items: [{label: 'Copy'}]}},
    {id: 'empty-items', label: 'No rows', props: {items: []}},
    {
      id: 'all-disabled',
      label: 'Every row disabled',
      props: {
        items: [
          {label: 'Edit', isDisabled: true},
          {label: 'Duplicate', isDisabled: true},
          {label: 'Delete', isDisabled: true, variant: 'destructive'},
        ],
      },
    },
    {
      id: 'sheet-sections',
      label: 'Action sheet with sections',
      example: 'bottom-sheet',
      props: {
        items: [
          {
            type: 'section',
            title: 'Message',
            items: [{label: 'Reply'}, {label: 'Forward'}],
          },
          {type: 'section', items: [{label: 'Delete', variant: 'destructive'}]},
        ],
      },
    },
    {
      id: 'reaction-row-disabled',
      label: 'Reaction row, disabled',
      example: 'reaction-row',
      props: {isDisabled: true},
    },
    {
      id: 'long-area',
      label: 'Long area content',
      render: props => (
        <ContextMenu {...props}>
          <Area
            title="Quarterly planning brief for the platform, design systems and developer experience teams"
            detail="Edited today by Maya Lin, Sam Okafor, Priya Raman and four others · 12 comments · shared with the whole organisation"
          />
        </ContextMenu>
      ),
    },
    {
      id: 'mixed-script-area',
      label: 'Mixed-script area content',
      render: props => (
        <ContextMenu {...props}>
          <Area
            title="李小龍 · مرحبا بالعالم · Project brief"
            detail="今天编辑 · تم التعديل اليوم"
          />
        </ContextMenu>
      ),
    },
  ],
});
