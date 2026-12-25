// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {SampleFrame} from './internal/samples';
import {Layout} from './Layout';
import {LayoutContent} from './LayoutContent';
import {LayoutFooter, type LayoutFooterProps} from './LayoutFooter';
import {LAYOUT_FOOTER_CONTRACT} from './LayoutFooter.contract';

const content = (
  <LayoutContent>
    <Text color="secondary">Main content area</Text>
  </LayoutContent>
);

export const examples = defineExamples<LayoutFooterProps>({
  name: 'LayoutFooter',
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
      title: 'Status footer with a divider',
      props: seed<LayoutFooterProps>('LayoutFooter', LAYOUT_FOOTER_CONTRACT),
      source: [
        '<Layout',
        '  content={',
        '    <LayoutContent>',
        '      <Text color="secondary">Main content area</Text>',
        '    </LayoutContent>',
        '  }',
        '  footer={',
        '    <LayoutFooter hasDivider>',
        '      Footer content: status bar or actions',
        '    </LayoutFooter>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <Layout content={content} footer={<LayoutFooter {...props} />} />
        </SampleFrame>
      ),
    },
    {
      id: 'action-bar',
      title: 'Action bar',
      props: {hasDivider: true},
      source: [
        '<Layout',
        '  content={',
        '    <LayoutContent>',
        '      <Text color="secondary">Main content area</Text>',
        '    </LayoutContent>',
        '  }',
        '  footer={',
        '    <LayoutFooter hasDivider>',
        '      <HStack gap={2} hAlign="end">',
        '        <Button label="Cancel" variant="secondary" />',
        '        <Button label="Save" variant="primary" />',
        '      </HStack>',
        '    </LayoutFooter>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <Layout
            content={content}
            footer={
              <LayoutFooter {...props}>
                <HStack gap={2} hAlign="end">
                  <Button label="Cancel" variant="secondary" />
                  <Button label="Save" variant="primary" />
                </HStack>
              </LayoutFooter>
            }
          />
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'no-divider', label: 'No divider', props: {hasDivider: false}},
    {
      id: 'labelled',
      label: 'With a screen-reader label',
      props: {label: 'Actions'},
    },
    {
      id: 'long-text',
      label: 'Long text, wraps',
      props: {
        children:
          'Last synced a few minutes ago from the shared workspace; three files are still uploading in the background',
      },
    },
    {
      id: 'unbroken',
      label: 'One long unbroken word',
      props: {
        children:
          'https://example.com/workspace/sync/status/uploads-in-progress-details',
      },
    },
    {
      id: 'non-latin',
      label: 'Non-Latin text',
      props: {children: 'تمت المزامنة · 已同步'},
    },
    {
      id: 'empty',
      label: 'No content',
      render: ({children: _children, ...props}) => (
        <SampleFrame height="short">
          <Layout content={content} footer={<LayoutFooter {...props} />} />
        </SampleFrame>
      ),
    },
    {
      id: 'action-bar-no-divider',
      label: 'Action bar, no divider',
      example: 'action-bar',
      props: {hasDivider: false},
    },
    {
      id: 'many-actions',
      label: 'Six actions, wrapping',
      example: 'action-bar',
      render: props => (
        <SampleFrame height="short">
          <Layout
            content={content}
            footer={
              <LayoutFooter {...props}>
                <HStack gap={2} hAlign="end" wrap="wrap">
                  {['Archive', 'Move', 'Label', 'Snooze', 'Cancel', 'Save'].map(
                    label => (
                      <Button key={label} label={label} variant="secondary" />
                    ),
                  )}
                </HStack>
              </LayoutFooter>
            }
          />
        </SampleFrame>
      ),
    },
    {
      id: 'long-action-labels',
      label: 'Long action labels',
      example: 'action-bar',
      render: props => (
        <SampleFrame height="short">
          <Layout
            content={content}
            footer={
              <LayoutFooter {...props}>
                <HStack gap={2} hAlign="end" wrap="wrap">
                  <Button
                    label="Discard every unsaved change"
                    variant="secondary"
                  />
                  <Button
                    label="Save and notify the whole team"
                    variant="primary"
                  />
                </HStack>
              </LayoutFooter>
            }
          />
        </SampleFrame>
      ),
    },
  ],
});
