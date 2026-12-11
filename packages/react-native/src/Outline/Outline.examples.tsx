// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Button} from '../Button/Button';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {SampleFrame} from '../Layout/internal/samples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Outline, type OutlineProps} from './Outline';
import {OUTLINE_CONTRACT} from './Outline.contract';

const items = [
  {id: 'overview', label: 'Overview', level: 2},
  {id: 'installation', label: 'Installation', level: 2},
  {id: 'theming', label: 'Theming', level: 2},
  {id: 'tokens', label: 'Tokens', level: 3},
  {id: 'accessibility', label: 'Accessibility', level: 2},
] as const;

const ALL_LEVELS = ([1, 2, 3, 4, 5, 6] as const).map(level => ({
  id: `level-${level}`,
  label: `Heading level ${level}`,
  level,
}));
const MANY_ITEMS = Array.from({length: 40}, (_, index) => ({
  id: `section-${index + 1}`,
  label: `Section ${index + 1}`,
  level: index % 3 === 0 ? (2 as const) : (3 as const),
}));
const LONG_ITEMS = [
  {
    id: 'intro',
    label:
      'Introduction to building accessible, themeable components for every platform we support',
    level: 2,
  },
  {
    id: 'url',
    label:
      'https://docs.example.com/guides/theming/tokens/colour/semantic-roles',
    level: 3,
  },
  {id: 'faq', label: 'FAQ', level: 2},
] as const;
const NON_LATIN_ITEMS = [
  {id: 'zh', label: '李小龍的武術', level: 2},
  {id: 'ar', label: 'مرحبا بالعالم', level: 2},
  {id: 'mixed', label: 'Mixed 李小龍 · مرحبا', level: 3},
] as const;

export const examples = defineExamples<OutlineProps>({
  name: 'Outline',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'no built-in scroll-spy: React Native has no document headings to observe, so an uncontrolled Outline changes its active entry only when pressed; pass activeId from the app’s own scroll position',
    },
    {
      kind: 'missing',
      text: 'the Outline does not scroll the content (scrollContainerRef is web-only): a press reports onNavigateStart then onNavigateEnd at once and the app scrolls; offset and hasScrollOnClick are accepted and have no effect',
    },
    {
      kind: 'missing',
      text: 'items are data only: generating them from Markdown (useOutlineFromMarkdown) is not offered',
    },
    {
      kind: 'platform',
      text: 'the region name is leading words, not a navigation landmark',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['density'],
  examples: [
    {
      id: 'default',
      title: 'Basic',
      description:
        'Uncontrolled: the first entry starts active; a press moves it.',
      props: {...seed<OutlineProps>('Outline', OUTLINE_CONTRACT), items},
      render: props => (
        <SampleFrame>
          <Outline items={items} {...props} />
        </SampleFrame>
      ),
    },
    {
      id: 'compact',
      title: 'Default and compact density',
      props: {density: 'compact'},
      source: [
        '<HStack',
        '  gap={4}',
        '  wrap="wrap"',
        '>',
        '  <VStack gap={1}>',
        '    <Text type="supporting" color="secondary">default</Text>',
        '    <Outline',
        '      items={[',
        '        {id: "overview", label: "Overview", level: 2},',
        '        {',
        '          id: "installation",',
        '          label: "Installation",',
        '          level: 2,',
        '        },',
        '        {id: "theming", label: "Theming", level: 2},',
        '        {id: "tokens", label: "Tokens", level: 3},',
        '        {',
        '          id: "accessibility",',
        '          label: "Accessibility",',
        '          level: 2,',
        '        },',
        '      ]}',
        '    />',
        '  </VStack>',
        '  <VStack gap={1}>',
        '    <Text type="supporting" color="secondary">compact</Text>',
        '    <Outline',
        '      density="compact"',
        '      items={[',
        '        {id: "overview", label: "Overview", level: 2},',
        '        {',
        '          id: "installation",',
        '          label: "Installation",',
        '          level: 2,',
        '        },',
        '        {id: "theming", label: "Theming", level: 2},',
        '        {id: "tokens", label: "Tokens", level: 3},',
        '        {',
        '          id: "accessibility",',
        '          label: "Accessibility",',
        '          level: 2,',
        '        },',
        '      ]}',
        '    />',
        '  </VStack>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={4} wrap="wrap">
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              default
            </Text>
            <Outline items={items} />
          </VStack>
          <VStack gap={1}>
            <Text type="supporting" color="secondary">
              compact
            </Text>
            <Outline {...props} items={items} />
          </VStack>
        </HStack>
      ),
    },
    {
      id: 'controlled',
      title: 'Controlled active section',
      description:
        'The app owns activeId: a press or the Next button moves it.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Outline',
        '    items={[',
        '      {id: "overview", label: "Overview", level: 2},',
        '      {id: "installation", label: "Installation", level: 2},',
        '      {id: "theming", label: "Theming", level: 2},',
        '      {id: "tokens", label: "Tokens", level: 3},',
        '      {',
        '        id: "accessibility",',
        '        label: "Accessibility",',
        '        level: 2,',
        '      },',
        '    ]}',
        '    activeId="overview"',
        '    onActiveIdChange={setActiveId}',
        '  />',
        '  <Button',
        '    label="Next section"',
        '    variant="secondary"',
        '    size="sm"',
        '    onClick={() => …}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [activeId = 'overview', setActiveId] = state.useValue(
          'activeId',
          'overview',
        );
        const next =
          items[
            (items.findIndex(item => item.id === activeId) + 1) % items.length
          ]?.id ?? 'overview';
        return (
          <VStack gap={3}>
            <Outline
              {...props}
              items={items}
              activeId={activeId}
              onActiveIdChange={setActiveId}
            />
            <Button
              label="Next section"
              variant="secondary"
              size="sm"
              onClick={() => setActiveId(next)}
            />
          </VStack>
        );
      },
    },
    {
      id: 'navigate-callbacks',
      title: 'Navigate callbacks',
      description:
        'onNavigateEnd reports the arrival; here the app shows that section’s heading.',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Outline',
        '    items={[',
        '      {id: "overview", label: "Overview", level: 2},',
        '      {id: "installation", label: "Installation", level: 2},',
        '      {id: "theming", label: "Theming", level: 2},',
        '      {id: "tokens", label: "Tokens", level: 3},',
        '      {',
        '        id: "accessibility",',
        '        label: "Accessibility",',
        '        level: 2,',
        '      },',
        '    ]}',
        '    activeId="overview"',
        '    onActiveIdChange={() => …}',
        '    onNavigateEnd={setActiveId}',
        '  />',
        '  <Heading level={4}>Overview</Heading>',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [arrived = 'overview', setArrived] = state.useValue(
          'activeId',
          'overview',
        );
        return (
          <VStack gap={3}>
            <Outline
              {...props}
              items={items}
              activeId={arrived}
              onActiveIdChange={() => undefined}
              onNavigateEnd={setArrived}
            />
            <Heading level={4}>
              {items.find(item => item.id === arrived)?.label ?? ''}
            </Heading>
          </VStack>
        );
      },
    },
  ],
  stories: [
    {
      id: 'no-scroll-on-press',
      label: 'No scroll on press, with an offset',
      props: {hasScrollOnClick: false, offset: 64},
    },
    {
      id: 'controlled-tokens-active',
      label: 'Controlled, a nested entry active',
      example: 'controlled',
      props: {activeId: 'tokens'},
    },
    {id: 'empty', label: 'No entries', props: {items: []}},
    {
      id: 'single-item',
      label: 'One entry',
      props: {items: [{id: 'overview', label: 'Overview', level: 2}]},
    },
    {id: 'many-items', label: '40 entries', props: {items: MANY_ITEMS}},
    {
      id: 'all-levels',
      label: 'Every heading level, one to six',
      props: {items: ALL_LEVELS},
    },
    {
      id: 'long-labels',
      label: 'Long labels and an unbroken address',
      props: {items: LONG_ITEMS},
    },
    {
      id: 'long-labels-compact',
      label: 'Long labels, compact',
      props: {items: LONG_ITEMS, density: 'compact'},
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic entries',
      props: {items: NON_LATIN_ITEMS},
    },
    {
      id: 'last-active',
      label: 'Last entry active',
      example: 'controlled',
      props: {activeId: 'accessibility'},
    },
    {
      id: 'unknown-active',
      label: 'Active id not in the list',
      example: 'controlled',
      props: {activeId: 'missing-section'},
    },
    {
      id: 'deepest-active',
      label: 'Deepest level active',
      render: (props, state) => {
        const [activeId = 'level-6', setActiveId] = state.useValue(
          'activeId',
          'level-6',
        );
        return (
          <SampleFrame>
            <Outline
              {...props}
              items={ALL_LEVELS}
              activeId={activeId}
              onActiveIdChange={setActiveId}
            />
          </SampleFrame>
        );
      },
    },
    {
      id: 'long-region-label',
      label: 'Long region name',
      props: {
        label: 'Table of contents for the theming and accessibility guide',
      },
    },
  ],
});
