// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {StackItem} from '../Stack/StackItem';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Kbd, type KbdProps} from './Kbd';
import {KBD_CONTRACT} from './Kbd.contract';

const SHORTCUTS = [
  {action: 'Search', keys: 'mod+k'},
  {action: 'New message', keys: 'mod+shift+n'},
  {action: 'Send', keys: 'mod+enter'},
  {action: 'Close panel', keys: 'esc'},
  {action: 'Previous result', keys: 'shift+up'},
] as const;

const NON_LATIN_SHORTCUTS = [
  {action: '搜索', keys: 'mod+k'},
  {action: 'إرسال', keys: 'mod+enter'},
  {action: 'Закрыть', keys: 'esc'},
] as const;

export const examples = defineExamples<KbdProps>({
  name: 'Kbd',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Keyboard shortcut',
      description:
        'Display-only: shown for a hardware keyboard; mod is ⌘ on iOS and Ctrl on Android.',
      props: {...seed<KbdProps>('Kbd', KBD_CONTRACT), keys: 'mod+k'},
      render: props => <Kbd {...props} keys={props.keys ?? 'mod+k'} />,
    },
    {
      id: 'help-list',
      title: 'Shortcuts beside their actions',
      description:
        'Shortcuts supplement visible controls; they are never the only way to an action.',
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="fill"><Text>Search</Text></StackItem>',
        '    <Kbd keys="mod+k" />',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="fill">',
        '      <Text>New message</Text>',
        '    </StackItem>',
        '    <Kbd keys="mod+shift+n" />',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="fill"><Text>Send</Text></StackItem>',
        '    <Kbd keys="mod+enter" />',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="fill">',
        '      <Text>Close panel</Text>',
        '    </StackItem>',
        '    <Kbd keys="esc" />',
        '  </HStack>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="fill">',
        '      <Text>Previous result</Text>',
        '    </StackItem>',
        '    <Kbd keys="shift+up" />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          {SHORTCUTS.map(row => (
            <HStack key={row.keys} gap={2} vAlign="center">
              <StackItem size="fill">
                <Text>{row.action}</Text>
              </StackItem>
              <Kbd {...props} keys={row.keys} />
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'special-keys',
      label: 'Special keys',
      props: {keys: 'ctrl+alt+backspace'},
    },
    {id: 'single-key', label: 'One key', props: {keys: 'esc'}},
    {id: 'plus', label: 'Plus key', props: {keys: 'mod+plus'}},
    {id: 'no-keys', label: 'No keys (empty string)', props: {keys: ''}},
    {
      id: 'every-modifier',
      label: 'Every modifier at once',
      props: {keys: 'mod+ctrl+alt+shift+k'},
    },
    {id: 'letter-only', label: 'One letter', props: {keys: 'k'}},
    {id: 'function-key', label: 'Function key', props: {keys: 'shift+f12'}},
    {
      id: 'long-key-name',
      label: 'Long key name',
      props: {keys: 'mod+printscreen'},
    },
    {
      id: 'unbroken-unknown',
      label: 'Very long unknown key name',
      props: {keys: 'mod+mediaplaypausetogglebutton'},
    },
    {id: 'non-latin-key', label: 'Non-Latin key', props: {keys: 'mod+ж'}},
    {id: 'cjk-key', label: 'CJK key', props: {keys: 'alt+中'}},
    {
      id: 'arrows',
      label: 'Five keys in one shortcut',
      props: {keys: 'shift+up+down+left+right'},
    },
    {id: 'doubled-plus', label: 'Stray plus signs', props: {keys: 'mod++k+'}},
    {
      id: 'many-keys',
      label: 'Ten keys, wrapping',
      props: {keys: 'mod+shift+alt+ctrl+tab+enter+backspace+esc+space+k'},
    },
    {
      id: 'help-list-long',
      label: 'Long action beside a long shortcut',
      example: 'help-list',
      render: props => (
        <HStack gap={2} vAlign="center">
          <StackItem size="fill">
            <Text>
              Move the selected conversation to the archive and open the next
              unread one
            </Text>
          </StackItem>
          <Kbd {...props} keys="mod+shift+alt+backspace" />
        </HStack>
      ),
    },
    {
      id: 'help-list-non-latin',
      label: 'Non-Latin actions',
      example: 'help-list',
      render: props => (
        <VStack gap={2}>
          {NON_LATIN_SHORTCUTS.map(row => (
            <HStack key={row.keys} gap={2} vAlign="center">
              <StackItem size="fill">
                <Text>{row.action}</Text>
              </StackItem>
              <Kbd {...props} keys={row.keys} />
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
});
