// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text, type TextProps} from './Text';
import {TEXT_CONTRACT} from './Text.contract';

const SENTENCE = 'The quick brown fox jumps over the lazy dog.';
const LONG =
  'Release notes for the spring update cover the new review flow, faster search, offline drafts and a long list of smaller fixes across the app.';

export const examples = defineExamples<TextProps>({
  name: 'Text',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'hasShrinkToFit shrinks on iOS and Android only; react-native-web cuts the line with an ellipsis instead (it has no shrink-to-fit), and it never shrinks below the 1× type size for large-text readers',
    },
    {
      kind: 'platform',
      text: 'maxLines truncation shows no tooltip with the full words (core shows one on hover; touch has no hover); the full words stay the accessible text',
    },
    {
      kind: 'missing',
      text: "justify='end' moves the text block to the end edge, but the lines of a wrapped multi-line block keep natural alignment: React Native textAlign has no logical end value",
    },
  ],
  nativeAdditions: ['shrink to fit'],
  platforms: ['ios', 'android'],
  grid: ['type', 'color'],
  examples: [
    {
      id: 'default',
      title: 'Body text',
      props: {...seed<TextProps>('Text', TEXT_CONTRACT)},
      render: props => <Text {...props}>{props.children ?? SENTENCE}</Text>,
    },
    {
      id: 'types',
      title: 'Semantic types',
      description:
        'Each type takes size, weight and line height from the theme.',
      props: {},
      source: [
        '<>',
        '  <Text',
        '    type="body"',
        '  >',
        '    body: Make space.',
        '  </Text>',
        '  <Text',
        '    type="large"',
        '  >',
        '    large: Make space.',
        '  </Text>',
        '  <Text',
        '    type="label"',
        '  >',
        '    label: Make space.',
        '  </Text>',
        '  <Text',
        '    type="supporting"',
        '  >',
        '    supporting: Make space.',
        '  </Text>',
        '  <Text',
        '    type="code"',
        '  >',
        '    code: Make space.',
        '  </Text>',
        '  <Text',
        '    type="display-3"',
        '  >',
        '    display-3: Make space.',
        '  </Text>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          {(
            [
              'body',
              'large',
              'label',
              'supporting',
              'code',
              'display-3',
            ] as const
          ).map(type => (
            <Text
              key={type}
              {...props}
              type={type}>{`${type}: Make space.`}</Text>
          ))}
        </View>
      ),
    },
    {
      id: 'colors',
      title: 'Colours',
      props: {},
      source: [
        '<>',
        '  <Text',
        '    color="primary"',
        '  >',
        '    primary text',
        '  </Text>',
        '  <Text',
        '    color="secondary"',
        '  >',
        '    secondary text',
        '  </Text>',
        '  <Text',
        '    color="disabled"',
        '  >',
        '    disabled text',
        '  </Text>',
        '  <Text',
        '    color="placeholder"',
        '  >',
        '    placeholder text',
        '  </Text>',
        '  <Text',
        '    color="accent"',
        '  >',
        '    accent text',
        '  </Text>',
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
            <Text key={color} {...props} color={color}>{`${color} text`}</Text>
          ))}
        </View>
      ),
    },
    {
      id: 'overrides',
      title: 'Size and weight overrides',
      description:
        "Prefer a semantic type; overrides keep the type's other properties.",
      props: {type: 'body', size: 'lg', weight: 'semibold'},
      source: [
        '<Text',
        '  type="body"',
        '  size="lg"',
        '  weight="semibold"',
        '>',
        '  The quick brown fox jumps over the lazy dog.',
        '</Text>',
      ].join('\n'),
      render: props => <Text {...props}>{SENTENCE}</Text>,
    },
    {
      id: 'truncation',
      title: 'Truncated to two lines',
      props: {maxLines: 2},
      source: [
        '<Text',
        '  maxLines={2}',
        '>',
        '  Release notes for the spring update cover the new review flow, faster search, offline drafts and a long list of smaller fixes across the app.',
        '</Text>',
      ].join('\n'),
      render: props => <Text {...props}>{LONG}</Text>,
    },
    {
      id: 'justify',
      title: 'Justification',
      props: {},
      source: [
        '<>',
        '  <Text',
        '    justify="start"',
        '  >',
        '    start aligned',
        '  </Text>',
        '  <Text',
        '    justify="center"',
        '  >',
        '    center aligned',
        '  </Text>',
        '  <Text',
        '    justify="end"',
        '  >',
        '    end aligned',
        '  </Text>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          {(['start', 'center', 'end'] as const).map(justify => (
            <Text
              key={justify}
              {...props}
              justify={justify}>{`${justify} aligned`}</Text>
          ))}
        </View>
      ),
    },
  ],
  stories: [
    {
      id: 'shrinks-to-fit',
      label: 'Shrinks to fit one line',
      props: {
        hasShrinkToFit: true,
        minimumScale: 0.5,
        children: 'Supercalifragilisticexpialidocious',
      },
    },
    {
      id: 'strikethrough',
      label: 'Strikethrough',
      props: {hasStrikethrough: true},
    },
    {
      id: 'tabular-numbers',
      label: 'Tabular numbers',
      props: {hasTabularNumbers: true, children: '1,234.50 · 98,765.00'},
    },
    {
      id: 'truncated',
      label: 'Truncated to one line',
      props: {maxLines: 1, children: LONG},
    },
    {
      id: 'overrides-small-bold',
      label: 'Small and bold',
      example: 'overrides',
      props: {size: 'sm', weight: 'bold'},
    },
    {id: 'empty', label: 'Empty string', props: {children: ''}},
    {
      id: 'long-paragraph',
      label: 'Long paragraph',
      props: {
        children: `${LONG} ${LONG} The team will keep collecting feedback through the beta channel and publish a follow-up note once the remaining issues are closed.`,
      },
    },
    {
      id: 'multi-line',
      label: 'Line breaks in the text',
      props: {
        children:
          'Shipping address\n221B Baker Street\nLondon NW1 6XE\nUnited Kingdom',
      },
    },
    {
      id: 'unbroken',
      label: 'One long unbroken URL',
      props: {
        children:
          'https://example.com/releases/spring-update/notes/review-flow-search-offline-drafts-and-fixes',
      },
    },
    {
      id: 'unbroken-truncated',
      label: 'Unbroken URL truncated to one line',
      props: {
        maxLines: 1,
        children:
          'https://example.com/releases/spring-update/notes/review-flow-search-offline-drafts-and-fixes',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {children: 'مرحبا بالعالم، هذه ملاحظات إصدار تحديث الربيع.'},
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {children: '李小龍是一位武术家和演员，他的电影影响了几代人。'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts and numbers',
      props: {
        children: 'Order 1,204 for 李小龍 · مرحبا بالعالم · ships Friday',
      },
    },
    {id: 'smallest-size', label: 'Smallest size', props: {size: '4xs'}},
    {id: 'largest-size', label: 'Largest size', props: {size: '4xl'}},
    {
      id: 'display-long',
      label: 'Largest display type, long text',
      props: {type: 'display-1', children: LONG},
    },
    {
      id: 'display-truncated',
      label: 'Largest display type, two lines',
      props: {type: 'display-1', maxLines: 2, children: LONG},
    },
    {
      id: 'code-long',
      label: 'Long line of code',
      props: {
        type: 'code',
        children:
          'const response = await fetch(`https://example.com/api/v2/projects/${projectId}/releases?include=notes,assets`);',
      },
    },
    {
      id: 'center-long',
      label: 'Centred, several lines',
      props: {justify: 'center', children: LONG},
    },
    {
      id: 'end-long',
      label: 'End-aligned, several lines',
      props: {justify: 'end', children: LONG},
    },
    {
      id: 'disabled-strikethrough',
      label: 'Disabled colour with strikethrough',
      props: {color: 'disabled', hasStrikethrough: true},
    },
    {
      id: 'tabular-truncated',
      label: 'Tabular numbers, truncated',
      props: {
        hasTabularNumbers: true,
        maxLines: 1,
        children:
          '1,234,567,890.50 · 98,765,432,100.00 · 12,345,678,901.25 · 0.00',
      },
    },
    {
      id: 'zero-max-lines',
      label: 'maxLines of zero',
      props: {maxLines: 0, children: LONG},
    },
  ],
});
