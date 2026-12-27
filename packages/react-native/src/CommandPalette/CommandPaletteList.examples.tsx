// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {CommandPaletteEmpty} from './CommandPaletteEmpty';
import {CommandPaletteGroup} from './CommandPaletteGroup';
import {CommandPaletteItem} from './CommandPaletteItem';
import {
  CommandPaletteList,
  type CommandPaletteListProps,
} from './CommandPaletteList';
import {COMMAND_PALETTE_LIST_CONTRACT} from './CommandPaletteList.contract';

// Seeded from the manifest: three CommandPaletteItem children (built from the root barrel). In the doc site the list
// sits in the page's ScrollView, so it renders in flow; as its own scroller it is a FlatList.
export const examples = defineExamples<CommandPaletteListProps>({
  name: 'CommandPaletteList',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'React Native has no listbox role: the container is a list named by label and its rows are buttons.',
    },
    {
      kind: 'platform',
      text: 'Inside an owner’s vertical ScrollView the rows render in flow and do not window (a nested same-orientation FlatList cannot); CommandPalette’s modal panels bound the list so it windows there.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Results',
      description: 'A list of options named "Commands" by default.',
      props: {
        ...seed<CommandPaletteListProps>(
          'CommandPaletteList',
          COMMAND_PALETTE_LIST_CONTRACT,
        ),
      },
      render: props => (
        <CommandPaletteList {...props}>
          {props.children ?? (
            <CommandPaletteItem value="home">Go Home</CommandPaletteItem>
          )}
        </CommandPaletteList>
      ),
    },
    {
      id: 'groups',
      title: 'Groups and an empty state',
      description:
        'Groups and items as children; the empty state is plain content.',
      props: {label: 'Files'},
      source: [
        '<CommandPaletteList',
        '  label="Files"',
        '>',
        '  <CommandPaletteGroup heading="Recent">',
        '    <CommandPaletteItem value="report">',
        '      Quarterly report',
        '    </CommandPaletteItem>',
        '    <CommandPaletteItem value="notes">',
        '      Meeting notes',
        '    </CommandPaletteItem>',
        '  </CommandPaletteGroup>',
        '  <CommandPaletteGroup heading="Shared">',
        '    <CommandPaletteItem value="roadmap">',
        '      Roadmap',
        '    </CommandPaletteItem>',
        '  </CommandPaletteGroup>',
        '  <CommandPaletteEmpty>',
        '    No archived files',
        '  </CommandPaletteEmpty>',
        '</CommandPaletteList>',
      ].join('\n'),
      render: props => (
        <CommandPaletteList {...props}>
          <CommandPaletteGroup heading="Recent">
            <CommandPaletteItem value="report">
              Quarterly report
            </CommandPaletteItem>
            <CommandPaletteItem value="notes">Meeting notes</CommandPaletteItem>
          </CommandPaletteGroup>
          <CommandPaletteGroup heading="Shared">
            <CommandPaletteItem value="roadmap">Roadmap</CommandPaletteItem>
          </CommandPaletteGroup>
          <CommandPaletteEmpty>No archived files</CommandPaletteEmpty>
        </CommandPaletteList>
      ),
    },
  ],
  stories: [
    {
      id: 'long-label',
      label: 'Long list name',
      props: {label: 'Commands, files and teammates in the Finance workspace'},
    },
    {
      id: 'one-item',
      label: 'One item',
      props: {
        children: <CommandPaletteItem value="home">Go Home</CommandPaletteItem>,
      },
    },
    {
      id: 'empty',
      label: 'Only an empty state',
      props: {
        children: (
          <CommandPaletteEmpty>
            No results found. Try a different search.
          </CommandPaletteEmpty>
        ),
      },
    },
    {
      id: 'many-items',
      label: 'Thirty items',
      props: {
        children: Array.from({length: 30}, (_, i) => (
          <CommandPaletteItem
            key={i}
            value={`command-${i + 1}`}>{`Command ${i + 1}`}</CommandPaletteItem>
        )),
      },
    },
    {
      id: 'many-groups',
      label: 'Ten groups',
      props: {
        children: Array.from({length: 10}, (_, g) => (
          <CommandPaletteGroup key={g} heading={`Group ${g + 1}`}>
            <CommandPaletteItem
              value={`g${g + 1}-a`}>{`Command ${g * 2 + 1}`}</CommandPaletteItem>
            <CommandPaletteItem
              value={`g${g + 1}-b`}>{`Command ${g * 2 + 2}`}</CommandPaletteItem>
          </CommandPaletteGroup>
        )),
      },
    },
    {
      id: 'long-text',
      label: 'Long headings and labels',
      props: {
        children: (
          <CommandPaletteGroup heading="Billing and invoices for the European and Middle Eastern accounts">
            <CommandPaletteItem value="export">
              Export every invoice from the last fiscal year as a single
              spreadsheet, grouped by customer and region
            </CommandPaletteItem>
            <CommandPaletteItem value="url">
              https://example.com/workspaces/finance-europe/reports/2026-q3/revenue-by-region.json
            </CommandPaletteItem>
          </CommandPaletteGroup>
        ),
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        label: '命令',
        children: (
          <CommandPaletteGroup heading="导航 · التنقل">
            <CommandPaletteItem value="zh-home">前往仪表板</CommandPaletteItem>
            <CommandPaletteItem value="ar-settings">
              فتح الإعدادات
            </CommandPaletteItem>
          </CommandPaletteGroup>
        ),
      },
    },
    {
      id: 'item-states',
      label: 'Highlighted, selected and disabled items',
      props: {
        children: [
          <CommandPaletteItem key="a" value="home" isHighlighted>
            Go Home
          </CommandPaletteItem>,
          <CommandPaletteItem key="b" value="settings" isSelected>
            Open Settings
          </CommandPaletteItem>,
          <CommandPaletteItem key="c" value="billing" isDisabled>
            Billing (admins only)
          </CommandPaletteItem>,
        ],
      },
    },
    {
      id: 'groups-long-label',
      label: 'Groups with a long list name',
      example: 'groups',
      props: {label: 'Recent and shared files in the Finance workspace'},
    },
  ],
});
