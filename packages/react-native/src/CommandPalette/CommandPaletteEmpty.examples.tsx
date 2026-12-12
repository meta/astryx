// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {
  CommandPaletteEmpty,
  type CommandPaletteEmptyProps,
} from './CommandPaletteEmpty';
import {COMMAND_PALETTE_EMPTY_CONTRACT} from './CommandPaletteEmpty.contract';

export const examples = defineExamples<CommandPaletteEmptyProps>({
  name: 'CommandPaletteEmpty',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'iOS has no live regions: a standalone empty state announces a change of its words once (never the words it mounts with); inside a CommandPalette the palette announces each search’s outcome instead. What VoiceOver or TalkBack read is not measured.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'No results',
      description: 'A polite live region; words make it one text element.',
      props: {
        ...seed<CommandPaletteEmptyProps>(
          'CommandPaletteEmpty',
          COMMAND_PALETTE_EMPTY_CONTRACT,
        ),
      },
      render: props => (
        <CommandPaletteEmpty {...props}>
          {props.children ?? 'No results found. Try a different search.'}
        </CommandPaletteEmpty>
      ),
    },
    {
      id: 'content',
      title: 'Custom content',
      description: 'Any content: a title and a suggestion.',
      props: {},
      source: [
        '<CommandPaletteEmpty>',
        '  <VStack gap={1}>',
        '    <Text weight="semibold" justify="center">',
        '      Nothing matches',
        '    </Text>',
        '    <Text',
        '      type="supporting"',
        '      color="secondary"',
        '      justify="center"',
        '    >',
        '      Try a shorter word',
        '    </Text>',
        '  </VStack>',
        '</CommandPaletteEmpty>',
      ].join('\n'),
      render: props => (
        <CommandPaletteEmpty {...props}>
          <VStack gap={1}>
            <Text weight="semibold" justify="center">
              Nothing matches
            </Text>
            <Text type="supporting" color="secondary" justify="center">
              Try a shorter word
            </Text>
          </VStack>
        </CommandPaletteEmpty>
      ),
    },
  ],
  stories: [
    {
      id: 'long-words',
      label: 'Long words, wraps',
      props: {
        children:
          'No commands, files or teammates match “quarterly revenue by region”. Check the spelling, or search in another workspace you belong to.',
      },
    },
    {
      id: 'long-word',
      label: 'A long unbroken query',
      props: {
        children:
          'No results for “https://example.com/workspaces/finance-europe/reports/2026-q3/revenue.json”',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {children: '未找到结果 · لا توجد نتائج'},
    },
    {id: 'short', label: 'One word', props: {children: 'Nothing'}},
    {id: 'empty', label: 'Empty words', props: {children: ''}},
    {
      id: 'content-long',
      label: 'Custom content, long words',
      render: props => (
        <CommandPaletteEmpty {...props}>
          <VStack gap={1}>
            <Text weight="semibold" justify="center">
              Nothing matches “quarterly revenue by region and customer segment”
            </Text>
            <Text type="supporting" color="secondary" justify="center">
              Try a shorter word, check the spelling, or search in another
              workspace you belong to.
            </Text>
          </VStack>
        </CommandPaletteEmpty>
      ),
    },
  ],
});
