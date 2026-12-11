// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading, type HeadingProps} from './Heading';
import {HEADING_CONTRACT} from './Heading.contract';

const TITLES = [
  'Workspace guide',
  'Plan your week',
  'Review priorities',
  'Team rituals',
  'Meeting notes',
  'Reference details',
] as const;

export const examples = defineExamples<HeadingProps>({
  name: 'Heading',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'level and accessibilityLevel are not conveyed to screen readers: React Native 0.88 has no heading-level accessibility property, so VoiceOver and TalkBack get the header role only',
    },
    {
      kind: 'platform',
      text: 'maxLines truncation shows no tooltip with the full words (core shows one on hover; touch has no hover); the full words stay the accessible text',
    },
    {
      kind: 'missing',
      text: "justify='end' moves the heading block to the end edge, but the lines of a wrapped multi-line heading keep natural alignment: React Native textAlign has no logical end value",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['level'],
  examples: [
    {
      id: 'default',
      title: 'Section heading',
      // demoDefaults are empty for Heading; level is required, so the example supplies it.
      props: {...seed<HeadingProps>('Heading', HEADING_CONTRACT), level: 2},
      source: [
        '<Heading',
        '  level={2}',
        '>',
        '  Plan your week',
        '</Heading>',
      ].join('\n'),
      render: props => (
        <Heading {...props} level={props.level ?? 2}>
          {props.children ?? 'Plan your week'}
        </Heading>
      ),
    },
    {
      id: 'levels',
      title: 'Levels 1–6',
      props: {},
      source: [
        '<>',
        '  <Heading',
        '    level={1}',
        '  >',
        '    Workspace guide',
        '  </Heading>',
        '  <Heading',
        '    level={2}',
        '  >',
        '    Plan your week',
        '  </Heading>',
        '  <Heading',
        '    level={3}',
        '  >',
        '    Review priorities',
        '  </Heading>',
        '  <Heading',
        '    level={4}',
        '  >',
        '    Team rituals',
        '  </Heading>',
        '  <Heading',
        '    level={5}',
        '  >',
        '    Meeting notes',
        '  </Heading>',
        '  <Heading',
        '    level={6}',
        '  >',
        '    Reference details',
        '  </Heading>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          {TITLES.map((title, index) => (
            <Heading
              key={title}
              {...props}
              level={(index + 1) as HeadingProps['level']}>
              {title}
            </Heading>
          ))}
        </View>
      ),
    },
    {
      id: 'display',
      title: 'Display types',
      description:
        'type swaps the level styling for the display scale; the element stays a heading.',
      props: {level: 1},
      source: [
        '<>',
        '  <Heading',
        '    level={1}',
        '    type="display-1"',
        '  >',
        '    Make space.',
        '  </Heading>',
        '  <Heading',
        '    level={1}',
        '    type="display-2"',
        '  >',
        '    Make space.',
        '  </Heading>',
        '  <Heading',
        '    level={1}',
        '    type="display-3"',
        '  >',
        '    Make space.',
        '  </Heading>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          {(['display-1', 'display-2', 'display-3'] as const).map(type => (
            <Heading key={type} {...props} level={props.level ?? 1} type={type}>
              Make space.
            </Heading>
          ))}
        </View>
      ),
    },
    {
      id: 'outline-level',
      title: 'Visual level differs from the outline',
      description:
        'accessibilityLevel={2} on a level-4 look; React Native cannot expose the outline level (see gaps).',
      props: {level: 4, accessibilityLevel: 2},
      source: [
        '<Heading',
        '  level={4}',
        '  accessibilityLevel={2}',
        '>',
        '  Team rituals',
        '</Heading>',
      ].join('\n'),
      render: props => (
        <Heading {...props} level={props.level ?? 4}>
          Team rituals
        </Heading>
      ),
    },
    {
      id: 'colors-and-weight',
      title: 'Colour and weight',
      props: {level: 3, weight: 'normal'},
      source: [
        '<>',
        '  <Heading',
        '    level={3}',
        '    weight="normal"',
        '    color="primary"',
        '  >',
        '    primary heading',
        '  </Heading>',
        '  <Heading',
        '    level={3}',
        '    weight="normal"',
        '    color="secondary"',
        '  >',
        '    secondary heading',
        '  </Heading>',
        '  <Heading',
        '    level={3}',
        '    weight="normal"',
        '    color="disabled"',
        '  >',
        '    disabled heading',
        '  </Heading>',
        '  <Heading',
        '    level={3}',
        '    weight="normal"',
        '    color="placeholder"',
        '  >',
        '    placeholder heading',
        '  </Heading>',
        '  <Heading',
        '    level={3}',
        '    weight="normal"',
        '    color="accent"',
        '  >',
        '    accent heading',
        '  </Heading>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          {(
            [
              'primary',
              'secondary',
              'disabled',
              'placeholder',
              'accent',
            ] as const
          ).map(color => (
            <Heading
              key={color}
              {...props}
              level={props.level ?? 3}
              color={color}>{`${color} heading`}</Heading>
          ))}
        </View>
      ),
    },
    {
      id: 'justify',
      title: 'Justification',
      props: {level: 4},
      source: [
        '<>',
        '  <Heading',
        '    level={4}',
        '    justify="start"',
        '  >',
        '    start aligned',
        '  </Heading>',
        '  <Heading',
        '    level={4}',
        '    justify="center"',
        '  >',
        '    center aligned',
        '  </Heading>',
        '  <Heading',
        '    level={4}',
        '    justify="end"',
        '  >',
        '    end aligned',
        '  </Heading>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          {(['start', 'center', 'end'] as const).map(justify => (
            <Heading
              key={justify}
              {...props}
              level={props.level ?? 4}
              justify={justify}>{`${justify} aligned`}</Heading>
          ))}
        </View>
      ),
    },
  ],
  stories: [
    {
      id: 'strikethrough',
      label: 'Strikethrough',
      props: {hasStrikethrough: true},
    },
    {
      id: 'truncated',
      label: 'Truncated',
      props: {
        maxLines: 1,
        children:
          'A heading long enough to be cut with an ellipsis on a narrow phone screen',
      },
    },
    {
      id: 'colors-and-weight-bold',
      label: 'Colours, bold',
      example: 'colors-and-weight',
      props: {weight: 'bold'},
    },
    {
      id: 'long-wrapping',
      label: 'Long heading, wraps to several lines',
      props: {
        children:
          'Everything you need to plan the quarterly offsite: venues, travel, budgets, agendas and the follow-up survey',
      },
    },
    {
      id: 'two-lines',
      label: 'Cut after two lines',
      props: {
        maxLines: 2,
        children:
          'Everything you need to plan the quarterly offsite: venues, travel, budgets, agendas and the follow-up survey',
      },
    },
    {
      id: 'unbroken-url',
      label: 'One long unbroken URL',
      props: {
        children:
          'https://example.com/workspace/guides/planning/quarterly-offsite-checklist-2026',
      },
    },
    {id: 'cjk', label: 'Chinese', props: {children: '李小龍的武術哲學'}},
    {id: 'arabic', label: 'Arabic', props: {children: 'مرحبا بالعالم'}},
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {children: 'Roadmap 路线图 خريطة الطريق'},
    },
    {id: 'empty', label: 'Empty text', props: {children: ''}},
    {
      id: 'level-1-long',
      label: 'Level 1, long',
      props: {
        level: 1,
        children:
          'Everything you need to plan the quarterly offsite this spring',
      },
    },
    {
      id: 'level-6-long',
      label: 'Level 6, long',
      props: {
        level: 6,
        children:
          'Everything you need to plan the quarterly offsite this spring',
      },
    },
    {
      id: 'display-long',
      label: 'Display type, long',
      props: {
        level: 1,
        type: 'display-1',
        children: 'Make space for the work that matters most',
      },
    },
    {
      id: 'inherit-colour',
      label: 'Inherited colour',
      props: {color: 'inherit'},
    },
    {
      id: 'strikethrough-truncated',
      label: 'Strikethrough and truncated',
      props: {
        hasStrikethrough: true,
        maxLines: 1,
        children:
          'A cancelled agenda item long enough to be cut with an ellipsis',
      },
    },
    {
      id: 'centred-multi-line',
      label: 'Centred, several lines',
      props: {
        justify: 'center',
        children:
          'Everything you need to plan the quarterly offsite: venues, travel and budgets',
      },
    },
    {
      id: 'end-multi-line',
      label: 'End, several lines',
      props: {
        justify: 'end',
        children:
          'Everything you need to plan the quarterly offsite: venues, travel and budgets',
      },
    },
    {
      id: 'every-weight',
      label: 'Every weight',
      render: props => (
        <View>
          {(['normal', 'medium', 'semibold', 'bold'] as const).map(weight => (
            <Heading
              key={weight}
              {...props}
              level={props.level ?? 2}
              weight={weight}>{`${weight} weight`}</Heading>
          ))}
        </View>
      ),
    },
  ],
});
