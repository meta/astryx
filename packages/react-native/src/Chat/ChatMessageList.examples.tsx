// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {EmptyState} from '../EmptyState/EmptyState';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ChatMessage} from './ChatMessage';
import {ChatMessageBubble} from './ChatMessageBubble';
import {ChatMessageList, type ChatMessageListProps} from './ChatMessageList';
import {CHAT_MESSAGE_LIST_CONTRACT} from './ChatMessageList.contract';
import {useChatExampleStageStyles} from './ChatMessageList.styles';
import {ChatSystemMessage} from './ChatSystemMessage';
import {ChatToolCalls} from './ChatToolCalls';

function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useChatExampleStageStyles();
  return <View style={s.stage}>{children}</View>;
}

const REPLY =
  'Here is the plan:\n\n1. Read the failing test.\n2. Fix the theme lookup.\n3. Re-run the suite.\n\nI will start with **step 1**.';

function Streaming(props: Partial<ChatMessageListProps>): React.JSX.Element {
  const [length, setLength] = React.useState(REPLY.length);
  const [isStreaming, setStreaming] = React.useState(
    props.isStreaming ?? false,
  );
  React.useEffect(() => {
    if (!isStreaming || length >= REPLY.length) {
      return undefined;
    }
    const id = setTimeout(
      () => setLength(n => Math.min(REPLY.length, n + 6)),
      60,
    );
    return () => clearTimeout(id);
  }, [isStreaming, length]);
  React.useEffect(() => {
    if (length >= REPLY.length) {
      setStreaming(false);
    }
  }, [length]);
  return (
    <View>
      <Frame>
        <ChatMessageList {...props} isStreaming={isStreaming}>
          <ChatMessage key="q" sender="user">
            <ChatMessageBubble>Why is the nightly build red?</ChatMessageBubble>
          </ChatMessage>
          <ChatMessage key="a" sender="assistant">
            <ChatMessageBubble>{REPLY.slice(0, length)}</ChatMessageBubble>
          </ChatMessage>
        </ChatMessageList>
      </Frame>
      <Button
        label="Stream the reply again"
        variant="secondary"
        onClick={() => {
          setLength(0);
          setStreaming(true);
        }}
      />
    </View>
  );
}

function Older({
  recent = 12,
  ...props
}: Partial<ChatMessageListProps> & {recent?: number}): React.JSX.Element {
  const [older, setOlder] = React.useState(0);
  const load = React.useCallback(
    () =>
      new Promise<void>(resolve => {
        setTimeout(() => {
          setOlder(n => n + 3);
          resolve();
        }, 600);
      }),
    [],
  );
  return (
    <Frame>
      <ChatMessageList {...props} scrollToTopAction={load}>
        {Array.from({length: older}, (_, i) => (
          <ChatMessage
            key={`old-${older - i}`}
            sender={i % 2 === 0 ? 'user' : 'assistant'}>
            <ChatMessageBubble>{`Earlier message ${older - i}`}</ChatMessageBubble>
          </ChatMessage>
        ))}
        {Array.from({length: recent}, (_, i) => (
          <ChatMessage
            key={`m-${i}`}
            sender={i % 2 === 0 ? 'user' : 'assistant'}>
            <ChatMessageBubble>{`Message ${i + 1}: scroll to the top to load older messages.`}</ChatMessageBubble>
          </ChatMessage>
        ))}
      </ChatMessageList>
    </Frame>
  );
}

/** Rows for the Storybook's edge cases (keyed: the list keys its cells by React key). */
function rows(texts: ReadonlyArray<string>): React.ReactElement[] {
  return texts.map((text, index) => (
    <ChatMessage
      key={`r${index}`}
      sender={index % 2 === 0 ? 'user' : 'assistant'}>
      <ChatMessageBubble>{text}</ChatMessageBubble>
    </ChatMessage>
  ));
}

export const examples = defineExamples<ChatMessageListProps>({
  name: 'ChatMessageList',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'No log role or polite live region: React Native has neither for a list, so most new messages are not announced; isStreaming sets busy on the list frame (what VoiceOver/TalkBack do with it is not measured).',
    },
    {
      kind: 'platform',
      text: 'Finished replies are announced by the list itself (announceOnComplete): once when isStreaming ends, or when an assistant message arrives complete; the words default to the newest message’s text when its props spell it out. Not heard on a device.',
    },
    {
      kind: 'missing',
      text: 'scrollToTopAction fires from the FlatList’s start-reached callback, which also fires when a short list already shows its top (once the mount settled); core waits for a scroll to the top.',
    },
    {
      kind: 'platform',
      text: 'The list is not inverted: rows read oldest → newest in document order, and the list scrolls itself to the end on mount, on an append while at the latest, on a stream step and when the frame under it changes. Whether a device reaches the end without a visible jump, and the screen-reader order, are not measured here.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Short conversation, resting at the bottom',
      props: {
        ...seed<ChatMessageListProps>(
          'ChatMessageList',
          CHAT_MESSAGE_LIST_CONTRACT,
        ),
      },
      render: props => (
        <Frame>
          <ChatMessageList {...props}>{props.children}</ChatMessageList>
        </Frame>
      ),
    },
    {
      id: 'streaming',
      title: 'Streaming reply',
      description:
        'Only the newest row re-renders as text arrives; earlier rows stay mounted. Markdown fades in new blocks.',
      props: {},
      source: [
        '<>',
        '  <ChatMessageList',
        '    isStreaming={false}',
        '  >',
        '    <ChatMessage sender="user">',
        '      <ChatMessageBubble>',
        '        Why is the nightly build red?',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    <ChatMessage sender="assistant">',
        '      <ChatMessageBubble>',
        '        {"Here is the plan:\\n\\n1. Read the failing test.\\n2. Fix the theme lookup.\\n3. Re-run the suite.\\n\\nI will start with **step 1**."}',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '  </ChatMessageList>',
        '  <Button',
        '    label="Stream the reply again"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '</>',
      ].join('\n'),
      render: props => <Streaming {...props} />,
    },
    {
      id: 'announce',
      title: 'Announce the finished reply',
      description:
        'When isStreaming ends the list announces the reply once — here with words the app shapes; by default the newest message’s text.',
      props: {announceOnComplete: 'Reply finished. Here is the plan.'},
      source: [
        '<>',
        '  <ChatMessageList',
        '    announceOnComplete="Reply finished. Here is the plan."',
        '    isStreaming={false}',
        '  >',
        '    <ChatMessage sender="user">',
        '      <ChatMessageBubble>',
        '        Why is the nightly build red?',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '    <ChatMessage sender="assistant">',
        '      <ChatMessageBubble>',
        '        {"Here is the plan:\\n\\n1. Read the failing test.\\n2. Fix the theme lookup.\\n3. Re-run the suite.\\n\\nI will start with **step 1**."}',
        '      </ChatMessageBubble>',
        '    </ChatMessage>',
        '  </ChatMessageList>',
        '  <Button',
        '    label="Stream the reply again"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '</>',
      ].join('\n'),
      render: props => <Streaming {...props} />,
    },
    {
      id: 'older-messages',
      title: 'Loading older messages',
      description:
        'scrollToTopAction runs when the top is reached; a spinner shows until its promise settles.',
      props: {},
      source: [
        '<ChatMessageList',
        '  scrollToTopAction={() => …}',
        '>',
        '  <ChatMessage sender="user">',
        '    <ChatMessageBubble>',
        '      Message 1: scroll to the top to load older messages.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '  <ChatMessage sender="assistant">',
        '    <ChatMessageBubble>',
        '      Message 2: scroll to the top to load older messages.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '  <ChatMessage sender="user">',
        '    <ChatMessageBubble>',
        '      Message 3: scroll to the top to load older messages.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '  {/* …and 9 more ChatMessage like these */}',
        '</ChatMessageList>',
      ].join('\n'),
      render: props => <Older {...props} />,
    },
    {
      id: 'older-messages-short-tail',
      title: 'Loading older messages above a short thread',
      description:
        'Three recent messages rest at the bottom; the top is on screen, so reaching it loads a page above them — the rows in view keep their place.',
      props: {},
      source: [
        '<ChatMessageList',
        '  scrollToTopAction={() => …}',
        '>',
        '  <ChatMessage sender="user">',
        '    <ChatMessageBubble>',
        '      Message 1: scroll to the top to load older messages.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '  <ChatMessage sender="assistant">',
        '    <ChatMessageBubble>',
        '      Message 2: scroll to the top to load older messages.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '  <ChatMessage sender="user">',
        '    <ChatMessageBubble>',
        '      Message 3: scroll to the top to load older messages.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '</ChatMessageList>',
      ].join('\n'),
      render: props => <Older {...props} recent={3} />,
    },
    {
      id: 'mixed-rows',
      title: 'System notices and tool calls',
      props: {gap: 3},
      source: [
        '<ChatMessageList',
        '  gap={3}',
        '>',
        '  <ChatSystemMessage variant="divider">',
        '    Today',
        '  </ChatSystemMessage>',
        '  <ChatMessage sender="user">',
        '    <ChatMessageBubble>Run the tests.</ChatMessageBubble>',
        '  </ChatMessage>',
        '  <ChatMessage sender="assistant">',
        '    <ChatToolCalls',
        '      calls={[',
        '        {',
        '          name: "run_tests",',
        '          status: "complete",',
        '          target: "npm test",',
        '          duration: "3.4s",',
        '        },',
        '      ]}',
        '    />',
        '    <ChatMessageBubble>',
        '      All 212 tests pass.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '  <ChatSystemMessage>',
        '    Jordan left the conversation',
        '  </ChatSystemMessage>',
        '</ChatMessageList>',
      ].join('\n'),
      render: props => (
        <Frame>
          <ChatMessageList {...props}>
            <ChatSystemMessage key="d" variant="divider">
              Today
            </ChatSystemMessage>
            <ChatMessage key="u" sender="user">
              <ChatMessageBubble>Run the tests.</ChatMessageBubble>
            </ChatMessage>
            <ChatMessage key="a" sender="assistant">
              <ChatToolCalls
                calls={[
                  {
                    name: 'run_tests',
                    status: 'complete',
                    target: 'npm test',
                    duration: '3.4s',
                  },
                ]}
              />
              <ChatMessageBubble>All 212 tests pass.</ChatMessageBubble>
            </ChatMessage>
            <ChatSystemMessage key="s">
              Jordan left the conversation
            </ChatSystemMessage>
          </ChatMessageList>
        </Frame>
      ),
    },
    {
      id: 'empty',
      title: 'Empty state',
      props: {},
      source: [
        '<ChatMessageList',
        '  emptyState={',
        '    <EmptyState',
        '      title="No messages yet"',
        '      description="Ask anything to start."',
        '    />',
        '  }',
        '>',
        '  {null}',
        '</ChatMessageList>',
      ].join('\n'),
      render: props => (
        <Frame>
          <ChatMessageList
            {...props}
            emptyState={
              <EmptyState
                title="No messages yet"
                description="Ask anything to start."
              />
            }>
            {null}
          </ChatMessageList>
        </Frame>
      ),
    },
  ],
  stories: [
    {id: 'top', label: 'Aligned to the top', props: {align: 'top'}},
    {id: 'compact', label: 'Compact density', props: {density: 'compact'}},
    {id: 'spacious', label: 'Spacious density', props: {density: 'spacious'}},
    {id: 'default-streaming', label: 'Streaming', props: {isStreaming: true}},
    {
      id: 'many-messages',
      label: 'Forty messages',
      props: {
        children: rows(
          Array.from({length: 40}, (_, i) => `Message ${i + 1} of 40`),
        ),
      },
    },
    {
      id: 'single-message',
      label: 'One message',
      props: {children: rows(['Can you summarize this report?'])},
    },
    {
      id: 'long-messages',
      label: 'Long messages and a long URL',
      props: {
        children: rows([
          'Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half.',
          'Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half. Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half.',
          'https://example.com/reports/2026/q3/revenue-and-churn-breakdown-by-region-and-customer-segment-final-v2.pdf',
        ]),
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        children: rows([
          '你好，可以总结一下这份报告吗？',
          'مرحبا! الإيرادات ارتفعت بنسبة ١٢٪ هذا الربع.',
        ]),
      },
    },
    {
      id: 'no-rows-no-empty-state',
      label: 'No messages, no empty state',
      props: {children: null},
    },
    {id: 'no-gap', label: 'No gap between rows', props: {gap: 0}},
    {id: 'largest-gap', label: 'Largest gap between rows', props: {gap: 10}},
    {
      id: 'top-compact',
      label: 'Aligned to the top, compact',
      props: {align: 'top', density: 'compact'},
    },
    {
      id: 'streaming-many',
      label: 'Streaming at the end of a long list',
      props: {
        isStreaming: true,
        children: rows(
          Array.from({length: 20}, (_, i) => `Message ${i + 1} of 20`),
        ),
      },
    },
  ],
});
