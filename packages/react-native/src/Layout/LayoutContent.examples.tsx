// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Divider} from '../Divider/Divider';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {SampleFrame} from './internal/samples';
import {Layout} from './Layout';
import {LayoutContent, type LayoutContentProps} from './LayoutContent';
import {LAYOUT_CONTENT_CONTRACT} from './LayoutContent.contract';
import {LayoutHeader} from './LayoutHeader';

const PARAGRAPHS = [
  'Overview',
  'Activity',
  'Members',
  'Billing',
  'Integrations',
  'Audit log',
];
const body = (
  <VStack gap={3}>
    {PARAGRAPHS.map(title => (
      <VStack key={title} gap={1}>
        <Heading level={4}>{title}</Heading>
        <Text color="secondary">
          Enough words in each section to make the content taller than the
          frame, so it scrolls.
        </Text>
      </VStack>
    ))}
  </VStack>
);
const MANY_ROWS = Array.from(
  {length: 40},
  (_, index) => `Activity entry ${index + 1}: settings changed by an admin`,
);
const header = (
  <LayoutHeader hasDivider>
    <Heading level={3}>Workspace</Heading>
  </LayoutHeader>
);

export const examples = defineExamples<LayoutContentProps>({
  name: 'LayoutContent',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'role is web-only and React Native has no landmark roles: label is read first as screen-reader-only text, not as a landmark name.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Scrollable content between a header and the frame edge',
      props: seed<LayoutContentProps>('LayoutContent', LAYOUT_CONTENT_CONTRACT),
      source: [
        '<Layout',
        '  header={',
        '    <LayoutHeader hasDivider>',
        '      <Heading level={3}>Workspace</Heading>',
        '    </LayoutHeader>',
        '  }',
        '  content={',
        '    <LayoutContent>',
        '      <VStack gap={3}>',
        '        <VStack gap={1}>',
        '          <Heading level={4}>Overview</Heading>',
        '          <Text color="secondary">',
        '            Enough words in each section to make the content taller than the frame, so it scrolls.',
        '          </Text>',
        '        </VStack>',
        '        <VStack gap={1}>',
        '          <Heading level={4}>Activity</Heading>',
        '          <Text color="secondary">',
        '            Enough words in each section to make the content taller than the frame, so it scrolls.',
        '          </Text>',
        '        </VStack>',
        '        <VStack gap={1}>',
        '          <Heading level={4}>Members</Heading>',
        '          <Text color="secondary">',
        '            Enough words in each section to make the content taller than the frame, so it scrolls.',
        '          </Text>',
        '        </VStack>',
        '        <VStack gap={1}>',
        '          <Heading level={4}>Billing</Heading>',
        '          <Text color="secondary">',
        '            Enough words in each section to make the content taller than the frame, so it scrolls.',
        '          </Text>',
        '        </VStack>',
        '        <VStack gap={1}>',
        '          <Heading level={4}>Integrations</Heading>',
        '          <Text color="secondary">',
        '            Enough words in each section to make the content taller than the frame, so it scrolls.',
        '          </Text>',
        '        </VStack>',
        '        <VStack gap={1}>',
        '          <Heading level={4}>Audit log</Heading>',
        '          <Text color="secondary">',
        '            Enough words in each section to make the content taller than the frame, so it scrolls.',
        '          </Text>',
        '        </VStack>',
        '      </VStack>',
        '    </LayoutContent>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="tall">
          <Layout
            header={header}
            content={<LayoutContent {...props}>{body}</LayoutContent>}
          />
        </SampleFrame>
      ),
    },
    {
      id: 'full-bleed-divider',
      title: 'A full-bleed divider reaches the content edges',
      props: {padding: 6},
      source: [
        '<Layout',
        '  content={',
        '    <LayoutContent padding={6}>',
        '      <Text>Above</Text>',
        '      <Divider isFullBleed />',
        '      <Text>Below</Text>',
        '    </LayoutContent>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <Layout
            content={
              <LayoutContent {...props}>
                <Text>Above</Text>
                <Divider isFullBleed />
                <Text>Below</Text>
              </LayoutContent>
            }
          />
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'not-scrollable',
      label: 'Not scrollable',
      props: {isScrollable: false},
    },
    {id: 'edge-to-edge', label: 'Edge to edge', props: {padding: 0}},
    {
      id: 'labelled',
      label: 'With a screen-reader label',
      props: {label: 'Workspace details'},
    },
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {
      id: 'many-rows',
      label: 'Forty rows, scrolling',
      render: props => (
        <SampleFrame height="tall">
          <Layout
            header={header}
            content={
              <LayoutContent {...props}>
                <VStack gap={2}>
                  {MANY_ROWS.map(row => (
                    <Text key={row}>{row}</Text>
                  ))}
                </VStack>
              </LayoutContent>
            }
          />
        </SampleFrame>
      ),
    },
    {
      id: 'many-rows-not-scrollable',
      label: 'Forty rows, not scrollable',
      props: {isScrollable: false},
      render: props => (
        <SampleFrame height="tall">
          <Layout
            header={header}
            content={
              <LayoutContent {...props}>
                <VStack gap={2}>
                  {MANY_ROWS.map(row => (
                    <Text key={row}>{row}</Text>
                  ))}
                </VStack>
              </LayoutContent>
            }
          />
        </SampleFrame>
      ),
    },
    {
      id: 'empty',
      label: 'No content',
      render: props => (
        <SampleFrame height="tall">
          <Layout header={header} content={<LayoutContent {...props} />} />
        </SampleFrame>
      ),
    },
    {
      id: 'unbroken',
      label: 'One long unbroken word',
      render: props => (
        <SampleFrame height="short">
          <Layout
            content={
              <LayoutContent {...props}>
                <Text>
                  https://example.com/workspace/settings/integrations/webhooks/endpoint-configuration
                </Text>
              </LayoutContent>
            }
          />
        </SampleFrame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Non-Latin content and label',
      props: {label: 'تفاصيل مساحة العمل'},
      render: props => (
        <SampleFrame height="short">
          <Layout
            content={
              <LayoutContent {...props}>
                <Text>李小龍 · مرحبا بالعالم · Привет</Text>
              </LayoutContent>
            }
          />
        </SampleFrame>
      ),
    },
  ],
});
