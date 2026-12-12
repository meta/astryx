// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import type {ExampleState} from '../examples/types';
import {IconButton} from '../IconButton/IconButton';
import {ProgressBar} from '../ProgressBar/ProgressBar';
import {Token} from '../Token/Token';
import {
  ChatComposerCapsule,
  type ChatComposerCapsuleProps,
} from './ChatComposerCapsule';
import {ChatComposerDrawer} from './ChatComposerDrawer';
import {ChatDictationButton} from './ChatDictationButton';

/** The + outside the field (Messages): a glass circle, named, with a hint; it stays at least the 44 pt touch target. */
const ADD_BUTTON = (
  <IconButton
    icon="plus"
    label="Add attachment"
    accessibilityHint="Opens photos and files to attach"
    surface="glass"
    variant="secondary"
    onClick={() => undefined}
  />
);

/** The capsule with its draft in the example state. */
const capsule = (
  props: Partial<ChatComposerCapsuleProps>,
  state: ExampleState<ChatComposerCapsuleProps>,
): React.JSX.Element => {
  const [value, setValue] = state.useValue('value', '');
  return (
    <ChatComposerCapsule
      leadingAccessory={ADD_BUTTON}
      placeholder="Message"
      {...props}
      value={value ?? ''}
      onChange={setValue}
      onSubmit={() => setValue('')}
    />
  );
};

export const examples = defineExamples<ChatComposerCapsuleProps>({
  name: 'ChatComposerCapsule',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Core ChatComposer has one arrangement (the input above a footer row); this is the one-row Messages arrangement of the same slots and context, so every ChatComposer prop keeps its name and meaning.',
    },
    {
      kind: 'missing',
      text: 'No glass on the field: fill, elevation and focus are ChatComposer’s on Android and iOS alike (a translucent field would need Reduce Transparency’s solid fallback).',
    },
    {
      kind: 'missing',
      text: 'No focus ring: React Native does not tell keyboard focus from touch focus, so the field shows no focus look on any focus (as Messages): no outline, no raise. Carries the default input’s gaps (no trigger menus, inline tokens, history recall or file intake).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'One-row capsule',
      description:
        'Messages’ shape: the + outside the field, send inside it; the field grows into a rounded rectangle with its lines.',
      props: {placeholder: 'Message'},
      source: [
        '<ChatComposerCapsule',
        '  leadingAccessory={',
        '    <IconButton',
        '      icon="plus"',
        '      label="Add attachment"',
        '      accessibilityHint="Opens photos and files to attach"',
        '      surface="glass"',
        '      variant="secondary"',
        '      onClick={() => …}',
        '    />',
        '  }',
        '  placeholder="Message"',
        '  value=""',
        '  onChange={setValue}',
        '  onSubmit={() => …}',
        '/>',
      ].join('\n'),
      render: capsule,
    },
    {
      id: 'full',
      title: 'Drawer, header and dictation',
      description:
        'The same slots as ChatComposer: the drawer and header row stack inside the field above its row; send actions trail inside it.',
      props: {},
      source: [
        '<ChatComposerCapsule',
        '  leadingAccessory={<IconButton icon="plus" label="Add attachment" … />}',
        '  onSubmit={() => …}',
        '  drawer={',
        '    <ChatComposerDrawer count={2} label="Attachments">',
        '      <Token label="design-spec.pdf" onRemove={() => …} />',
        '      <Token label="screenshot.png" onRemove={() => …} />',
        '    </ChatComposerDrawer>',
        '  }',
        '  headerContext={<ProgressBar label="Context used" value={40} isLabelHidden />}',
        '  sendActions={<ChatDictationButton size="sm" />}',
        '/>',
      ].join('\n'),
      render: props => (
        <ChatComposerCapsule
          {...props}
          leadingAccessory={ADD_BUTTON}
          onSubmit={() => undefined}
          drawer={
            <ChatComposerDrawer count={2} label="Attachments">
              <Token label="design-spec.pdf" onRemove={() => undefined} />
              <Token label="screenshot.png" onRemove={() => undefined} />
            </ChatComposerDrawer>
          }
          headerContext={
            <ProgressBar label="Context used" value={40} isLabelHidden />
          }
          sendActions={
            <ChatDictationButton isHiddenWhenUnsupported={false} size="sm" />
          }
        />
      ),
    },
  ],
  stories: [
    {
      id: 'multi-line',
      label: 'Draft of many lines',
      example: 'default',
      props: {
        value: 'Agenda:\n1. Launch date\n2. Open bugs\n3. Accessibility review',
      },
      render: capsule,
    },
    {
      id: 'flat',
      label: 'Flat with a border',
      example: 'default',
      props: {elevation: 'none'},
      render: capsule,
    },
    {
      id: 'compact',
      label: 'Compact',
      example: 'default',
      props: {density: 'compact'},
      render: capsule,
    },
    {
      id: 'disabled',
      label: 'Disabled',
      example: 'default',
      props: {isDisabled: true},
      render: capsule,
    },
    {
      id: 'stop',
      label: 'Stop button shown',
      example: 'default',
      props: {isStopShown: true},
      render: capsule,
    },
    {
      id: 'error',
      label: 'With an error',
      example: 'default',
      props: {
        status: {
          type: 'error',
          message: 'The message could not be sent. Try again.',
        },
      },
      render: capsule,
    },
  ],
});
