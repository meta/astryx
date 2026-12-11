// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import {ADDITION_ICON_NAMES, CORE_ICON_NAMES} from '../icons/registry';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Icon, type IconProps} from './Icon';
import {ICON_CONTRACT} from './Icon.contract';

export const examples = defineExamples<IconProps>({
  name: 'Icon',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "color='tertiary' draws color.iconSecondary: the resolved themes define no tertiary icon token",
    },
    {
      kind: 'missing',
      text: "Under the core default theme the built-in names draw Neutral's Lucide masks, an approximation of core's own minimal heroicons-style SVG fallbacks, which have no raster here",
    },
    {
      kind: 'missing',
      text: 'Under a theme with no icon set at all (a custom theme the library has no masks for) a built-in name draws an empty frame of the icon size, not the development error core’s spec asks for: platform symbols (SF Symbols, Material Symbols) are not built in this exploration',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size', 'color'],
  examples: [
    {
      id: 'default',
      title: 'Search icon',
      props: {...seed<IconProps>('Icon', ICON_CONTRACT)},
      render: props => <Icon {...props} icon={props.icon ?? 'search'} />,
    },
    {
      id: 'sizes',
      title: 'Sizes',
      description:
        'xsm, sm, md and lg (12, 16, 20, 24 at default text size) grow with the text-size setting.',
      props: {icon: 'calendar'},
      source: [
        '<HStack',
        '  gap={3}',
        '  vAlign="center"',
        '>',
        '  <Icon icon="calendar" size="xsm" />',
        '  <Icon icon="calendar" size="sm" />',
        '  <Icon icon="calendar" size="md" />',
        '  <Icon icon="calendar" size="lg" />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} vAlign="center">
          {(['xsm', 'sm', 'md', 'lg'] as const).map(size => (
            <Icon
              key={size}
              {...props}
              icon={props.icon ?? 'calendar'}
              size={size}
            />
          ))}
        </HStack>
      ),
    },
    {
      id: 'fixed-size',
      title: 'Fixed at every text size',
      description:
        "scalesWithText={false}: only for a glyph in a fixed-size control that itself doesn't grow (like Apple Maps' floating controls); otherwise let icons scale. Give that control the Large Content Viewer (largeContentProps), so a long press at AX sizes shows the glyph and label enlarged.",
      props: {icon: 'search', size: 'md', scalesWithText: false},
      render: props => <Icon {...props} icon={props.icon ?? 'search'} />,
    },
    {
      id: 'status',
      title: 'Meaningful status icons',
      description:
        'A standalone status glyph carries a label, so screen readers name it.',
      props: {},
      source: [
        '<HStack',
        '  gap={3}',
        '  vAlign="center"',
        '>',
        '  <Icon icon="success" color="success" label="Passed" />',
        '  <Icon',
        '    icon="warning"',
        '    color="warning"',
        '    label="Needs attention"',
        '  />',
        '  <Icon icon="error" color="error" label="Failed" />',
        '  <Icon icon="info" color="info" label="Information" />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} vAlign="center">
          <Icon {...props} icon="success" color="success" label="Passed" />
          <Icon
            {...props}
            icon="warning"
            color="warning"
            label="Needs attention"
          />
          <Icon {...props} icon="error" color="error" label="Failed" />
          <Icon {...props} icon="info" color="info" label="Information" />
        </HStack>
      ),
    },
    {
      id: 'beside-text',
      title: 'Decorative, beside text',
      props: {icon: 'clock', color: 'secondary', size: 'sm'},
      source: [
        '<HStack',
        '  gap={1}',
        '  vAlign="center"',
        '>',
        '  <Icon icon="clock" color="secondary" size="sm" />',
        '  <Text type="supporting">Updated 5 minutes ago</Text>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={1} vAlign="center">
          <Icon {...props} icon={props.icon ?? 'clock'} />
          <Text type="supporting">Updated 5 minutes ago</Text>
        </HStack>
      ),
    },
    {
      id: 'right-to-left',
      title: 'Mirrored under right-to-left',
      description: 'Directional icons mirror; check does not.',
      props: {icon: 'chevronRight'},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <HStack gap={3} vAlign="center">',
        '    <Text type="supporting" color="secondary">LTR</Text>',
        '    <Icon icon="chevronRight" />',
        '    <Icon icon="externalLink" />',
        '    <Icon icon="check" />',
        '  </HStack>',
        '  <InternationalizationProvider locale="ar" dir="rtl">',
        '    <HStack gap={3} vAlign="center">',
        '      <Text type="supporting" color="secondary">RTL</Text>',
        '      <Icon icon="chevronRight" />',
        '      <Icon icon="externalLink" />',
        '      <Icon icon="check" />',
        '    </HStack>',
        '  </InternationalizationProvider>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          <HStack gap={3} vAlign="center">
            <Text type="supporting" color="secondary">
              LTR
            </Text>
            <Icon {...props} icon={props.icon ?? 'chevronRight'} />
            <Icon {...props} icon="externalLink" />
            <Icon {...props} icon="check" />
          </HStack>
          <InternationalizationProvider locale="ar" dir="rtl">
            <HStack gap={3} vAlign="center">
              <Text type="supporting" color="secondary">
                RTL
              </Text>
              <Icon {...props} icon={props.icon ?? 'chevronRight'} />
              <Icon {...props} icon="externalLink" />
              <Icon {...props} icon="check" />
            </HStack>
          </InternationalizationProvider>
        </VStack>
      ),
    },
    {
      id: 'everyday-icons',
      title: 'Everyday icons',
      description:
        'Names core does not define (Lucide masks; SF Symbols on the platform icon source).',
      props: {},
      source: [
        '<HStack',
        '  gap={3}',
        '  wrap="wrap"',
        '>',
        '  <VStack gap={1} hAlign="center">',
        '    <Icon icon="plus" />',
        '    <Text type="supporting" color="secondary">plus</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Icon icon="compose" />',
        '    <Text type="supporting" color="secondary">compose</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Icon icon="reply" />',
        '    <Text type="supporting" color="secondary">reply</Text>',
        '  </VStack>',
        `  {/* …and ${ADDITION_ICON_NAMES.length - 3} more VStack like these */}`,
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} wrap="wrap">
          {ADDITION_ICON_NAMES.map(name => (
            <VStack key={name} gap={1} hAlign="center">
              <Icon {...props} icon={name} />
              <Text type="supporting" color="secondary">
                {name}
              </Text>
            </VStack>
          ))}
        </HStack>
      ),
    },
  ],
  stories: [
    {id: 'labelled', label: 'Labelled', props: {label: 'Search'}},
    {
      id: 'beside-text-disabled',
      label: 'Beside text, disabled colour',
      example: 'beside-text',
      props: {color: 'disabled'},
    },
    {
      id: 'beside-text-tertiary',
      label: 'Beside text, tertiary colour',
      example: 'beside-text',
      props: {color: 'tertiary'},
    },
    {
      id: 'filled-pairs',
      label: 'Outline and filled pairs',
      props: {size: 'lg'},
      // The default example's label and colour belong to its search icon, not to these four.
      render: ({label: _label, color: _color, ...props}) => (
        <HStack gap={3}>
          <Icon {...props} icon="heart" />
          <Icon {...props} icon="heartFill" color="error" />
          <Icon {...props} icon="bookmark" />
          <Icon {...props} icon="bookmarkFill" />
        </HStack>
      ),
    },
    {id: 'smallest', label: 'Smallest size', props: {size: 'xsm'}},
    {id: 'largest', label: 'Largest size', props: {size: 'lg'}},
    {id: 'empty-label', label: 'Empty label (decorative)', props: {label: ''}},
    {id: 'non-latin-label', label: 'Non-Latin label', props: {label: 'بحث'}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Search every workspace, channel and direct message for this phrase',
      },
    },
    {
      id: 'status-with-label',
      label: 'Status colour with a label',
      props: {icon: 'error', color: 'error', label: 'Failed'},
    },
    {
      id: 'beside-long-text',
      label: 'Beside text that wraps to several lines',
      example: 'beside-text',
      render: props => (
        <HStack gap={1} vAlign="start">
          <Icon {...props} icon={props.icon ?? 'clock'} />
          <Text type="supporting">
            Updated 5 minutes ago by the release automation after the nightly
            build finished and every check passed
          </Text>
        </HStack>
      ),
    },
    {
      id: 'every-built-in',
      label: 'Every core icon',
      render: props => (
        <HStack gap={3} wrap="wrap">
          {CORE_ICON_NAMES.map(name => (
            <VStack key={name} gap={1} hAlign="center">
              <Icon {...props} icon={name} />
              <Text type="supporting" color="secondary">
                {name}
              </Text>
            </VStack>
          ))}
        </HStack>
      ),
    },
    {
      id: 'rtl-every-icon',
      label: 'Every icon under right-to-left',
      render: props => (
        <InternationalizationProvider locale="ar" dir="rtl">
          <HStack gap={3} wrap="wrap">
            {[...CORE_ICON_NAMES, ...ADDITION_ICON_NAMES].map(name => (
              <Icon key={name} {...props} icon={name} />
            ))}
          </HStack>
        </InternationalizationProvider>
      ),
    },
  ],
});
