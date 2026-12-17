// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {SampleFrame, SampleTile} from '../Layout/internal/samples';
import {Section} from '../Section/Section';
import {VStack} from '../VStack/VStack';
import {ScrollableArea, type ScrollableAreaProps} from './ScrollableArea';
import {SCROLLABLE_AREA_CONTRACT} from './ScrollableArea.contract';

const ROWS = [
  'Wi-Fi',
  'Bluetooth',
  'Cellular',
  'Hotspot',
  'Notifications',
  'Sounds',
  'Focus',
  'Screen Time',
  'General',
  'Display',
  'Wallpaper',
  'Battery',
];
const list = (
  <VStack gap={1}>
    {ROWS.map(row => (
      <SampleTile key={row} label={row} />
    ))}
  </VStack>
);
const row = (
  <HStack gap={1}>
    {ROWS.map(item => (
      <SampleTile key={item} label={item} />
    ))}
  </HStack>
);
/** Buttons, not sample tiles: a tile's muted fill disappears on the muted section the row bleeds across. */
const shortcuts = (
  <HStack gap={2}>
    {ROWS.map(item => (
      <Button key={item} label={item} variant="secondary" size="sm" />
    ))}
  </HStack>
);
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = [
  '8:00',
  '9:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];
const grid = (
  <VStack gap={1}>
    {DAYS.map(day => (
      <HStack key={day} gap={1}>
        {HOURS.map(hour => (
          <SampleTile key={hour} label={`${day} ${hour}`} />
        ))}
      </HStack>
    ))}
  </VStack>
);

export const examples = defineExamples<ScrollableAreaProps>({
  name: 'ScrollableArea',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: "overscroll='contain' behaves like 'allow': iOS scroll views never hand a drag to an ancestor at their edge, and on Android React Native exposes no switch that stops the hand-off without stopping the inner scroll.",
    },
    {
      kind: 'missing',
      text: "stickyContainment has no effect: the library has no Sticky positioning yet (React Native's stickyHeaderIndices belongs to the scroll view's direct children).",
    },
    {
      kind: 'missing',
      text: 'role (group/region) is web-only and React Native has no landmark: while the content overflows, label is read as a leading screen-reader-only text, not as the name of a focusable viewport; the viewport is not added to a keyboard focus order.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['axis'],
  examples: [
    {
      id: 'default',
      title: 'A list taller than its viewport',
      props: {
        ...seed<ScrollableAreaProps>(
          'ScrollableArea',
          SCROLLABLE_AREA_CONTRACT,
        ),
        label: 'Settings',
        padding: 2,
      },
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<ScrollableArea',
        '  label="Settings"',
        '  axis="block"',
        '  padding={2}',
        '>',
        '  <VStack gap={1}>',
        '    <SampleTile label="Wi-Fi" />',
        '    <SampleTile label="Bluetooth" />',
        '    <SampleTile label="Cellular" />',
        '    {/* …and 9 more SampleTile like these */}',
        '  </VStack>',
        '</ScrollableArea>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <ScrollableArea label="Settings" {...props}>
            {list}
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'inline',
      title: 'Inline scrolling',
      props: {
        axis: 'inline',
        label: 'Settings shortcuts',
        paddingBlock: 2,
        paddingInline: 3,
      },
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<ScrollableArea',
        '  label="Settings shortcuts"',
        '  axis="inline"',
        '  paddingBlock={2}',
        '  paddingInline={3}',
        '>',
        '  <HStack gap={1}>',
        '    <SampleTile label="Wi-Fi" />',
        '    <SampleTile label="Bluetooth" />',
        '    <SampleTile label="Cellular" />',
        '    {/* …and 9 more SampleTile like these */}',
        '  </HStack>',
        '</ScrollableArea>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <ScrollableArea label="Settings shortcuts" {...props}>
            {row}
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'both-axes',
      title: 'Both axes',
      props: {
        axis: 'both',
        label: 'Wide table',
        paddingInlineStart: 2,
        paddingInlineEnd: 4,
        paddingBlockStart: 1,
        paddingBlockEnd: 3,
      },
      source: [
        '// SampleTile is a placeholder box the doc site draws, not a library component.',
        '<ScrollableArea',
        '  label="Wide table"',
        '  axis="both"',
        '  paddingInlineStart={2}',
        '  paddingInlineEnd={4}',
        '  paddingBlockStart={1}',
        '  paddingBlockEnd={3}',
        '>',
        '  <VStack gap={1}>',
        '    <HStack gap={1}>',
        '      <SampleTile label="Mon 8:00" />',
        '      <SampleTile label="Mon 9:00" />',
        '      <SampleTile label="Mon 10:00" />',
        '      {/* …and 7 more SampleTile like these */}',
        '    </HStack>',
        '    <HStack gap={1}>',
        '      <SampleTile label="Tue 8:00" />',
        '      <SampleTile label="Tue 9:00" />',
        '      <SampleTile label="Tue 10:00" />',
        '      {/* …and 7 more SampleTile like these */}',
        '    </HStack>',
        '    <HStack gap={1}>',
        '      <SampleTile label="Wed 8:00" />',
        '      <SampleTile label="Wed 9:00" />',
        '      <SampleTile label="Wed 10:00" />',
        '      {/* …and 7 more SampleTile like these */}',
        '    </HStack>',
        '    {/* …and 4 more HStack like these */}',
        '  </VStack>',
        '</ScrollableArea>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <ScrollableArea label="Wide table" {...props}>
            {grid}
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'full-bleed',
      title: 'Full bleed inside a section',
      description:
        'The row reaches the section’s edges; the heading keeps the section padding.',
      props: {
        axis: 'inline',
        label: 'Shortcuts',
        isFullBleed: true,
        paddingInline: 4,
      },
      source: [
        '<Section',
        '  variant="muted"',
        '>',
        '  <VStack gap={2}>',
        '    <Heading level={4}>Shortcuts</Heading>',
        '    <ScrollableArea',
        '      label="Shortcuts"',
        '      axis="inline"',
        '      isFullBleed',
        '      paddingInline={4}',
        '    >',
        '      <HStack gap={2}>',
        '        <Button label="Wi-Fi" variant="secondary" size="sm" />',
        '        <Button',
        '          label="Bluetooth"',
        '          variant="secondary"',
        '          size="sm"',
        '        />',
        '        <Button',
        '          label="Cellular"',
        '          variant="secondary"',
        '          size="sm"',
        '        />',
        '        {/* …and 9 more Button like these */}',
        '      </HStack>',
        '    </ScrollableArea>',
        '  </VStack>',
        '</Section>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <Section variant="muted">
            <VStack gap={2}>
              <Heading level={4}>Shortcuts</Heading>
              <ScrollableArea label="Shortcuts" {...props}>
                {shortcuts}
              </ScrollableArea>
            </VStack>
          </Section>
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'contain',
      label: 'Contained overscroll',
      props: {overscroll: 'contain'},
    },
    {
      id: 'sticky-always',
      label: 'Sticky containment always',
      props: {stickyContainment: 'always'},
    },
    {
      id: 'full-bleed-inset',
      label: 'Inset inside a section',
      example: 'full-bleed',
      props: {isFullBleed: false},
    },
    // Edge cases.
    {
      id: 'fits',
      label: 'Content that fits (no scrolling)',
      render: props => (
        <SampleFrame>
          <ScrollableArea label="Settings" {...props}>
            <SampleTile label="Wi-Fi" />
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'empty',
      label: 'No content',
      render: props => (
        <SampleFrame height="short">
          <ScrollableArea label="Settings" {...props} />
        </SampleFrame>
      ),
    },
    {id: 'no-padding', label: 'No padding', props: {padding: 0}},
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {
      id: 'many-rows',
      label: 'A hundred rows',
      render: props => (
        <SampleFrame height="short">
          <ScrollableArea label="Settings" {...props}>
            <VStack gap={1}>
              {Array.from({length: 100}, (_, index) => (
                <SampleTile key={index} label={`Setting ${index + 1}`} />
              ))}
            </VStack>
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'long-text',
      label: 'One long paragraph',
      render: props => (
        <SampleFrame height="short">
          <ScrollableArea label="Terms" {...props}>
            <SampleTile
              label={'By turning on sharing you allow people in your organization to see the projects you follow, the comments you leave and the files you attach. '.repeat(
                6,
              )}
            />
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'unbroken-inline',
      label: 'Unbroken URL, inline',
      props: {axis: 'inline', label: 'Link'},
      render: props => (
        <SampleFrame>
          <ScrollableArea label="Link" {...props}>
            <SampleTile label="https://settings.example.com/accounts/ada.park/notifications/digest/preferences?channel=email&frequency=daily&timezone=America/Los_Angeles" />
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic rows',
      render: props => (
        <SampleFrame height="short">
          <ScrollableArea label="设置 · الإعدادات" {...props}>
            <VStack gap={1}>
              {[
                '无线局域网',
                'البلوتوث',
                '蜂窝网络',
                'نقطة الاتصال',
                '通知',
                'الأصوات',
                '专注模式',
                'وقت الشاشة',
              ].map(item => (
                <SampleTile key={item} label={item} />
              ))}
            </VStack>
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'long-label',
      label: 'Long accessibility label',
      props: {
        label:
          'Every setting for this device, grouped by connection, notification and display preferences',
      },
    },
    {
      id: 'inline-contain',
      label: 'Inline, contained overscroll',
      example: 'inline',
      props: {overscroll: 'contain'},
    },
    {
      id: 'inline-many',
      label: 'Inline, sixty items',
      example: 'inline',
      render: props => (
        <SampleFrame>
          <ScrollableArea label="Settings shortcuts" {...props}>
            <HStack gap={1}>
              {Array.from({length: 60}, (_, index) => (
                <SampleTile key={index} label={`Shortcut ${index + 1}`} />
              ))}
            </HStack>
          </ScrollableArea>
        </SampleFrame>
      ),
    },
    {
      id: 'nested',
      label: 'Inline area inside a vertical one',
      render: props => (
        <SampleFrame height="short">
          <ScrollableArea label="Settings" {...props}>
            <VStack gap={2}>
              <ScrollableArea axis="inline" label="Shortcuts">
                {row}
              </ScrollableArea>
              {list}
            </VStack>
          </ScrollableArea>
        </SampleFrame>
      ),
    },
  ],
});
