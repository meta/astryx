// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Timestamp formats a date or time value into human-readable text. Use it to show when something was created, updated, or is scheduled; picking relative for recency, absolute for precision, or auto to let the component decide.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Card copy buttons only with a clipboard engine: React Native core has no clipboard API and the library adds no dependency, so copyable rows show a copy button only under an AstryxCapabilitiesProvider whose clipboard engine is available; otherwise a row with isCopyable is read-only. On touch a still tap on the time opens the card (core opens it on hover and focus); not device-checked.\n- Relative formats need Intl.RelativeTimeFormat; on an engine without it (not measured on the app’s Hermes build) relative and auto show date_time instead.",
    bestPractices: [
      {
        guidance: true,
        description: "Use the auto format in feeds and lists so recent items show \"2 hours ago\" and older items show the full date automatically.",
      },
      {
        guidance: true,
        description: "Keep formatting consistent within the same list or table; mixing relative and absolute timestamps in the same column confuses scanning.",
      },
      {
        guidance: true,
        description: "Enable isTimezoneShown when the audience spans multiple time zones, like a global team calendar or audit log.",
      },
      {
        guidance: true,
        description: "Use tooltipEntries when readers must compare zones, such as an incident log where the reader's time and the event's origin zone both matter.",
      },
      {
        guidance: true,
        description: "On the web, core takes a timezoneID so an absolute time reads the same for every viewer; here times read in the device's time zone.",
      },
      {
        guidance: true,
        description: "Label every entry once a tooltip shows more than one zone; a bare abbreviation is not always recognizable (Tokyo renders as \"GMT+9\", not \"JST\").",
      },
      {
        guidance: true,
        description: "Use isLive for active dashboards or real-time feeds so the relative time stays accurate without a page refresh.",
      },
      {
        guidance: true,
        description: "Reach for tooltipEntries when readers need to grab an exact value: an incident log or deploy record where someone pastes the UTC time or Unix seconds elsewhere; configuring entries turns the card into copy-to-clipboard rows in core (no copy buttons here; see the gaps).",
      },
      {
        guidance: false,
        description: "Don't display raw Unix timestamps or ISO strings to users; always pass them through Timestamp to get a human-readable format.",
      },
      {
        guidance: false,
        description: "Avoid system_date or system_time formats in user-facing UI; they are meant for developer tools, logs, and machine-readable contexts.",
      },
      {
        guidance: false,
        description: "Don't disable the hover card on relative timestamps; users expect to reach the full date when they see \"3 hours ago\".",
      },
      {
        guidance: false,
        description: "Don't stack many zones into one card; it is capped at 300 dp wide and long labelled lines wrap. Two or three entries read well.",
      },
      {
        guidance: false,
        description: "On the web, core warns that a fixed-offset abbreviation like \"EST\" as timezoneID never observes daylight saving.",
      },
    ],
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "The date/time to display. Accepts Unix timestamps (seconds) or ISO 8601 strings.",
      required: true,
    },
    {
      name: "format",
      type: "'relative' | 'relative_short' | 'auto' | 'date' | 'date_long' | 'date_weekday' | 'date_time' | 'time' | 'system_date' | 'system_date_time' | 'system_time' | 'unix_seconds'",
      description: "Display format. 'relative' uses the locale's native long relative-time wording ('2 hours ago' in English), 'relative_short' uses its narrow pattern ('2h ago' in English) for compact surfaces, 'date' shows 'Mar 21, 2025', 'date_long' shows 'March 21, 2025', 'date_weekday' shows 'Wed, Mar 21, 2025', 'date_time' shows 'Mar 21, 2025, 2:51 PM', 'time' shows '2:51 PM', 'system_*' variants use ISO-style formatting, 'unix_seconds' shows the Unix time in whole seconds since the epoch (an absolute, zone-independent value), 'auto' switches from relative to date_time based on recency. Absolute formats never read the current time. 'relative', 'relative_short' and 'auto' read it on the client only: a server render or static prerender shows the full date and time in UTC, labelled, and the client switches to the format's normal output after hydration. Date-bearing formats ('date', 'date_long', 'date_weekday', 'date_time', and the full date in the hover card and the accessible name) use the InternationalizationProvider calendar, such as calendar=\"persian\"; 'time', the relative formats, 'system_*', and 'unix_seconds' do not change.",
      default: "'auto'",
    },
    {
      name: "autoThreshold",
      type: "number",
      description: "Threshold in seconds for 'auto' format to switch from relative to date_time.",
      default: "604800",
    },
    {
      name: "hasTooltip",
      type: "boolean",
      description: "Whether to show a copyable hover card with the full date/time on hover or keyboard focus. Applies to relative timestamps and to any format once tooltipEntries is configured.",
      default: "true",
    },
    {
      name: "tooltipEntries",
      type: "ReadonlyArray<{timezoneID?: string; format?: 'full' | 'date' | 'date_long' | 'date_weekday' | 'date_time' | 'time' | 'system_date' | 'system_date_time' | 'system_time' | 'unix_seconds'; label?: string; isCopyable?: boolean}>",
      description: "Lines to show on hover, so one instant can be read (and optionally copied) in several time zones and/or formats at once. Each entry is one line, in the order given. An entry without timezoneID follows the Timestamp timezoneID when set, else the viewer's zone; 'local' always means the viewer's zone; format defaults to the full absolute style and also accepts 'full' alongside every non-relative TimestampFormat. Rows are read-only unless they set isCopyable (default false); copyable rows show a copy button in a dedicated trailing action column so buttons align, and the column is only present when some row is copyable. With no entries the card shows a single default row with the full absolute time, which is copyable. Configuring entries also attaches the surface to absolute formats, which otherwise have none.",
    },
    {
      name: "isTimezoneShown",
      type: "boolean",
      description: "Whether to append the timezone abbreviation to the visible text. Applies to the date_time and time formats; system_* formats stay machine-readable and never carry one. Use tooltipEntries to control the tooltip's time zones.",
      default: "false",
    },
    {
      name: "isLive",
      type: "boolean",
      description: "Whether the relative time should update live (e.g. \"2 min ago\" → \"3 min ago\").",
      default: "false",
    },
    {
      name: "type",
      type: "'body' | 'large' | 'label' | 'supporting' | 'code' | 'display-1' | 'display-2' | 'display-3' | 'inherit'",
      description: "Semantic text type from Text. Determines size, weight, and line-height.",
      default: "'supporting'",
    },
    {
      name: "size",
      type: "'4xs' | '3xs' | '2xs' | 'xsm' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'",
      description: "Explicit font size override. Overrides the size from type.",
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit'",
      description: "Text color.",
      default: "'secondary'",
    },
    {
      name: "weight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "Font weight override.",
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
