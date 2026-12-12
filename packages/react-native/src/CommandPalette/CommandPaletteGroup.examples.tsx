// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  CommandPaletteGroup,
  type CommandPaletteGroupProps,
} from './CommandPaletteGroup';
import {COMMAND_PALETTE_GROUP_CONTRACT} from './CommandPaletteGroup.contract';
import {CommandPaletteItem} from './CommandPaletteItem';

// Seeded from the manifest: the heading and three CommandPaletteItem children (built from the root barrel).
export const examples = defineExamples<CommandPaletteGroupProps>({
  name: 'CommandPaletteGroup',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'The group is not named by its heading (React Native has no aria-labelledby): the heading is a header element read before the items.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Grouped results',
      description:
        'A visible heading above its items; each item stays its own element.',
      props: {
        ...seed<CommandPaletteGroupProps>(
          'CommandPaletteGroup',
          COMMAND_PALETTE_GROUP_CONTRACT,
        ),
      },
      render: props => (
        <CommandPaletteGroup {...props} heading={props.heading ?? 'Navigation'}>
          {props.children ?? (
            <CommandPaletteItem value="home">Go Home</CommandPaletteItem>
          )}
        </CommandPaletteGroup>
      ),
    },
  ],
  stories: [
    {
      id: 'long-heading',
      label: 'Long heading, wraps',
      props: {
        heading:
          'Navigation shortcuts for every project, dashboard and report in the Finance workspace',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        heading: '导航 · التنقل',
        children: [
          <CommandPaletteItem key="zh" value="zh-home">
            前往仪表板
          </CommandPaletteItem>,
          <CommandPaletteItem key="ar" value="ar-settings">
            فتح الإعدادات
          </CommandPaletteItem>,
        ],
      },
    },
    {
      id: 'one-item',
      label: 'One item',
      props: {
        children: <CommandPaletteItem value="home">Go Home</CommandPaletteItem>,
      },
    },
    {id: 'empty-heading', label: 'Empty heading', props: {heading: ''}},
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
      id: 'long-items',
      label: 'Long item labels',
      props: {
        children: [
          <CommandPaletteItem key="a" value="export">
            Export every invoice from the last fiscal year as a single
            spreadsheet, grouped by customer and region
          </CommandPaletteItem>,
          <CommandPaletteItem key="b" value="url">
            https://example.com/workspaces/finance-europe/reports/2026-q3/revenue-by-region.json
          </CommandPaletteItem>,
        ],
      },
    },
    {
      id: 'many-items',
      label: 'Twenty-five items',
      props: {
        children: Array.from({length: 25}, (_, i) => (
          <CommandPaletteItem
            key={i}
            value={`command-${i + 1}`}>{`Command ${i + 1}`}</CommandPaletteItem>
        )),
      },
    },
  ],
});
