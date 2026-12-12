// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Citation, type CitationProps} from './Citation';
import {CITATION_CONTRACT} from './Citation.contract';
import {StackItem} from '../Stack/StackItem';

/** A script URL the navigation rule rejects (built at run time so it is never a literal script URL). */
const REJECTED_URL = `${'javascript'}:void(0)`;

const SOURCES = [
  {title: 'Astryx Design', url: 'https://example.com/astryx'},
  {title: 'React Native accessibility', url: 'https://example.com/rn-a11y'},
  {
    title:
      'A very long source title that is cut with an ellipsis at the chip width',
    url: 'https://example.com/long',
  },
] as const;

export const examples = defineExamples<CitationProps>({
  name: 'Citation',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "The number badge sits beside a line of text, not raised inside it like the web's superscript: React Native text cannot hold a pressable view inline.",
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant'],
  examples: [
    {
      id: 'default',
      title: 'Citation',
      props: {...seed<CitationProps>('Citation', CITATION_CONTRACT)},
      render: props => (
        <Citation
          {...props}
          source={props.source ?? SOURCES[0]}
          number={props.number ?? 1}
        />
      ),
    },
    {
      id: 'labels',
      title: 'Label chips after a claim',
      description:
        'The source title adds context; a long one is cut at the chip width.',
      props: {variant: 'label'},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <Text>Tokens resolve per theme and mode at runtime.</Text>',
        '  <HStack gap={1} wrap="wrap">',
        '    <Citation',
        '      variant="label"',
        '      source={{',
        '        title: "Astryx Design",',
        '        url: "https://example.com/astryx",',
        '      }}',
        '      number={1}',
        '    />',
        '    <Citation',
        '      variant="label"',
        '      source={{',
        '        title: "React Native accessibility",',
        '        url: "https://example.com/rn-a11y",',
        '      }}',
        '      number={2}',
        '    />',
        '    <Citation',
        '      variant="label"',
        '      source={{',
        '        title: "A very long source title that is cut with an ellipsis at the chip width",',
        '        url: "https://example.com/long",',
        '      }}',
        '      number={3}',
        '    />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          <Text>Tokens resolve per theme and mode at runtime.</Text>
          <HStack gap={1} wrap="wrap">
            {SOURCES.map((source, index) => (
              <Citation
                key={source.url}
                {...props}
                source={source}
                number={index + 1}
              />
            ))}
          </HStack>
        </VStack>
      ),
    },
    {
      id: 'numbers',
      title: 'Numbered references',
      description:
        'Compact badges, like footnotes; each is named by its number and title.',
      props: {variant: 'number'},
      source: [
        '<HStack',
        '  gap={1}',
        '>',
        '  <StackItem size="fill">',
        '    <Text>Screen readers read each control by name.</Text>',
        '  </StackItem>',
        '  <StackItem crossAlignSelf="end">',
        '    <HStack gap={1}>',
        '      <Citation',
        '        variant="number"',
        '        source={{',
        '          title: "Astryx Design",',
        '          url: "https://example.com/astryx",',
        '        }}',
        '        number={1}',
        '      />',
        '      <Citation',
        '        variant="number"',
        '        source={{',
        '          title: "React Native accessibility",',
        '          url: "https://example.com/rn-a11y",',
        '        }}',
        '        number={2}',
        '      />',
        '    </HStack>',
        '  </StackItem>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        // React Native text cannot hold a view inline, so the badges follow the sentence's last line at its end (the
        // sentence shrinks beside them) instead of wrapping onto a line of their own (visual audit VA-18).
        <HStack gap={1}>
          <StackItem size="fill">
            <Text>Screen readers read each control by name.</Text>
          </StackItem>
          <StackItem crossAlignSelf="end">
            <HStack gap={1}>
              {SOURCES.slice(0, 2).map((source, index) => (
                <Citation
                  key={source.url}
                  {...props}
                  source={source}
                  number={index + 1}
                />
              ))}
            </HStack>
          </StackItem>
        </HStack>
      ),
    },
  ],
  stories: [
    {
      id: 'rejected-url',
      label: 'Rejected link (script URL)',
      props: {source: {title: 'Rejected destination', url: REJECTED_URL}},
    },
    {
      id: 'long-title',
      label: 'Long title, cut at the chip width',
      props: {
        source: {
          title:
            'How design tokens resolve per theme and mode at runtime, with notes on fallbacks, overrides and platform differences',
          url: 'https://example.com/tokens',
        },
      },
    },
    {
      id: 'url-as-title',
      label: 'A long URL as the title',
      props: {
        source: {
          title:
            'https://example.com/docs/architecture/design-tokens/resolution-per-theme-and-mode',
          url: 'https://example.com/docs',
        },
      },
    },
    {
      id: 'long-word',
      label: 'A very long word',
      props: {
        source: {
          title: 'Donaudampfschifffahrtsgesellschaftskapitänswitwenrente',
          url: 'https://example.com/de',
        },
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        source: {
          title: '设计系统文档 · وثائق النظام',
          url: 'https://example.com/zh',
        },
      },
    },
    {
      id: 'short-title',
      label: 'One-letter title',
      props: {source: {title: 'A', url: 'https://example.com/a'}},
    },
    {
      id: 'no-url',
      label: 'No link',
      props: {source: {title: 'Printed handbook, page 12'}},
    },
    {
      id: 'favicon',
      label: 'With a favicon',
      props: {
        source: {
          title: 'Astryx Design',
          url: 'https://example.com/astryx',
          src: 'https://example.com/favicon.png',
        },
      },
    },
    {id: 'zero', label: 'Number 0', props: {number: 0}},
    {id: 'large-number', label: 'Number 1,284', props: {number: 1284}},
    {
      id: 'number-large',
      label: 'Numbered badge, 1,284',
      props: {variant: 'number', number: 1284},
    },
    {
      id: 'number-long-title',
      label: 'Numbered badge with a long title',
      props: {
        variant: 'number',
        source: {
          title:
            'How design tokens resolve per theme and mode at runtime, with notes on fallbacks, overrides and platform differences',
          url: 'https://example.com/tokens',
        },
      },
    },
    {
      id: 'number-no-url',
      label: 'Numbered badge, no link',
      props: {variant: 'number', source: {title: 'Printed handbook, page 12'}},
    },
    {
      id: 'number-rejected-url',
      label: 'Numbered badge, rejected link',
      props: {
        variant: 'number',
        source: {title: 'Rejected destination', url: REJECTED_URL},
      },
    },
    {
      id: 'many',
      label: 'Twenty citations, wrapping',
      render: props => (
        <HStack gap={1} wrap="wrap">
          {Array.from({length: 20}, (_, i) => (
            <Citation
              key={i}
              {...props}
              source={{
                title: `Source ${i + 1}`,
                url: `https://example.com/source-${i + 1}`,
              }}
              number={i + 1}
            />
          ))}
        </HStack>
      ),
    },
    {
      id: 'many-numbers',
      label: 'Twenty numbered badges, wrapping',
      render: props => (
        <HStack gap={1} wrap="wrap">
          {Array.from({length: 20}, (_, i) => (
            <Citation
              key={i}
              {...props}
              variant="number"
              source={{
                title: `Source ${i + 1}`,
                url: `https://example.com/source-${i + 1}`,
              }}
              number={i + 1}
            />
          ))}
        </HStack>
      ),
    },
  ],
});
