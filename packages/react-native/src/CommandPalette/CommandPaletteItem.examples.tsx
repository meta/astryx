// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Kbd} from '../Kbd/Kbd';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {
  CommandPaletteItem,
  type CommandPaletteItemProps,
} from './CommandPaletteItem';
import {COMMAND_PALETTE_ITEM_CONTRACT} from './CommandPaletteItem.contract';

export const examples = defineExamples<CommandPaletteItemProps>({
  name: 'CommandPaletteItem',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'React Native has no option role: the row is a button with the selected state (picker mode); isHighlighted is a fill only and is not announced (no aria-activedescendant).',
    },
    {
      kind: 'platform',
      text: 'Standalone items expose only their explicit visual state and pointer activation (core); the palette’s keyboard model needs a CommandPalette.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Result row',
      description:
        'One option: a tap reports onSelect(value). Inside a CommandPalette the palette also reports and closes.',
      props: {
        ...seed<CommandPaletteItemProps>(
          'CommandPaletteItem',
          COMMAND_PALETTE_ITEM_CONTRACT,
        ),
      },
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <CommandPaletteItem value="go-home">',
        '    Go to Dashboard',
        '  </CommandPaletteItem>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={1}>
          <CommandPaletteItem {...props} value={props.value ?? 'go-home'}>
            {props.children ?? 'Go to Dashboard'}
          </CommandPaletteItem>
        </VStack>
      ),
    },
    {
      id: 'rich-content',
      title: 'Label, description and shortcut',
      description:
        'Non-interactive content only: the row is the one press target and reads its words as its name.',
      props: {value: 'new-file'},
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <CommandPaletteItem value="new-file">',
        '    <Text>Create File</Text>',
        '    <Text type="supporting" color="secondary">',
        '      A blank document',
        '    </Text>',
        '  </CommandPaletteItem>',
        '  <CommandPaletteItem value="search-files">',
        '    <Text>Search Files</Text>',
        '    <Kbd keys="mod+p" />',
        '  </CommandPaletteItem>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={1}>
          <CommandPaletteItem {...props} value={props.value ?? 'new-file'}>
            <Text>Create File</Text>
            <Text type="supporting" color="secondary">
              A blank document
            </Text>
          </CommandPaletteItem>
          <CommandPaletteItem value="search-files">
            <Text>Search Files</Text>
            <Kbd keys="mod+p" />
          </CommandPaletteItem>
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'highlighted', label: 'Highlighted', props: {isHighlighted: true}},
    {id: 'selected', label: 'Selected', props: {isSelected: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'highlighted-selected',
      label: 'Highlighted and selected',
      props: {isHighlighted: true, isSelected: true},
    },
    {
      id: 'disabled-selected',
      label: 'Disabled and selected',
      props: {isDisabled: true, isSelected: true},
    },
    {
      id: 'disabled-highlighted',
      label: 'Disabled and highlighted',
      props: {isDisabled: true, isHighlighted: true},
    },
    {
      id: 'long-label',
      label: 'Long label, wraps',
      props: {
        children:
          'Export every invoice from the last fiscal year as a single spreadsheet, grouped by customer and region',
      },
    },
    {
      id: 'long-word',
      label: 'A long unbroken URL',
      props: {
        children:
          'https://example.com/workspaces/finance-europe/reports/2026-q3/revenue-by-region.json',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {children: '前往仪表板 · الذهاب إلى لوحة التحكم'},
    },
    {id: 'one-character', label: 'One character', props: {children: '?'}},
    {
      id: 'rich-highlighted',
      label: 'Label, description and shortcut, highlighted',
      example: 'rich-content',
      props: {isHighlighted: true},
    },
    {
      id: 'rich-selected',
      label: 'Label, description and shortcut, selected',
      example: 'rich-content',
      props: {isSelected: true},
    },
    {
      id: 'rich-disabled',
      label: 'Label, description and shortcut, disabled',
      example: 'rich-content',
      props: {isDisabled: true},
    },
    {
      id: 'rich-long',
      label: 'Long label and description with a shortcut',
      render: props => (
        <VStack gap={1}>
          <CommandPaletteItem {...props} value="export">
            <Text>
              Export every invoice from the last fiscal year as one spreadsheet
            </Text>
            <Text type="supporting" color="secondary">
              Grouped by customer and region; large exports are emailed to you
              when they are ready.
            </Text>
            <Kbd keys="mod+shift+e" />
          </CommandPaletteItem>
        </VStack>
      ),
    },
  ],
});
