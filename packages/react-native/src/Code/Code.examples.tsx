// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Blockquote} from '../Blockquote/Blockquote';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Code, type CodeProps} from './Code';
import {CODE_CONTRACT} from './Code.contract';

export const examples = defineExamples<CodeProps>({
  name: 'Code',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: "Inside a caller's React Native Text the code becomes a span of that text: its fill is drawn, but its padding and rounded corners are not (nested RN text has no box). The library's Text takes words only, so library examples set Code beside Text in a wrapping row.",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['color'],
  examples: [
    {
      id: 'default',
      title: 'Inline code',
      props: {...seed<CodeProps>('Code', CODE_CONTRACT)},
      render: props => (
        <Code {...props}>{props.children ?? 'const count = 0'}</Code>
      ),
    },
    {
      id: 'in-prose',
      title: 'Beside prose',
      description: 'A short term in a row of body text.',
      props: {children: 'useAstryx()'},
      source: [
        '<HStack',
        '  gap={1}',
        '  vAlign="center"',
        '  wrap="wrap"',
        '>',
        '  <Text>Read the theme with</Text>',
        '  <Code>useAstryx()</Code>',
        '  <Text>inside a component.</Text>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={1} vAlign="center" wrap="wrap">
          <Text>Read the theme with</Text>
          <Code {...props}>{props.children ?? 'useAstryx()'}</Code>
          <Text>inside a component.</Text>
        </HStack>
      ),
    },
    {
      id: 'inherit',
      title: "Inherit an owner's colour and size",
      description:
        "Inside an owner (here a quote), 'inherit' takes its colour and size.",
      props: {children: 'npm test', color: 'inherit', size: 'inherit'},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Code>npm test</Code>',
        '  <Blockquote>',
        '    <HStack gap={1} vAlign="center" wrap="wrap">',
        '      <Text type="inherit" color="inherit">Run</Text>',
        '      <Code color="inherit" size="inherit">npm test</Code>',
        '    </HStack>',
        '  </Blockquote>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={3}>
          <Code>{props.children ?? 'npm test'}</Code>
          <Blockquote>
            <HStack gap={1} vAlign="center" wrap="wrap">
              <Text type="inherit" color="inherit">
                Run
              </Text>
              <Code {...props}>{props.children ?? 'npm test'}</Code>
            </HStack>
          </Blockquote>
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'long',
      label: 'Long code, wraps',
      props: {
        children:
          'const quarterlyRevenueGrowthRate = computeGrowth(previousQuarterRevenue, currentQuarterRevenue, {currency: "USD"})',
      },
    },
    {
      id: 'long-word',
      label: 'A long unbroken URL',
      props: {
        children:
          'https://example.com/api/v2/workspaces/finance-europe/reports/2026-q3/revenue-by-region-and-segment.json',
      },
    },
    {
      id: 'multi-line',
      label: 'Two lines',
      props: {children: 'const count = 0;\ncount += 1;'},
    },
    {id: 'one-character', label: 'One character', props: {children: '='}},
    {id: 'empty', label: 'Empty', props: {children: ''}},
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {children: 'const 问候 = "مرحبا بالعالم"'},
    },
    {
      id: 'symbols',
      label: 'Symbols and emoji',
      props: {children: '<>{}[]()=>&&||?? ✅'},
    },
    {
      id: 'inherit-standalone',
      label: 'Inherit with no owner',
      props: {color: 'inherit', size: 'inherit'},
    },
    {
      id: 'in-prose-long',
      label: 'Long term beside prose',
      example: 'in-prose',
      props: {children: 'useAstryxThemeWithFallbackForTheCurrentColorScheme()'},
    },
    {
      id: 'in-prose-secondary',
      label: 'Secondary, beside prose',
      example: 'in-prose',
      props: {color: 'secondary'},
    },
    {
      id: 'inherit-long',
      label: 'Inherit, long command in a quote',
      example: 'inherit',
      props: {
        children:
          'npm test -- --runInBand --coverage packages/react-native/src/Code',
      },
    },
  ],
});
