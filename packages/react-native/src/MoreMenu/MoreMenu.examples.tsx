// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {MenuPreview} from '../DropdownMenu/internal/MenuPreview';
import {renderOptions} from '../DropdownMenu/internal/options';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {MoreMenu, type MoreMenuProps} from './MoreMenu';
import {MORE_MENU_CONTRACT} from './MoreMenu.contract';
import {useMoreMenuStyles} from './MoreMenu.styles';

function Row({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useMoreMenuStyles();
  return <View style={s.sample.row}>{children}</View>;
}

/** The live trigger, with the open menu drawn under it (MenuPreview); `end` puts the menu (in its own box) at the trailing edge. */
function Open({
  alignment = 'start',
  children,
}: {
  alignment?: 'start' | 'end';
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useMoreMenuStyles();
  return (
    <View style={[s.sample.open, alignment === 'end' && s.sample.openEnd]}>
      {children}
    </View>
  );
}

function CardHeader({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useMoreMenuStyles();
  return (
    <View style={s.sample.card}>
      <Text>Quarterly report</Text>
      {children}
    </View>
  );
}

const MANY_ITEMS = Array.from({length: 24}, (_, index) => ({
  label: `Move to folder ${index + 1}`,
}));

const DEFAULT_LABEL = String(MORE_MENU_CONTRACT.core.label?.default ?? '');

export const examples = defineExamples<MoreMenuProps>({
  name: 'MoreMenu',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'icon takes a shared icon name, not free-form content (core accepts any React node).',
    },
    {
      kind: 'platform',
      text: 'No controlled open prop (core has none): the doc site cannot show it open without a press, so there is no open state.',
    },
    {
      kind: 'missing',
      text: 'The menu is DropdownMenu’s and shares its gaps (press-drag-release in the drawn menu, keyboard navigation, light dismiss needs a LayerProvider) and its iOS system menu rules (rows that are data only).',
    },
  ],
  nativeAdditions: ['iOS system menu'],
  platforms: ['ios', 'android'],
  grid: ['variant', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Overflow actions',
      description: 'A long press shows the label as a tooltip.',
      props: {
        ...seed<MoreMenuProps>('MoreMenu', MORE_MENU_CONTRACT),
        items: [{label: 'Edit'}, {label: 'Duplicate'}, {label: 'Delete'}],
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<>',
        '  <MoreMenu',
        '    items={[',
        '      {label: "Edit"},',
        '      {label: "Duplicate"},',
        '      {label: "Delete"},',
        '    ]}',
        '  />',
        '  <MenuPreview',
        '    isStatic',
        '    title="More options"',
        '  >',
        '    <DropdownMenuItem label="Edit" />',
        '    <DropdownMenuItem label="Duplicate" />',
        '    <DropdownMenuItem label="Delete" />',
        '  </MenuPreview>',
        '</>',
      ].join('\n'),
      render: props => (
        <Open>
          <MoreMenu items={[]} {...props} />
          {props.isDisabled === true ? null : (
            <MenuPreview
              isStatic
              title={props.label ?? DEFAULT_LABEL}
              byline={props.title}>
              {renderOptions(props.items ?? [])}
            </MenuPreview>
          )}
        </Open>
      ),
    },
    {
      id: 'card-header',
      title: 'Aligned to the trailing edge of a card header',
      props: {
        label: 'Report actions',
        alignment: 'end',
        items: [
          {label: 'Download', icon: 'arrowDown'},
          {label: 'Share', icon: 'externalLink'},
          {type: 'divider'},
          {label: 'Delete', variant: 'destructive'},
        ],
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<>',
        '  <Text>Quarterly report</Text>',
        '  <MoreMenu',
        '    items={[',
        '      {label: "Download", icon: "arrowDown"},',
        '      {label: "Share", icon: "externalLink"},',
        '      {type: "divider"},',
        '      {label: "Delete", variant: "destructive"},',
        '    ]}',
        '    label="Report actions"',
        '    alignment="end"',
        '  />',
        '  <MenuPreview',
        '    isStatic',
        '    title="Report actions"',
        '  >',
        '    <DropdownMenuItem label="Download" icon="arrowDown" />',
        '    <DropdownMenuItem label="Share" icon="externalLink" />',
        '    <DropdownMenuDivider />',
        '    <DropdownMenuItem label="Delete" variant="destructive" />',
        '  </MenuPreview>',
        '</>',
      ].join('\n'),
      render: props => (
        <Open alignment="end">
          <CardHeader>
            <MoreMenu items={[]} {...props} />
          </CardHeader>
          <View>
            <MenuPreview isStatic title={props.label ?? DEFAULT_LABEL}>
              {renderOptions(props.items ?? [])}
            </MenuPreview>
          </View>
        </Open>
      ),
    },
    {
      id: 'bottom-sheet',
      title: 'As a bottom sheet',
      props: {
        label: 'Message actions',
        presentation: 'bottom-sheet',
        items: [{label: 'Reply'}, {label: 'Forward'}, {label: 'Mark unread'}],
      },
      source: [
        '<MoreMenu',
        '  items={[',
        '    {label: "Reply"},',
        '    {label: "Forward"},',
        '    {label: "Mark unread"},',
        '  ]}',
        '  label="Message actions"',
        '  presentation="bottom-sheet"',
        '/>',
      ].join('\n'),
      render: props => (
        <Row>
          <MoreMenu items={[]} {...props} />
        </Row>
      ),
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'smallest', label: 'Small trigger', props: {size: 'sm'}},
    {id: 'largest', label: 'Large trigger', props: {size: 'lg'}},
    {id: 'glass', label: 'Glass surface', props: {surface: 'glass'}},
    {
      id: 'menu-title',
      label: 'Menu title (a byline above the rows)',
      props: {title: 'Alex Kim · edited 2 hours ago · version 12'},
    },
    {
      id: 'menu-title-long',
      label: 'Long menu title',
      props: {
        title:
          'Created by Alexandra Konstantinopoulou-Whitfield for the Northern Region Planning Committee · edited yesterday at 4:52 PM · version 128',
      },
    },
    {id: 'other-icon', label: 'Different icon', props: {icon: 'menu'}},
    {
      id: 'long-items',
      label: 'Long item labels and descriptions',
      props: {
        items: [
          {
            label:
              'Download the full quarterly report with every regional appendix',
            icon: 'arrowDown',
            description: 'PDF, about 48 MB, includes the raw survey tables',
          },
          {label: 'Share', icon: 'externalLink'},
          {
            label:
              'https://files.example.com/reports/quarterly/2026/regional-appendix-final.pdf',
          },
        ],
      },
    },
    {
      id: 'non-latin-items',
      label: 'Chinese and Arabic items',
      props: {
        label: '更多選項',
        items: [
          {label: '李小龍'},
          {label: 'مرحبا بالعالم'},
          {label: 'Mixed 李小龍 · مرحبا'},
        ],
      },
    },
    {id: 'many-items', label: '24 items', props: {items: MANY_ITEMS}},
    {id: 'single-item', label: 'One item', props: {items: [{label: 'Rename'}]}},
    {id: 'no-items', label: 'No items', props: {items: []}},
    {
      id: 'item-states',
      label: 'Disabled, destructive and sectioned items',
      props: {
        items: [
          {
            type: 'section',
            title: 'Edit',
            items: [{label: 'Rename'}, {label: 'Duplicate', isDisabled: true}],
          },
          {type: 'divider'},
          {label: 'Delete', variant: 'destructive'},
          {label: 'Delete forever', variant: 'destructive', isDisabled: true},
        ],
      },
    },
    {
      id: 'long-label',
      label: 'Long spoken label',
      props: {label: 'More options for the quarterly regional planning report'},
    },
    {
      id: 'disabled-large-glass',
      label: 'Disabled, large, glass',
      props: {isDisabled: true, size: 'lg', surface: 'glass'},
    },
    {
      id: 'bottom-sheet-many',
      label: 'Bottom sheet, 24 items',
      example: 'bottom-sheet',
      props: {items: MANY_ITEMS},
    },
    {
      id: 'adaptive',
      label: 'Adaptive presentation',
      example: 'bottom-sheet',
      props: {presentation: 'adaptive'},
    },
  ],
});
