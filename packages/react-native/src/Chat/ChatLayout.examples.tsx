// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {EmptyState} from '../EmptyState/EmptyState';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {IconButton} from '../IconButton/IconButton';
import {ChatComposer} from './ChatComposer';
import {ChatComposerCapsule} from './ChatComposerCapsule';
import {ChatLayout, type ChatLayoutProps} from './ChatLayout';
import {ChatLayoutScrollButton} from './ChatLayoutScrollButton';
import {CHAT_LAYOUT_CONTRACT} from './ChatLayout.contract';
import {ChatMessage} from './ChatMessage';
import {ChatMessageBubble} from './ChatMessageBubble';
import {ChatMessageList} from './ChatMessageList';
import {useChatExampleStageStyles} from './ChatMessageList.styles';

interface Line {
  readonly id: string;
  readonly sender: 'user' | 'assistant';
  readonly text: string;
}

const TOPICS = [
  'the theme tokens',
  'the icon set',
  'the date picker',
  'the toast timing',
  'the list spacing',
  'the sheet stops',
  'the tab bar',
];

const HISTORY: Line[] = Array.from({length: 14}, (_, i) => {
  const topic = TOPICS[Math.floor(i / 2)]!;
  return {
    id: `h${i}`,
    sender: i % 2 === 0 ? 'user' : 'assistant',
    text:
      i % 2 === 0
        ? `Question ${i / 2 + 1}: what changed in ${topic}?`
        : `${topic.charAt(0).toUpperCase()}${topic.slice(1)} moved to shared values and **two flaky tests were fixed**.`,
  };
});

function Chat(
  props: Partial<ChatLayoutProps> & {initial: Line[]},
): React.JSX.Element {
  const s = useChatExampleStageStyles();
  const {initial, ...layout} = props;
  const [lines, setLines] = React.useState<Line[]>(initial);
  const [isStopShown, setStop] = React.useState(false);
  const send = (text: string) => {
    setLines(previous => [
      ...previous,
      {id: `u${previous.length}`, sender: 'user', text},
      {
        id: `a${previous.length}`,
        sender: 'assistant',
        text: `You said: “${text}”.`,
      },
    ]);
    setStop(true);
  };
  return (
    <View style={s.tall}>
      <ChatLayout
        {...layout}
        composer={
          layout.composer ?? (
            <ChatComposer
              onSubmit={send}
              isStopShown={isStopShown}
              onStop={() => setStop(false)}
              placeholder="Message the assistant"
            />
          )
        }>
        {lines.length === 0 ? null : (
          <ChatMessageList>
            {lines.map(line => (
              <ChatMessage key={line.id} sender={line.sender}>
                <ChatMessageBubble>{line.text}</ChatMessageBubble>
              </ChatMessage>
            ))}
          </ChatMessageList>
        )}
      </ChatLayout>
    </View>
  );
}

export const examples = defineExamples<ChatLayoutProps>({
  name: 'ChatLayout',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'No frosted-glass dock: React Native core has no blur view, so the dock is an opaque body-colour surface.',
    },
    {
      kind: 'missing',
      text: 'scrollRef is web-only: the ChatMessageList FlatList is always the scroll container (core can delegate scrolling to a parent or the document).',
    },
    {
      kind: 'missing',
      text: 'The dock follows the keyboard by its overlap from RN Keyboard events, without matching the keyboard’s animation curve.',
    },
  ],
  nativeAdditions: ['keyboard dock'],
  platforms: ['ios', 'android'],
  grid: ['density'],
  examples: [
    {
      id: 'default',
      title: 'Full chat screen',
      description:
        'Scroll up to see the scroll-to-latest button; send a message to see it expand to “New messages” while you are away.',
      props: {...seed<ChatLayoutProps>('ChatLayout', CHAT_LAYOUT_CONTRACT)},
      source: [
        '<ChatLayout',
        '  composer={',
        '    <ChatComposer',
        '      onSubmit={send}',
        '      isStopShown={false}',
        '      onStop={() => …}',
        '      placeholder="Message the assistant"',
        '    />',
        '  }',
        '>',
        '  <ChatMessageList>',
        '    <ChatMessage sender="user">',
        '      <ChatMessageBubble>',
        '        Question 1: what changed in the theme tokens?',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    <ChatMessage sender="assistant">',
        '      <ChatMessageBubble>',
        '        The theme tokens moved to shared values and **two flaky tests were fixed**.',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    <ChatMessage sender="user">',
        '      <ChatMessageBubble>',
        '        Question 2: what changed in the icon set?',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    {/* …and 11 more ChatMessage like these */}',
        '  </ChatMessageList>',
        '</ChatLayout>',
      ].join('\n'),
      render: props => <Chat {...props} initial={HISTORY} />,
    },
    {
      id: 'empty',
      title: 'New conversation',
      props: {},
      source: [
        '<ChatLayout',
        '  emptyState={',
        '    <EmptyState',
        '      title="How can I help?"',
        '      description="Ask about your builds, tests or releases."',
        '    />',
        '  }',
        '  composer={',
        '    <ChatComposer',
        '      onSubmit={send}',
        '      isStopShown={false}',
        '      onStop={() => …}',
        '      placeholder="Message the assistant"',
        '    />',
        '  }',
        '>',
        '  {null}',
        '</ChatLayout>',
      ].join('\n'),
      render: props => (
        <Chat
          {...props}
          initial={[]}
          emptyState={
            <EmptyState
              title="How can I help?"
              description="Ask about your builds, tests or releases."
            />
          }
        />
      ),
    },
    {
      id: 'no-scroll-button',
      title: 'Without the scroll button',
      description: 'scrollButton={null} hides the default button.',
      props: {scrollButton: null},
      source: [
        '<ChatLayout',
        '  scrollButton={null}',
        '  composer={',
        '    <ChatComposer',
        '      onSubmit={send}',
        '      isStopShown={false}',
        '      onStop={() => …}',
        '      placeholder="Message the assistant"',
        '    />',
        '  }',
        '>',
        '  <ChatMessageList>',
        '    <ChatMessage sender="user">',
        '      <ChatMessageBubble>',
        '        Question 1: what changed in the theme tokens?',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    <ChatMessage sender="assistant">',
        '      <ChatMessageBubble>',
        '        The theme tokens moved to shared values and **two flaky tests were fixed**.',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    <ChatMessage sender="user">',
        '      <ChatMessageBubble>',
        '        Question 2: what changed in the icon set?',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    {/* …and 11 more ChatMessage like these */}',
        '  </ChatMessageList>',
        '</ChatLayout>',
      ].join('\n'),
      render: props => <Chat {...props} initial={HISTORY} />,
    },
    {
      id: 'capsule-composer',
      title: 'Messages-style composer',
      description:
        'A one-row capsule composer with the + outside it, docked 16 pt from the sides.',
      props: {dockInset: 16},
      source: [
        '<ChatLayout',
        '  dockInset={16}',
        '  composer={',
        '    <ChatComposerCapsule',
        '      onSubmit={() => …}',
        '      placeholder="Message"',
        '      leadingAccessory={',
        '        <IconButton',
        '          icon="plus"',
        '          label="Add attachment"',
        '          accessibilityHint="Opens photos and files to attach"',
        '          surface="glass"',
        '          variant="secondary"',
        '          onClick={() => …}',
        '        />',
        '      }',
        '    />',
        '  }',
        '>',
        '  <ChatMessageList>',
        '    <ChatMessage sender="user">',
        '      <ChatMessageBubble>',
        '        Question 1: what changed in the theme tokens?',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    <ChatMessage sender="assistant">',
        '      <ChatMessageBubble>',
        '        The theme tokens moved to shared values and **two flaky tests were fixed**.',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    <ChatMessage sender="user">',
        '      <ChatMessageBubble>',
        '        Question 2: what changed in the icon set?',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    {/* …and 11 more ChatMessage like these */}',
        '  </ChatMessageList>',
        '</ChatLayout>',
      ].join('\n'),
      render: props => (
        <Chat
          {...props}
          initial={HISTORY}
          composer={
            <ChatComposerCapsule
              onSubmit={() => undefined}
              placeholder="Message"
              leadingAccessory={
                <IconButton
                  icon="plus"
                  label="Add attachment"
                  accessibilityHint="Opens photos and files to attach"
                  surface="glass"
                  variant="secondary"
                  onClick={() => undefined}
                />
              }
            />
          }
        />
      ),
    },
  ],
  stories: [
    {
      id: 'one-message',
      label: 'One message',
      render: props => (
        <Chat {...props} initial={[{id: 'one', sender: 'user', text: 'Hi'}]} />
      ),
    },
    {
      id: 'long-messages',
      label: 'Very long messages',
      render: props => (
        <Chat
          {...props}
          initial={[
            {
              id: 'l1',
              sender: 'user',
              text: 'Can you compare the two design specs I attached, list every component that changed between them, and suggest which changes need an accessibility review before we ship the next release to everyone on the team?',
            },
            {
              id: 'l2',
              sender: 'assistant',
              text: 'Here is the log: https://ci.example.com/builds/2026-11-07/sample-app/storybook-edge-cases/attempt-3/logs/full-output.txt',
            },
            {
              id: 'l3',
              sender: 'assistant',
              text: Array.from(
                {length: 12},
                (_, index) =>
                  `${index + 1}. Component ${index + 1} changed its padding and colour tokens.`,
              ).join('\n'),
            },
          ]}
        />
      ),
    },
    {
      id: 'two-hundred-messages',
      label: 'Two hundred messages',
      render: props => (
        <Chat
          {...props}
          initial={Array.from({length: 200}, (_, index) => ({
            id: `m${index}`,
            sender:
              index % 2 === 0 ? ('user' as const) : ('assistant' as const),
            text: `Message ${index + 1}`,
          }))}
        />
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      render: props => (
        <Chat
          {...props}
          initial={[
            {id: 'n1', sender: 'user', text: '这次构建改了什么？'},
            {
              id: 'n2',
              sender: 'assistant',
              text: 'مرحبا بالعالم — تم نقل رموز السمة وإصلاح اختبارين.',
            },
            {id: 'n3', sender: 'user', text: '李小龍'},
          ]}
        />
      ),
    },
    {
      id: 'empty-no-empty-state',
      label: 'New conversation with no empty state',
      render: props => <Chat {...props} initial={[]} />,
    },
    {
      id: 'custom-scroll-button',
      label: 'Custom scroll button',
      props: {
        scrollButton: (
          <ChatLayoutScrollButton
            isVisible
            label="Jump to latest"
            onClick={() => undefined}
          />
        ),
      },
    },
    {
      id: 'disabled-composer',
      label: 'Composer disabled with an error',
      props: {
        composer: (
          <ChatComposer
            onSubmit={() => undefined}
            isDisabled
            status={{
              type: 'error',
              message: 'You are offline. Messages send when you reconnect.',
            }}
            placeholder="Message the assistant"
          />
        ),
      },
    },
  ],
});
