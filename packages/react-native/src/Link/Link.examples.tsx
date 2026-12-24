// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {RouterSample} from './internal/RouterSample';
import {Link, type LinkProps} from './Link';
import {LINK_CONTRACT} from './Link.contract';

export const examples = defineExamples<LinkProps>({
  name: 'Link',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "icon is leading only: core's anatomy also has a trailing icon (an arrow after the words), not offered yet",
    },
    {
      kind: 'missing',
      text: 'A Link does not flow inside a paragraph: React Native lays out inline runs only within one Text and library Text takes words only, so a link is its own box (display="inline" shrink-wraps it, "block" takes the line).',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['color'],
  examples: [
    {
      id: 'default',
      title: 'Link',
      description:
        'Presses go through the app router; the line below shows the route.',
      props: {...seed<LinkProps>('Link', LINK_CONTRACT), isStandalone: true},
      source: [
        '// RouterSample is the doc site’s in-memory router (it records the last href it was given), not a library component.',
        '<RouterSample>',
        '  <Link href="#" isStandalone>Learn more</Link>',
        '</RouterSample>',
      ].join('\n'),
      render: props => (
        <RouterSample>
          <Link {...props}>{props.children ?? 'Learn more'}</Link>
        </RouterSample>
      ),
    },
    {
      id: 'beside-text',
      title: 'Standalone beside text',
      description: 'An underline marks the link beside plain words.',
      props: {isStandalone: true, hasUnderline: true},
      source: [
        '// RouterSample is the doc site’s in-memory router (it records the last href it was given), not a library component.',
        '<RouterSample>',
        '  <HStack gap={2} vAlign="center" wrap="wrap">',
        '    <Text type="supporting">Need help with billing?</Text>',
        '    <Link isStandalone hasUnderline href="/help/billing">',
        '      Contact support',
        '    </Link>',
        '  </HStack>',
        '</RouterSample>',
      ].join('\n'),
      render: props => (
        <RouterSample>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text type="supporting">Need help with billing?</Text>
            <Link {...props} href="/help/billing">
              Contact support
            </Link>
          </HStack>
        </RouterSample>
      ),
    },
    {
      id: 'sizes-and-lines',
      title: 'Sizes and truncation',
      props: {isStandalone: true},
      source: [
        '// RouterSample is the doc site’s in-memory router (it records the last href it was given), not a library component.',
        '<RouterSample>',
        '  <VStack gap={2}>',
        '    <Link isStandalone href="/a" size="sm">Small link</Link>',
        '    <Link isStandalone href="/b" size="lg" weight="bold">',
        '      Large bold link',
        '    </Link>',
        '    <Link isStandalone href="/c" maxLines={1}>',
        '      A very long link that is cut to one line with an ellipsis instead of wrapping',
        '    </Link>',
        '  </VStack>',
        '</RouterSample>',
      ].join('\n'),
      render: props => (
        <RouterSample>
          <VStack gap={2}>
            <Link {...props} href="/a" size="sm">
              Small link
            </Link>
            <Link {...props} href="/b" size="lg" weight="bold">
              Large bold link
            </Link>
            <Link {...props} href="/c" maxLines={1}>
              A very long link that is cut to one line with an ellipsis instead
              of wrapping
            </Link>
          </VStack>
        </RouterSample>
      ),
    },
  ],
  stories: [
    {
      id: 'leading-icon',
      label: 'With a leading icon',
      props: {icon: 'chevronLeft', children: 'All orders'},
    },
    {id: 'underlined', label: 'Underlined', props: {hasUnderline: true}},
    {
      id: 'external',
      label: 'External',
      props: {href: 'https://example.com/guide', isExternalLink: true},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'secondary',
      label: 'Secondary',
      props: {color: 'secondary', weight: 'semibold'},
    },
    {id: 'block', label: 'Block display', props: {display: 'block'}},
    {
      id: 'tooltip',
      label: 'With a tooltip',
      props: {tooltip: 'Opens the release notes'},
    },
    {
      id: 'long-label',
      label: 'Long label, wraps',
      props: {
        children:
          'Read the full migration guide for moving every saved project and shared folder to the new workspace',
      },
    },
    {
      id: 'long-label-two-lines',
      label: 'Long label, cut at two lines',
      props: {
        maxLines: 2,
        children:
          'Read the full migration guide for moving every saved project, shared folder and archived report to the new workspace before the end of the month',
      },
    },
    {
      id: 'long-url',
      label: 'One long unbroken address',
      props: {
        href: 'https://docs.example.com/guides/migration',
        children:
          'https://docs.example.com/guides/migration/workspaces/shared-folders/archived-reports/2026-edition',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese text',
      props: {children: '李小龍的武術筆記'},
    },
    {id: 'arabic', label: 'Arabic text', props: {children: 'مرحبا بالعالم'}},
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {children: 'Notes from 李小龍 and مرحبا بالعالم in one link'},
    },
    {id: 'single-character', label: 'One character', props: {children: '?'}},
    {id: 'empty', label: 'Empty text', props: {children: ''}},
    {id: 'inline', label: 'Not standalone', props: {isStandalone: false}},
    {
      id: 'external-long',
      label: 'External, long label',
      props: {
        href: 'https://example.com/guide',
        isExternalLink: true,
        children:
          'Open the accessibility guidelines for colour contrast and text sizes in a new window',
      },
    },
    {
      id: 'external-disabled',
      label: 'External, disabled',
      props: {
        href: 'https://example.com/guide',
        isExternalLink: true,
        isDisabled: true,
      },
    },
    {
      id: 'underlined-disabled',
      label: 'Underlined, disabled',
      props: {hasUnderline: true, isDisabled: true},
    },
    {id: 'smallest-size', label: 'Smallest size', props: {size: '4xs'}},
    {
      id: 'largest-size-bold',
      label: 'Largest size, bold',
      props: {size: '4xl', weight: 'bold'},
    },
    {
      id: 'block-long-tooltip',
      label: 'Block, long label and tooltip',
      props: {
        display: 'block',
        tooltip: 'Opens the release notes',
        children:
          'Everything that changed in this release, grouped by area and ordered by impact',
      },
    },
  ],
});
