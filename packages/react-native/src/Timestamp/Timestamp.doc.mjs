// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Timestamp",
  displayName: "Timestamp",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "date",
    "time",
    "datetime",
    "relative",
    "ago",
    "clock",
    "format",
    "duration",
    "relativetime",
  ],
  usage: {
    description: "A date or time as human-readable words.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Card copy buttons only with a clipboard engine: React Native core has no clipboard API and the library adds no dependency, so copyable rows show a copy button only under an AstryxCapabilitiesProvider whose clipboard engine is available; otherwise a row with isCopyable is read-only. On touch a still tap on the time opens the card (core opens it on hover and focus); not device-checked.\n- Relative formats need Intl.RelativeTimeFormat; on an engine without it (not measured on the app’s Hermes build) relative and auto show date_time instead.\n- Not offered here: `calendar` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "On the web, core takes a timezoneID so an absolute time reads the same for every viewer; here times read in the device's time zone.",
      },
      {
        guidance: true,
        description: "Reach for tooltipEntries when readers need to grab an exact value: an incident log or deploy record where someone pastes the UTC time or Unix seconds elsewhere; configuring entries turns the card into copy-to-clipboard rows in core (no copy buttons here; see the gaps).",
      },
      {
        guidance: false,
        description: "Don't disable the hover card on relative timestamps; users expect to reach the full date when they see \"3 hours ago\".",
      },
      {
        guidance: false,
        description: "Don't pass a fixed-offset abbreviation like \"EST\" as a tooltip entry's time zone; it never observes daylight saving, so it reads an hour wrong for half the year; a region id such as \"America/New_York\" does.",
      },
    ],
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "A string: Unix seconds written as digits (\"1700000000\") or an ISO 8601 date-time.",
      required: true,
    },
    {
      name: "format",
      type: "'relative' | 'relative_short' | 'auto' | 'date' | 'date_long' | 'date_weekday' | 'date_time' | 'time' | 'system_date' | 'system_date_time' | 'system_time' | 'unix_seconds'",
      description: "format.",
      default: "'auto'",
    },
    {
      name: "autoThreshold",
      type: "number",
      description: "autoThreshold.",
      default: "604800",
    },
    {
      name: "hasTooltip",
      type: "boolean",
      description: "hasTooltip.",
      default: "true",
    },
    {
      name: "tooltipEntries",
      type: "ReadonlyArray<{timezoneID?: string; format?: 'full' | 'date' | 'date_long' | 'date_weekday' | 'date_time' | 'time' | 'system_date' | 'system_date_time' | 'system_time' | 'unix_seconds'; label?: string; isCopyable?: boolean}>",
      description: "An entry without timezoneID follows the viewer's zone; 'local' always means the viewer's zone; format defaults to the full absolute style and also accepts 'full' alongside every non-relative TimestampFormat.",
    },
    {
      name: "isTimezoneShown",
      type: "boolean",
      description: "isTimezoneShown.",
      default: "false",
    },
    {
      name: "isLive",
      type: "boolean",
      description: "isLive.",
      default: "false",
    },
    {
      name: "type",
      type: "'body' | 'large' | 'label' | 'supporting' | 'code' | 'display-1' | 'display-2' | 'display-3' | 'inherit'",
      description: "type.",
      default: "'supporting'",
    },
    {
      name: "size",
      type: "'4xs' | '3xs' | '2xs' | 'xsm' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'",
      description: "size.",
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit'",
      description: "color.",
      default: "'secondary'",
    },
    {
      name: "weight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "weight.",
    },
  ],
  examples: [
    {
      label: "Relative and auto",
      code: `
import {HStack, Text, Timestamp, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <HStack gap={2} wrap="wrap" vAlign="center">
    <Text type="supporting">relative</Text>
    <Timestamp
      value="2026-11-07T19:07:18.276Z"
      format="relative"
      type="body"
      color="primary"
    />
  </HStack>
  <HStack gap={2} wrap="wrap" vAlign="center">
    <Text type="supporting">relative_short</Text>
    <Timestamp
      value="2026-11-07T19:07:18.277Z"
      format="relative_short"
      type="body"
      color="primary"
    />
  </HStack>
  <HStack gap={2} wrap="wrap" vAlign="center">
    <Text type="supporting">auto, 3 days</Text>
    <Timestamp
      value="2026-11-04T21:07:18.277Z"
      format="auto"
      type="body"
      color="primary"
    />
  </HStack>
  <HStack gap={2} wrap="wrap" vAlign="center">
    <Text type="supporting">auto, 30 days</Text>
    <Timestamp
      value="2026-10-08T21:07:18.277Z"
      format="auto"
      type="body"
      color="primary"
    />
  </HStack>
  <HStack gap={2} wrap="wrap" vAlign="center">
    <Text type="supporting">isLive</Text>
    <Timestamp
      value="2026-11-07T21:06:58.277Z"
      format="relative"
      isLive
      type="body"
      color="primary"
    />
  </HStack>
</VStack>
`,
    },
    {
      label: "Absolute formats",
      code: `
import {HStack, Text, Timestamp, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <HStack gap={2} wrap="wrap" vAlign="center">
    <Text type="supporting">date</Text>
    <Timestamp
      value="2025-03-21T21:51:07Z"
      format="date"
      type="body"
      color="primary"
    />
  </HStack>
  <HStack gap={2} wrap="wrap" vAlign="center">
    <Text type="supporting">date_long</Text>
    <Timestamp
      value="2025-03-21T21:51:07Z"
      format="date_long"
      type="body"
      color="primary"
    />
  </HStack>
  <HStack gap={2} wrap="wrap" vAlign="center">
    <Text type="supporting">date_weekday</Text>
    <Timestamp
      value="2025-03-21T21:51:07Z"
      format="date_weekday"
      type="body"
      color="primary"
    />
  </HStack>
  {/* …and 6 more HStack like these */}
</VStack>
`,
    },
    {
      label: "Several zones in the time card",
      code: `
import {Timestamp, VStack} from '@astryxdesign/react-native';

// TimestampCardPreview is the doc site’s drawing of the open time card; in an app it floats beside the time once a tap opens it.
<VStack>
  <Timestamp
    value="2025-03-21T21:51:07Z"
    format="date_time"
    tooltipEntries={[
      {label: "Your time"},
      {
        label: "Tokyo",
        timezoneID: "Asia/Tokyo",
        format: "date_time",
      },
      {
        label: "UTC",
        timezoneID: "UTC",
        format: "system_date_time",
        isCopyable: true,
      },
      {label: "Unix", format: "unix_seconds"},
    ]}
  />
  <TimestampCardPreview
    value="2025-03-21T21:51:07Z"
    tooltipEntries={[
      {label: "Your time"},
      {
        label: "Tokyo",
        timezoneID: "Asia/Tokyo",
        format: "date_time",
      },
      {
        label: "UTC",
        timezoneID: "UTC",
        format: "system_date_time",
        isCopyable: true,
      },
      {label: "Unix", format: "unix_seconds"},
    ]}
  />
</VStack>
`,
    },
  ],
};
