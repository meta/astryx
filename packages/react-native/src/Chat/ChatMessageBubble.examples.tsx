// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {CodeBlock} from '../CodeBlock/CodeBlock';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {
  ChatMessageBubble,
  type ChatMessageBubbleProps,
} from './ChatMessageBubble';
import {CHAT_MESSAGE_BUBBLE_CONTRACT} from './ChatMessageBubble.contract';
import {ChatMessage} from './ChatMessage';
import {ChatMessageMetadata} from './ChatMessageMetadata';
import {VStack} from '../VStack/VStack';

const REPLY =
  'Revenue is up **12%** and churn is flat. See the [full report](https://example.com/report) for the breakdown:\n\n- New accounts: 214\n- Expansion: `+8%`';

export const examples = defineExamples<ChatMessageBubbleProps>({
  name: 'ChatMessageBubble',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'width takes only "fill" (core’s "100%"): pixel numbers and other CSS lengths have no portable form.',
    },
    {
      kind: 'missing',
      text: 'String content renders through the library’s Markdown and inherits its gaps (syntax subset, inline links without a hit floor).',
    },
    {
      kind: 'platform',
      text: 'tone and hasTail are ahead of core (core paints both senders neutral and leaves the per-sender colour to themes; its run shape is corner radii only). The tail is a straight triangle, not the platform’s curved hook, and it reaches `space.s2` past the bubble’s edge, into the list’s inline padding. In the accent tone, Markdown links and code keep their own colours.',
    },
  ],
  nativeAdditions: ['bubble tail'],
  platforms: ['ios', 'android'],
  grid: ['variant', 'group'],
  examples: [
    {
      id: 'default',
      title: 'Filled bubble with Markdown',
      props: {
        ...seed<ChatMessageBubbleProps>(
          'ChatMessageBubble',
          CHAT_MESSAGE_BUBBLE_CONTRACT,
        ),
        children: REPLY,
      },
      render: props => (
        <ChatMessageBubble {...props}>{props.children ?? ''}</ChatMessageBubble>
      ),
    },
    {
      id: 'name-and-metadata',
      title: 'Name and metadata slots',
      description:
        'The name sits above and the metadata below, aligned with the bubble text padding.',
      props: {name: 'Astra', children: 'Here is the summary you asked for.'},
      source: [
        '<ChatMessageBubble',
        '  name="Astra"',
        '  metadata={',
        '    <ChatMessageMetadata',
        '      timestamp="9:41 AM"',
        '      footer="Model: v2"',
        '    />',
        '  }',
        '>',
        '  Here is the summary you asked for.',
        '</ChatMessageBubble>',
      ].join('\n'),
      render: props => (
        <ChatMessageBubble
          {...props}
          metadata={
            <ChatMessageMetadata timestamp="9:41 AM" footer="Model: v2" />
          }>
          {props.children ?? ''}
        </ChatMessageBubble>
      ),
    },
    {
      id: 'grouped',
      title: 'Consecutive bubbles from one sender',
      description:
        'first / middle / last reduce the corners on the sender side.',
      props: {},
      source: [
        '<>',
        '  <ChatMessageBubble',
        '    group="first"',
        '  >',
        '    Three things changed overnight.',
        '  </ChatMessageBubble>',
        '  <ChatMessageBubble',
        '    group="middle"',
        '  >',
        '    The build cache was cleared.',
        '  </ChatMessageBubble>',
        '  <ChatMessageBubble',
        '    group="last"',
        '  >',
        '    And the nightly run is green again.',
        '  </ChatMessageBubble>',
        '</>',
      ].join('\n'),
      render: () => (
        <View>
          <ChatMessageBubble group="first">
            Three things changed overnight.
          </ChatMessageBubble>
          <ChatMessageBubble group="middle">
            The build cache was cleared.
          </ChatMessageBubble>
          <ChatMessageBubble group="last">
            And the nightly run is green again.
          </ChatMessageBubble>
        </View>
      ),
    },
    {
      id: 'ghost-fill',
      title: 'Ghost bubble spanning the column',
      description:
        'variant="ghost" with width="fill" lets custom content (a code artifact) use the whole message column while keeping text alignment.',
      props: {variant: 'ghost', width: 'fill'},
      source: [
        '<ChatMessageBubble',
        '  variant="ghost"',
        '  width="fill"',
        '>',
        '  <CodeBlock',
        '    title="report.ts"',
        '    language="typescript"',
        '    width="fill"',
        '    code={"export const growth = 0.12;\\nexport const churn = 0;"}',
        '  />',
        '</ChatMessageBubble>',
      ].join('\n'),
      render: props => (
        <ChatMessageBubble {...props}>
          <CodeBlock
            title="report.ts"
            language="typescript"
            width="fill"
            code={'export const growth = 0.12;\nexport const churn = 0;'}
          />
        </ChatMessageBubble>
      ),
    },
    {
      id: 'tones-and-tail',
      title: 'Sender tones and a tail',
      description:
        'tone="sender" paints your bubbles in the accent with on-accent words and the other side’s in neutral; hasTail on the last bubble of a run draws its tail on the sender’s side (it follows right-to-left).',
      props: {tone: 'sender'},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <ChatMessage sender="assistant">',
        '    <ChatMessageBubble tone="sender" group="first">',
        '      Are we still on for seven?',
        '    </ChatMessageBubble>',
        '    <ChatMessageBubble tone="sender" group="last" hasTail>',
        '      I can bring the salad.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '  <ChatMessage sender="user">',
        '    <ChatMessageBubble tone="sender" hasTail>',
        '      Yes! See you there.',
        '    </ChatMessageBubble>',
        '  </ChatMessage>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          <ChatMessage sender="assistant">
            <ChatMessageBubble {...props} group="first">
              Are we still on for seven?
            </ChatMessageBubble>
            <ChatMessageBubble {...props} group="last" hasTail>
              I can bring the salad.
            </ChatMessageBubble>
          </ChatMessage>
          <ChatMessage sender="user">
            <ChatMessageBubble {...props} hasTail>
              Yes! See you there.
            </ChatMessageBubble>
          </ChatMessage>
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'fill', label: 'Full width', props: {width: 'fill'}},
    {
      id: 'tones-and-tail-neutral',
      label: 'Neutral tone with tails',
      example: 'tones-and-tail',
      props: {tone: 'neutral'},
    },
    {
      id: 'tones-and-tail-accent',
      label: 'Accent tone with tails',
      example: 'tones-and-tail',
      props: {tone: 'accent'},
    },
    {
      id: 'long-text',
      label: 'Long text',
      props: {
        children:
          'Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half. Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half.',
      },
    },
    {
      id: 'paragraphs',
      label: 'Several paragraphs',
      props: {
        children:
          'First, the build cache was cleared.\n\nThen the theme lookup was fixed.\n\nFinally the nightly run went green again.',
      },
    },
    {
      id: 'long-url',
      label: 'A long unbroken URL',
      props: {
        children:
          'https://example.com/reports/2026/q3/revenue-and-churn-breakdown-by-region-and-customer-segment-final-v2.pdf',
      },
    },
    {
      id: 'long-word',
      label: 'A very long word',
      props: {
        children:
          'Donaudampfschifffahrtsgesellschaftskapitänswitwenrentenauszahlungsstelle',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        children:
          '你好，世界。今天的报告已经准备好了。 مرحبا بالعالم، التقرير جاهز.',
      },
    },
    {id: 'short', label: 'One word', props: {children: 'OK'}},
    {id: 'empty', label: 'Empty content', props: {children: ''}},
    {id: 'number', label: 'A number as content', props: {children: 42}},
    {
      id: 'code-fence',
      label: 'Code block in Markdown',
      props: {
        children:
          'Change this line:\n\n```ts\nexport const quarterlyRevenueGrowthRateForTheEuropeanRegion = 0.12;\n```',
      },
    },
    {
      id: 'ghost',
      label: 'Ghost bubble with Markdown',
      props: {variant: 'ghost'},
    },
    {
      id: 'accent',
      label: 'Accent tone with links and code',
      props: {tone: 'accent'},
    },
    {id: 'tail', label: 'Tail on a standalone bubble', props: {hasTail: true}},
    {
      id: 'ghost-tail',
      label: 'Ghost bubble ignores the tail',
      props: {variant: 'ghost', hasTail: true},
    },
    {
      id: 'long-name-and-metadata',
      label: 'Long name and metadata',
      props: {
        name: 'Astra Research Assistant for the Quarterly Finance Review',
        metadata: 'Edited · 9:41 AM · Seen by 14 people in the Finance channel',
        children: 'Here is the summary you asked for.',
      },
    },
    {
      id: 'user-long',
      label: 'Long user bubble with a tail',
      render: props => (
        <ChatMessage sender="user">
          <ChatMessageBubble {...props} tone="sender" hasTail>
            {
              'Revenue grew 12% this quarter, churn stayed flat, and the new onboarding flow cut time-to-first-report by almost half.'
            }
          </ChatMessageBubble>
        </ChatMessage>
      ),
    },
    {
      id: 'compact',
      label: 'Compact density',
      render: props => (
        <ChatMessage sender="assistant" density="compact">
          <ChatMessageBubble {...props}>
            {props.children ?? ''}
          </ChatMessageBubble>
        </ChatMessage>
      ),
    },
    {
      id: 'spacious',
      label: 'Spacious density',
      render: props => (
        <ChatMessage sender="assistant" density="spacious">
          <ChatMessageBubble {...props}>
            {props.children ?? ''}
          </ChatMessageBubble>
        </ChatMessage>
      ),
    },
    {
      id: 'system-sender',
      label: 'In a system message',
      render: props => (
        <ChatMessage sender="system">
          <ChatMessageBubble {...props}>
            The conversation was exported.
          </ChatMessageBubble>
        </ChatMessage>
      ),
    },
  ],
});
