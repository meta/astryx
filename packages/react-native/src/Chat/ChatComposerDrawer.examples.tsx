// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {Token} from '../Token/Token';
import {
  ChatComposerDrawer,
  type ChatComposerDrawerProps,
} from './ChatComposerDrawer';
import {CHAT_COMPOSER_DRAWER_CONTRACT} from './ChatComposerDrawer.contract';

const FILES = ['design-spec.pdf', 'api-schema.json', 'screenshot.png'];

export const examples = defineExamples<ChatComposerDrawerProps>({
  name: 'ChatComposerDrawer',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Attachments with a collapse toggle',
      props: {
        ...seed<ChatComposerDrawerProps>(
          'ChatComposerDrawer',
          CHAT_COMPOSER_DRAWER_CONTRACT,
        ),
      },
      render: (props, state) => {
        const [isCollapsed, setCollapsed] = state.useValue(
          'isCollapsed',
          false,
        );
        return (
          <ChatComposerDrawer
            {...props}
            isCollapsed={isCollapsed ?? false}
            onCollapsedChange={setCollapsed}>
            {props.children ??
              FILES.map(file => <Token key={file} label={file} />)}
          </ChatComposerDrawer>
        );
      },
    },
    {
      id: 'custom-summary',
      title: 'Custom collapsed summary',
      description:
        'collapsedSummary replaces the Badge and label while collapsed; the toggle keeps its name and state.',
      props: {count: 2, label: 'Context', defaultIsCollapsed: true},
      source: [
        '<ChatComposerDrawer',
        '  count={2}',
        '  label="Context"',
        '  defaultIsCollapsed',
        '  collapsedSummary={',
        '    <Text type="supporting">',
        '      2 files from this repository',
        '    </Text>',
        '  }',
        '>',
        '  <Token label="README.md" />',
        '  <Token label="package.json" />',
        '</ChatComposerDrawer>',
      ].join('\n'),
      render: props => (
        <ChatComposerDrawer
          {...props}
          collapsedSummary={
            <Text type="supporting">2 files from this repository</Text>
          }>
          <Token label="README.md" />
          <Token label="package.json" />
        </ChatComposerDrawer>
      ),
    },
    {
      id: 'not-collapsible',
      title: 'Without a count',
      description: 'No count, no toggle: the items are always shown.',
      props: {},
      source: [
        '<ChatComposerDrawer>',
        '  <Token label="notes.txt" onRemove={() => …} />',
        '</ChatComposerDrawer>',
      ].join('\n'),
      render: props => (
        <ChatComposerDrawer {...props}>
          <Token label="notes.txt" onRemove={() => undefined} />
        </ChatComposerDrawer>
      ),
    },
  ],
  stories: [
    {id: 'collapsed', label: 'Collapsed', props: {isCollapsed: true}},
    {id: 'zero-count', label: 'Count of zero', props: {count: 0, children: []}},
    {
      id: 'huge-count',
      label: 'Very large count, collapsed',
      props: {count: 1234, isCollapsed: true},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label: 'Files attached from the shared quarterly planning workspace',
      },
    },
    {
      id: 'custom-summary-open',
      label: 'Custom summary, expanded',
      example: 'custom-summary',
      props: {defaultIsCollapsed: false},
    },
    {
      id: 'many-items',
      label: 'Twenty-four attachments',
      props: {
        count: 24,
        children: Array.from({length: 24}, (_, index) => (
          <Token key={index} label={`photo-${index + 1}.jpg`} />
        )),
      },
    },
    {
      id: 'long-names',
      label: 'Long file names',
      props: {
        count: 2,
        children: [
          <Token
            key="a"
            label="quarterly-financial-report-final-v12-reviewed-approved-signed-backup.xlsx"
            onRemove={() => undefined}
          />,
          <Token
            key="b"
            label="Meeting notes from the planning offsite with the logistics team.docx"
            onRemove={() => undefined}
          />,
        ],
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {
        count: 2,
        label: '附件',
        children: [
          <Token key="a" label="设计规范.pdf" />,
          <Token key="b" label="مرحبا بالعالم.txt" />,
        ],
      },
    },
    {
      id: 'long-summary',
      label: 'Long collapsed summary',
      example: 'custom-summary',
      render: props => (
        <ChatComposerDrawer
          {...props}
          collapsedSummary={
            <Text type="supporting">
              2 files from the shared design-systems repository, last updated by
              the release owners this morning
            </Text>
          }>
          <Token label="README.md" />
          <Token label="package.json" />
        </ChatComposerDrawer>
      ),
    },
  ],
});
