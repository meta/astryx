// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {
  CommandPaletteFooter,
  type CommandPaletteFooterProps,
} from './CommandPaletteFooter';
import {COMMAND_PALETTE_FOOTER_CONTRACT} from './CommandPaletteFooter.contract';

// The manifest seeds nothing. The default guidance is the hardware-keyboard key hints, which the touch form hides, so
// the default example passes words and the second example shows (and states) that the default draws nothing on touch.
export const examples = defineExamples<CommandPaletteFooterProps>({
  name: 'CommandPaletteFooter',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The default key hints (arrows, Enter, Escape) are drawn only when React Native reports a hardware keyboard; React Native 0.88 core reports none, so a footer without children draws nothing on a device.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Custom footer',
      description: 'Children replace the default guidance and always show.',
      props: {
        ...seed<CommandPaletteFooterProps>(
          'CommandPaletteFooter',
          COMMAND_PALETTE_FOOTER_CONTRACT,
        ),
        children: '6 commands',
      },
      render: props => <CommandPaletteFooter {...props} />,
    },
    {
      id: 'touch-form',
      title: 'Default guidance on touch',
      description:
        'No children: the key hints are for a hardware keyboard, so nothing is drawn on a touch screen.',
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <CommandPaletteFooter />',
        '  <Text type="supporting" color="secondary">',
        '    The key hints above are hidden on touch.',
        '  </Text>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          <CommandPaletteFooter {...props} />
          <Text type="supporting" color="secondary">
            The key hints above are hidden on touch.
          </Text>
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'long-words',
      label: 'Long words, wraps',
      props: {
        children:
          'Showing 6 commands from this workspace and 214 from the workspaces you follow; recent commands come first.',
      },
    },
    {
      id: 'long-word',
      label: 'A long unbroken word',
      props: {
        children: 'https://example.com/workspaces/finance-europe/commands',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {children: '6 个命令 · ٦ أوامر'},
    },
    {id: 'short', label: 'One character', props: {children: '·'}},
    {
      id: 'composed',
      label: 'Composed content',
      render: props => (
        <CommandPaletteFooter {...props}>
          <Text type="supporting" color="secondary">
            6 commands · updated just now
          </Text>
        </CommandPaletteFooter>
      ),
    },
  ],
});
