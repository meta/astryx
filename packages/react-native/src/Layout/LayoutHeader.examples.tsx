// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {SampleFrame} from './internal/samples';
import {Layout} from './Layout';
import {LayoutContent} from './LayoutContent';
import {LayoutHeader, type LayoutHeaderProps} from './LayoutHeader';
import {LAYOUT_HEADER_CONTRACT} from './LayoutHeader.contract';

const content = (
  <LayoutContent>
    <Text color="secondary">Main content area</Text>
  </LayoutContent>
);

export const examples = defineExamples<LayoutHeaderProps>({
  name: 'LayoutHeader',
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
      title: 'Page title with a divider',
      props: seed<LayoutHeaderProps>('LayoutHeader', LAYOUT_HEADER_CONTRACT),
      source: [
        '<Layout',
        '  header={<LayoutHeader hasDivider>Page Title</LayoutHeader>}',
        '  content={',
        '    <LayoutContent>',
        '      <Text color="secondary">Main content area</Text>',
        '    </LayoutContent>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <Layout header={<LayoutHeader {...props} />} content={content} />
        </SampleFrame>
      ),
    },
    {
      id: 'toolbar',
      title: 'Title and actions',
      props: {hasDivider: true},
      source: [
        '<Layout',
        '  header={',
        '    <LayoutHeader hasDivider>',
        '      <HStack hAlign="between" vAlign="center">',
        '        <Heading level={3}>Projects</Heading>',
        '        <Text color="accent">New</Text>',
        '      </HStack>',
        '    </LayoutHeader>',
        '  }',
        '  content={',
        '    <LayoutContent>',
        '      <Text color="secondary">Main content area</Text>',
        '    </LayoutContent>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <Layout
            header={
              <LayoutHeader {...props}>
                <HStack hAlign="between" vAlign="center">
                  <Heading level={3}>Projects</Heading>
                  <Text color="accent">New</Text>
                </HStack>
              </LayoutHeader>
            }
            content={content}
          />
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'no-divider', label: 'No divider', props: {hasDivider: false}},
    {
      id: 'docked-bottom',
      label: 'No bottom padding',
      props: {paddingBlockEnd: 0},
    },
    {
      id: 'labelled',
      label: 'With a screen-reader label',
      props: {label: 'Page header'},
    },
    {
      id: 'largest-padding',
      label: 'Largest bottom padding',
      props: {paddingBlockEnd: 10},
    },
    {
      id: 'long-text',
      label: 'Long title, wraps',
      props: {
        children:
          'Quarterly planning for the design systems team, including the offsite agenda and budget',
      },
    },
    {
      id: 'unbroken',
      label: 'One long unbroken word',
      props: {
        children:
          'https://example.com/projects/design-systems/quarterly-planning-2026',
      },
    },
    {
      id: 'non-latin',
      label: 'Non-Latin title',
      props: {children: 'المشاريع · 项目'},
    },
    {
      id: 'empty',
      label: 'No content',
      render: ({children: _children, ...props}) => (
        <SampleFrame height="short">
          <Layout header={<LayoutHeader {...props} />} content={content} />
        </SampleFrame>
      ),
    },
    {
      id: 'toolbar-long-title',
      label: 'Long title beside an action',
      example: 'toolbar',
      render: props => (
        <SampleFrame height="short">
          <Layout
            header={
              <LayoutHeader {...props}>
                <HStack hAlign="between" vAlign="center" gap={2}>
                  <Heading level={3}>
                    Projects shared with the design systems team this quarter
                  </Heading>
                  <Text color="accent">New</Text>
                </HStack>
              </LayoutHeader>
            }
            content={content}
          />
        </SampleFrame>
      ),
    },
  ],
});
