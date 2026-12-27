// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Badge} from '../Badge/Badge';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {IconButton} from '../IconButton/IconButton';
import {Text} from '../Text/Text';
import {Toolbar, type ToolbarProps} from './Toolbar';
import {TOOLBAR_CONTRACT} from './Toolbar.contract';
import {VStack} from '../VStack/VStack';

// The manifest's demoDefaults put a TabList and a Selector (later batches, not exported yet) in the slots, so the
// seed is restricted to the non-slot props (label, size, dividers) and the slots hold B03 Buttons and Text.
const SLOTS = new Set(['startContent', 'centerContent', 'endContent']);
const SEEDABLE = {
  ...TOOLBAR_CONTRACT,
  core: Object.fromEntries(
    Object.entries(TOOLBAR_CONTRACT.core).filter(([prop]) => !SLOTS.has(prop)),
  ),
};

const MANY_ACTIONS = [
  ['reply', 'Reply'],
  ['share', 'Share'],
  ['copy', 'Copy'],
  ['pin', 'Pin'],
  ['bookmark', 'Bookmark'],
  ['archive', 'Archive'],
  ['trash', 'Delete'],
  ['link', 'Copy link'],
  ['download', 'Download'],
  ['moreHorizontal', 'More'],
] as const;

export const examples = defineExamples<ToolbarProps>({
  name: 'Toolbar',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'No roving focus or arrow-key movement between members (core’s keyboard model); orientation is web-only. Touch and screen-reader order follow the layout.',
    },
    {
      kind: 'missing',
      text: 'The name is a leading VisuallyHidden element; it is not also set as the Android pane title.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Start and end slots',
      props: {...seed<ToolbarProps>('Toolbar', SEEDABLE)},
      source: [
        '<Toolbar',
        '  label="Table actions"',
        '  size="sm"',
        '  dividers={["bottom"]}',
        '  startContent={<Text weight="bold">Issues</Text>}',
        '  endContent={',
        '    <>',
        '      <Button label="Filter" variant="ghost" icon="funnel" />',
        '      <Button label="New item" variant="primary" />',
        '    </>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <Toolbar
          label="Table actions"
          {...props}
          startContent={props.startContent ?? <Text weight="bold">Issues</Text>}
          endContent={
            props.endContent ?? [
              <Button
                key="filter"
                label="Filter"
                variant="ghost"
                icon="funnel"
              />,
              <Button key="new" label="New item" variant="primary" />,
            ]
          }
        />
      ),
    },
    {
      id: 'centered',
      title: 'Centered title between back and actions',
      props: {
        label: 'Document toolbar',
        variant: 'section',
        dividers: ['bottom'],
      },
      source: [
        '<Toolbar',
        '  label="Document toolbar"',
        '  variant="section"',
        '  dividers={["bottom"]}',
        '  startContent={',
        '    <IconButton',
        '      label="Back"',
        '      icon="chevronLeft"',
        '      variant="ghost"',
        '    />',
        '  }',
        '  centerContent={<Text weight="bold">Draft</Text>}',
        '  endContent={',
        '    <>',
        '      <Badge label="3" />',
        '      <IconButton',
        '        label="More"',
        '        icon="moreHorizontal"',
        '        variant="ghost"',
        '      />',
        '    </>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <Toolbar
          label="Document toolbar"
          {...props}
          startContent={
            <IconButton label="Back" icon="chevronLeft" variant="ghost" />
          }
          centerContent={<Text weight="bold">Draft</Text>}
          // The plain wrapper centres the Badge on the row (a Badge holds its own top-start place in a row).
          endContent={[
            <View key="count">
              <Badge label="3" />
            </View>,
            <IconButton
              key="more"
              label="More"
              icon="moreHorizontal"
              variant="ghost"
            />,
          ]}
        />
      ),
    },
    {
      id: 'wide-gap',
      title: 'Wider gap between members',
      description: 'The default gap above, gap={3} below.',
      props: {label: 'Formatting', gap: 3, size: 'sm'},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Toolbar',
        '    label="Formatting, default gap"',
        '    size="sm"',
        '    startContent={',
        '      <>',
        '        <Button label="Bold" variant="ghost" />',
        '        <Button label="Italic" variant="ghost" />',
        '        <Button label="Link" variant="ghost" />',
        '      </>',
        '    }',
        '  />',
        '  <Toolbar',
        '    label="Formatting"',
        '    gap={3}',
        '    size="sm"',
        '    startContent={',
        '      <>',
        '        <Button label="Bold" variant="ghost" />',
        '        <Button label="Italic" variant="ghost" />',
        '        <Button label="Link" variant="ghost" />',
        '      </>',
        '    }',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={3}>
          <Toolbar
            label="Formatting, default gap"
            size="sm"
            startContent={[
              <Button key="bold" label="Bold" variant="ghost" />,
              <Button key="italic" label="Italic" variant="ghost" />,
              <Button key="link" label="Link" variant="ghost" />,
            ]}
          />
          <Toolbar
            label="Formatting"
            {...props}
            startContent={[
              <Button key="bold" label="Bold" variant="ghost" />,
              <Button key="italic" label="Italic" variant="ghost" />,
              <Button key="link" label="Link" variant="ghost" />,
            ]}
          />
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'section',
      label: 'Section, dividers above and below',
      props: {variant: 'section', dividers: ['top', 'bottom']},
    },
    {id: 'no-dividers', label: 'No dividers', props: {dividers: []}},
    {
      id: 'divider-top',
      label: 'Divider above only',
      props: {dividers: ['top']},
    },
    {
      id: 'muted-dividers',
      label: 'Muted with dividers',
      props: {variant: 'muted', dividers: ['top', 'bottom']},
    },
    {
      id: 'long-title',
      label: 'Long title beside the actions',
      props: {
        startContent: (
          <Text weight="bold">
            Issues reported by customers in the last thirty days across every
            region
          </Text>
        ),
      },
    },
    {
      id: 'long-word-title',
      label: 'Long unbroken title',
      props: {
        startContent: (
          <Text weight="bold">
            https://example.com/projects/design-systems/issues/open
          </Text>
        ),
      },
    },
    {
      id: 'chinese-title',
      label: 'Chinese title',
      props: {
        label: '表格操作',
        startContent: <Text weight="bold">问题列表</Text>,
      },
    },
    {
      id: 'arabic-title',
      label: 'Arabic title',
      props: {
        label: 'إجراءات الجدول',
        startContent: <Text weight="bold">مرحبا بالعالم</Text>,
      },
    },
    {id: 'gap-none', label: 'No gap between members', props: {gap: 0}},
    {id: 'gap-widest', label: 'Widest gap between members', props: {gap: 10}},
    {
      id: 'start-only',
      label: 'Start slot only',
      render: props => (
        <Toolbar
          label="Table actions"
          {...props}
          startContent={<Text weight="bold">Issues</Text>}
        />
      ),
    },
    {
      id: 'end-only',
      label: 'End slot only',
      render: props => (
        <Toolbar
          label="Table actions"
          {...props}
          endContent={[
            <Button
              key="filter"
              label="Filter"
              variant="ghost"
              icon="funnel"
            />,
            <Button key="new" label="New item" variant="primary" />,
          ]}
        />
      ),
    },
    {
      id: 'center-only',
      label: 'Center slot only',
      render: props => (
        <Toolbar
          label="Document toolbar"
          {...props}
          centerContent={<Text weight="bold">Draft</Text>}
        />
      ),
    },
    {
      id: 'empty',
      label: 'No content in any slot',
      render: props => <Toolbar label="Empty toolbar" {...props} />,
    },
    {
      id: 'long-center',
      label: 'Long centered title between back and actions',
      example: 'centered',
      render: props => (
        <Toolbar
          label="Document toolbar"
          {...props}
          startContent={
            <IconButton label="Back" icon="chevronLeft" variant="ghost" />
          }
          centerContent={
            <Text weight="bold">
              Quarterly planning notes for the design systems team, second draft
            </Text>
          }
          endContent={
            <IconButton label="More" icon="moreHorizontal" variant="ghost" />
          }
        />
      ),
    },
    {
      id: 'many-actions',
      label: 'Ten actions in the end slot',
      render: props => (
        <Toolbar
          label="Editor actions"
          {...props}
          startContent={<Text weight="bold">Notes</Text>}
          endContent={MANY_ACTIONS.map(([icon, label]) => (
            <IconButton key={label} label={label} icon={icon} variant="ghost" />
          ))}
        />
      ),
    },
    {
      id: 'long-actions',
      label: 'Long action labels',
      render: props => (
        <Toolbar
          label="Table actions"
          {...props}
          startContent={<Text weight="bold">Issues</Text>}
          endContent={[
            <Button
              key="filter"
              label="Filter by assignee and status"
              variant="ghost"
              icon="funnel"
            />,
            <Button
              key="new"
              label="Create a new issue for this project"
              variant="primary"
            />,
          ]}
        />
      ),
    },
  ],
});
