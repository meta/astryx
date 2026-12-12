// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {TimestampCardPreview} from './internal/card';
import {Timestamp, type TimestampProps} from './Timestamp';
import {TIMESTAMP_CONTRACT} from './Timestamp.contract';

const INSTANT = '2025-03-21T21:51:07Z';
const ABSOLUTE = [
  'date',
  'date_long',
  'date_weekday',
  'date_time',
  'time',
  'system_date',
  'system_date_time',
  'system_time',
  'unix_seconds',
] as const;
/** An instant `seconds` before the render, as ISO 8601 (examples render offline at any time). */
const ago = (seconds: number) =>
  new Date(Date.now() - seconds * 1000).toISOString();
/** The relative example's rows: what each one sets, beside what it shows. */
const RELATIVE = [
  {label: 'relative', seconds: 2 * 3600, format: 'relative'},
  {label: 'relative_short', seconds: 2 * 3600, format: 'relative_short'},
  {label: 'auto, 3 days', seconds: 3 * 24 * 3600, format: 'auto'},
  {label: 'auto, 30 days', seconds: 30 * 24 * 3600, format: 'auto'},
  {label: 'isLive', seconds: 20, format: 'relative', isLive: true},
] as const;

export const examples = defineExamples<TimestampProps>({
  name: 'Timestamp',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'Card copy buttons only with a clipboard engine: React Native core has no clipboard API and the library adds no dependency, so copyable rows show a copy button only under an AstryxCapabilitiesProvider whose clipboard engine is available; otherwise a row with isCopyable is read-only. On touch a still tap on the time opens the card (core opens it on hover and focus); not device-checked.',
    },
    {
      kind: 'platform',
      text: 'Relative formats need Intl.RelativeTimeFormat; on an engine without it (not measured on the app’s Hermes build) relative and auto show date_time instead.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['format'],
  examples: [
    {
      id: 'default',
      title: 'Timestamp',
      props: {...seed<TimestampProps>('Timestamp', TIMESTAMP_CONTRACT)},
      render: props => <Timestamp {...props} value={props.value ?? INSTANT} />,
    },
    {
      id: 'relative',
      title: 'Relative and auto',
      description:
        'Recent items read "2 hours ago"; past the threshold, auto shows the date and time. Tap relative words for the full date.',
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <HStack gap={2} wrap="wrap" vAlign="center">',
        '    <Text type="supporting">relative</Text>',
        '    <Timestamp',
        '      value="2026-11-07T19:07:18.276Z"',
        '      format="relative"',
        '      type="body"',
        '      color="primary"',
        '    />',
        '  </HStack>',
        '  <HStack gap={2} wrap="wrap" vAlign="center">',
        '    <Text type="supporting">relative_short</Text>',
        '    <Timestamp',
        '      value="2026-11-07T19:07:18.277Z"',
        '      format="relative_short"',
        '      type="body"',
        '      color="primary"',
        '    />',
        '  </HStack>',
        '  <HStack gap={2} wrap="wrap" vAlign="center">',
        '    <Text type="supporting">auto, 3 days</Text>',
        '    <Timestamp',
        '      value="2026-11-04T21:07:18.277Z"',
        '      format="auto"',
        '      type="body"',
        '      color="primary"',
        '    />',
        '  </HStack>',
        '  <HStack gap={2} wrap="wrap" vAlign="center">',
        '    <Text type="supporting">auto, 30 days</Text>',
        '    <Timestamp',
        '      value="2026-10-08T21:07:18.277Z"',
        '      format="auto"',
        '      type="body"',
        '      color="primary"',
        '    />',
        '  </HStack>',
        '  <HStack gap={2} wrap="wrap" vAlign="center">',
        '    <Text type="supporting">isLive</Text>',
        '    <Timestamp',
        '      value="2026-11-07T21:06:58.277Z"',
        '      format="relative"',
        '      isLive',
        '      type="body"',
        '      color="primary"',
        '    />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          {RELATIVE.map(row => (
            <HStack key={row.label} gap={2} wrap="wrap" vAlign="center">
              <Text type="supporting">{row.label}</Text>
              <Timestamp
                {...props}
                value={ago(row.seconds)}
                format={row.format}
                {...('isLive' in row ? {isLive: row.isLive} : null)}
                type="body"
                color="primary"
              />
            </HStack>
          ))}
        </VStack>
      ),
    },
    {
      id: 'absolute-formats',
      title: 'Absolute formats',
      description:
        'None of these read the current time; system formats are machine-readable.',
      props: {value: INSTANT},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <HStack gap={2} wrap="wrap" vAlign="center">',
        '    <Text type="supporting">date</Text>',
        '    <Timestamp',
        '      value="2025-03-21T21:51:07Z"',
        '      format="date"',
        '      type="body"',
        '      color="primary"',
        '    />',
        '  </HStack>',
        '  <HStack gap={2} wrap="wrap" vAlign="center">',
        '    <Text type="supporting">date_long</Text>',
        '    <Timestamp',
        '      value="2025-03-21T21:51:07Z"',
        '      format="date_long"',
        '      type="body"',
        '      color="primary"',
        '    />',
        '  </HStack>',
        '  <HStack gap={2} wrap="wrap" vAlign="center">',
        '    <Text type="supporting">date_weekday</Text>',
        '    <Timestamp',
        '      value="2025-03-21T21:51:07Z"',
        '      format="date_weekday"',
        '      type="body"',
        '      color="primary"',
        '    />',
        '  </HStack>',
        '  {/* …and 6 more HStack like these */}',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          {ABSOLUTE.map(format => (
            <HStack key={format} gap={2} wrap="wrap" vAlign="center">
              <Text type="supporting">{format}</Text>
              <Timestamp
                {...props}
                value={props.value ?? INSTANT}
                format={format}
                type="body"
                color="primary"
              />
            </HStack>
          ))}
        </VStack>
      ),
    },
    {
      id: 'zones',
      title: 'Several zones in the time card',
      description:
        'tooltipEntries lists one row per zone; a tap on the time opens the card.',
      source: [
        '// TimestampCardPreview is the doc site’s drawing of the open time card; in an app it floats beside the time once a tap opens it.',
        '<VStack>',
        '  <Timestamp',
        '    value="2025-03-21T21:51:07Z"',
        '    format="date_time"',
        '    tooltipEntries={[',
        '      {label: "Your time"},',
        '      {',
        '        label: "Tokyo",',
        '        timezoneID: "Asia/Tokyo",',
        '        format: "date_time",',
        '      },',
        '      {',
        '        label: "UTC",',
        '        timezoneID: "UTC",',
        '        format: "system_date_time",',
        '        isCopyable: true,',
        '      },',
        '      {label: "Unix", format: "unix_seconds"},',
        '    ]}',
        '  />',
        '  <TimestampCardPreview',
        '    value="2025-03-21T21:51:07Z"',
        '    tooltipEntries={[',
        '      {label: "Your time"},',
        '      {',
        '        label: "Tokyo",',
        '        timezoneID: "Asia/Tokyo",',
        '        format: "date_time",',
        '      },',
        '      {',
        '        label: "UTC",',
        '        timezoneID: "UTC",',
        '        format: "system_date_time",',
        '        isCopyable: true,',
        '      },',
        '      {label: "Unix", format: "unix_seconds"},',
        '    ]}',
        '  />',
        '</VStack>',
      ].join('\n'),
      props: {
        value: INSTANT,
        format: 'date_time',
        tooltipEntries: [
          {label: 'Your time'},
          {label: 'Tokyo', timezoneID: 'Asia/Tokyo', format: 'date_time'},
          {
            label: 'UTC',
            timezoneID: 'UTC',
            format: 'system_date_time',
            isCopyable: true,
          },
          {label: 'Unix', format: 'unix_seconds'},
        ],
      },
      render: props => (
        <VStack>
          <Timestamp {...props} value={props.value ?? INSTANT} />
          <TimestampCardPreview
            value={props.value ?? INSTANT}
            tooltipEntries={props.tooltipEntries}
          />
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'time-with-zone',
      label: 'Time with its zone',
      props: {format: 'time', isTimezoneShown: true},
    },
    {
      id: 'no-tooltip',
      label: 'Relative, no tooltip',
      props: {format: 'relative', hasTooltip: false},
    },
    {
      id: 'just-now',
      label: 'Relative, just now',
      props: {format: 'relative', value: ago(0)},
    },
    {
      id: 'live',
      label: 'Relative, updating live',
      props: {format: 'relative', isLive: true, value: ago(5)},
    },
    {
      id: 'future',
      label: 'Relative, three days ahead',
      props: {format: 'relative', value: ago(-3 * 24 * 3600)},
    },
    {
      id: 'future-short',
      label: 'Short relative, two hours ahead',
      props: {format: 'relative_short', value: ago(-2 * 3600)},
    },
    {
      id: 'auto-threshold-zero',
      label: 'Auto with a zero threshold',
      props: {format: 'auto', autoThreshold: 0, value: ago(60)},
    },
    {
      id: 'auto-threshold-year',
      label: 'Auto with a one-year threshold',
      props: {
        format: 'auto',
        autoThreshold: 365 * 24 * 3600,
        value: ago(200 * 24 * 3600),
      },
    },
    {
      id: 'epoch',
      label: 'The Unix epoch',
      props: {format: 'date_long', value: '1970-01-01T00:00:00Z'},
    },
    {
      id: 'far-future',
      label: 'Far future date and time',
      props: {format: 'date_time', value: '2999-12-31T23:59:59Z'},
    },
    {
      id: 'leap-day',
      label: 'Leap day with its weekday',
      props: {format: 'date_weekday', value: '2024-02-29T12:00:00Z'},
    },
    {
      id: 'zone-offset',
      label: 'A value with a zone offset',
      props: {
        format: 'date_time',
        isTimezoneShown: true,
        value: '2025-03-21T23:51:07+05:45',
      },
    },
    {
      id: 'unix-seconds',
      label: 'Unix seconds',
      props: {format: 'unix_seconds'},
    },
    {
      id: 'smallest',
      label: 'Smallest size',
      props: {size: '4xs', format: 'date_time'},
    },
    {
      id: 'largest-display',
      label: 'Largest display type, long date',
      props: {type: 'display-1', format: 'date_long'},
    },
    {
      id: 'accent-bold',
      label: 'Accent and bold',
      props: {color: 'accent', weight: 'bold', format: 'date_time'},
    },
    {
      id: 'many-zones',
      label: 'Ten zones in the time card, long labels',
      example: 'zones',
      props: {
        tooltipEntries: [
          {label: 'Your time'},
          {
            label: 'Headquarters in San Francisco, California',
            timezoneID: 'America/Los_Angeles',
            format: 'full',
          },
          {
            label: 'New York',
            timezoneID: 'America/New_York',
            format: 'date_time',
          },
          {label: 'London', timezoneID: 'Europe/London', format: 'date_time'},
          {label: 'القاهرة', timezoneID: 'Africa/Cairo', format: 'date_time'},
          {label: 'Kathmandu', timezoneID: 'Asia/Kathmandu', format: 'time'},
          {
            label: '上海 · 李小龍',
            timezoneID: 'Asia/Shanghai',
            format: 'date_time',
          },
          {label: 'Tokyo', timezoneID: 'Asia/Tokyo', format: 'date_weekday'},
          {
            label: 'Auckland',
            timezoneID: 'Pacific/Auckland',
            format: 'date_long',
          },
          {
            label: 'UTC',
            timezoneID: 'UTC',
            format: 'system_date_time',
            isCopyable: true,
          },
        ],
      },
    },
    {
      id: 'no-zones',
      label: 'Time card with no rows',
      example: 'zones',
      props: {tooltipEntries: []},
    },
    {
      id: 'in-a-sentence',
      label: 'Inside a long sentence',
      render: props => (
        <HStack gap={1} wrap="wrap" vAlign="center">
          <Text>
            The quarterly planning document was last edited by the design
            systems team
          </Text>
          <Timestamp
            {...props}
            value={ago(2 * 3600)}
            format="relative"
            type="inherit"
            color="inherit"
          />
        </HStack>
      ),
    },
    {
      id: 'twenty-rows',
      label: 'Twenty timestamps in a list',
      render: props => (
        <VStack gap={1}>
          {Array.from({length: 20}, (_, index) => (
            <HStack key={index} gap={2} vAlign="center">
              <Text>{`Edit ${index + 1}`}</Text>
              <Timestamp
                {...props}
                value={ago(index * index * 3600)}
                format="auto"
              />
            </HStack>
          ))}
        </VStack>
      ),
    },
  ],
});
