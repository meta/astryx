// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Divider} from '../Divider/Divider';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {SampleFrame} from '../Layout/internal/samples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Section, type SectionProps} from './Section';
import {SECTION_CONTRACT} from './Section.contract';

const body = (
  <VStack gap={2}>
    <Heading level={3}>Notifications</Heading>
    <Text color="secondary">Choose which updates reach you and how often.</Text>
  </VStack>
);

export const examples = defineExamples<SectionProps>({
  name: 'Section',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Page section',
      props: seed<SectionProps>('Section', SECTION_CONTRACT),
      source: [
        '<Section>',
        '  <VStack gap={2}>',
        '    <Heading level={3}>Notifications</Heading>',
        '    <Text color="secondary">',
        '      Choose which updates reach you and how often.',
        '    </Text>',
        '  </VStack>',
        '</Section>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Section {...props}>{body}</Section>
        </SampleFrame>
      ),
    },
    {
      id: 'dividers',
      title: 'Same-background sections with dividers',
      props: {dividers: ['bottom']},
      source: [
        '<>',
        '  <Section',
        '    dividers={["bottom"]}',
        '  >',
        '    <VStack gap={2}>',
        '      <Heading level={3}>Notifications</Heading>',
        '      <Text color="secondary">',
        '        Choose which updates reach you and how often.',
        '      </Text>',
        '    </VStack>',
        '  </Section>',
        '  <Section',
        '    dividers={["bottom"]}',
        '  >',
        '    <Text>Privacy</Text>',
        '  </Section>',
        '  <Section><Text>Accessibility</Text></Section>',
        '</>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Section {...props}>{body}</Section>
          <Section dividers={['bottom']}>
            <Text>Privacy</Text>
          </Section>
          <Section>
            <Text>Accessibility</Text>
          </Section>
        </SampleFrame>
      ),
    },
    {
      id: 'full-bleed-divider',
      title: 'Full-bleed divider above an inset one',
      description:
        'isFullBleed cancels the padding of the stack the divider sits in.',
      props: {variant: 'muted'},
      source: [
        '<Section',
        '  padding={0}',
        '  variant="muted"',
        '>',
        '  <VStack gap={3} padding={4}>',
        '    <Text>Account</Text>',
        '    <Divider isFullBleed />',
        '    <Text>Security</Text>',
        '    <Divider />',
        '    <Text>Privacy</Text>',
        '  </VStack>',
        '</Section>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Section padding={0} {...props}>
            <VStack gap={3} padding={4}>
              <Text>Account</Text>
              <Divider isFullBleed />
              <Text>Security</Text>
              <Divider />
              <Text>Privacy</Text>
            </VStack>
          </Section>
        </SampleFrame>
      ),
    },
    {
      id: 'logical-padding',
      title: 'Logical padding',
      description:
        'An edge overrides its axis, which overrides padding; inline start/end follow the layout direction.',
      props: {
        padding: 2,
        paddingInline: 6,
        paddingInlineStart: 10,
        paddingInlineEnd: 1,
        paddingBlock: 3,
        paddingBlockStart: 0.5,
        paddingBlockEnd: 8,
      },
      source: [
        '<Section',
        '  padding={2}',
        '  paddingInline={6}',
        '  paddingInlineStart={10}',
        '  paddingInlineEnd={1}',
        '  paddingBlock={3}',
        '  paddingBlockStart={0.5}',
        '  paddingBlockEnd={8}',
        '>',
        '  <VStack gap={2}>',
        '    <Heading level={3}>Notifications</Heading>',
        '    <Text color="secondary">',
        '      Choose which updates reach you and how often.',
        '    </Text>',
        '  </VStack>',
        '</Section>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Section {...props}>{body}</Section>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'edge-to-edge', label: 'Edge to edge', props: {padding: 0}},
    {
      id: 'dividers-all-sides',
      label: 'Dividers on all sides',
      example: 'dividers',
      props: {dividers: ['top', 'bottom', 'start', 'end']},
    },
    // Edge cases.
    {
      id: 'empty',
      label: 'No content',
      render: props => (
        <SampleFrame>
          <Section {...props} />
        </SampleFrame>
      ),
    },
    {
      id: 'empty-muted-dividers',
      label: 'No content, muted, dividers',
      props: {variant: 'muted', dividers: ['top', 'bottom']},
      render: props => (
        <SampleFrame>
          <Section {...props} />
        </SampleFrame>
      ),
    },
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {id: 'smallest-padding', label: 'Smallest padding', props: {padding: 0.5}},
    {
      id: 'edge-to-edge-dividers',
      label: 'Edge to edge with dividers',
      props: {padding: 0, dividers: ['top', 'bottom']},
    },
    {
      id: 'transparent-dividers',
      label: 'Transparent with dividers',
      props: {variant: 'transparent', dividers: ['top', 'bottom']},
    },
    {
      id: 'muted-all-dividers',
      label: 'Muted, dividers on all sides',
      props: {variant: 'muted', dividers: ['top', 'bottom', 'start', 'end']},
    },
    {
      id: 'long-text',
      label: 'Long heading and paragraph',
      render: props => (
        <SampleFrame>
          <Section {...props}>
            <VStack gap={2}>
              <Heading level={3}>
                Notifications for comments, mentions and status changes on
                projects you follow
              </Heading>
              <Text color="secondary">
                Choose which updates reach you, how often we bundle them into a
                digest, and whether a mention from someone outside your
                organization should notify you right away or wait for the next
                digest.
              </Text>
            </VStack>
          </Section>
        </SampleFrame>
      ),
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken URL',
      render: props => (
        <SampleFrame>
          <Section {...props}>
            <Text>
              https://settings.example.com/accounts/ada.park/notifications/digest/preferences?channel=email&frequency=daily
            </Text>
          </Section>
        </SampleFrame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic content',
      render: props => (
        <SampleFrame>
          <Section {...props}>
            <VStack gap={2}>
              <Heading level={3}>通知设置</Heading>
              <Text color="secondary">
                إعدادات الإشعارات وتكرار الملخص اليومي
              </Text>
            </VStack>
          </Section>
        </SampleFrame>
      ),
    },
    {
      id: 'many-children',
      label: 'Twenty rows',
      render: props => (
        <SampleFrame>
          <Section {...props}>
            <VStack gap={2}>
              {Array.from({length: 20}, (_, index) => (
                <Text key={index}>{`Notification rule ${index + 1}`}</Text>
              ))}
            </VStack>
          </Section>
        </SampleFrame>
      ),
    },
    {
      id: 'nested',
      label: 'Sections nested three deep',
      render: props => (
        <SampleFrame>
          <Section {...props}>
            <Section variant="muted" dividers={['top', 'bottom']}>
              <Section variant="section">{body}</Section>
            </Section>
          </Section>
        </SampleFrame>
      ),
    },
  ],
});
