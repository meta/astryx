// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Badge",
  displayName: "Badge",
  import: "@astryxdesign/react-native",
  category: "Feedback & Status",
  keywords: [
    "badge",
    "tag",
    "chip",
    "label",
    "status",
    "indicator",
    "count",
    "counter",
    "pill",
    "notification",
    "marker",
  ],
  usage: {
    description: "Badge highlights a status or category at a glance. Use it sparingly: only when a value represents a distinct state (Active, Failed) or a grouping tag (Engineering, Design). Most metadata (dates, durations, counts, descriptions) should be plain description text, not badges.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Every status badge steals attention. Only badge states where the user needs to notice or act: errors, warnings, items requiring follow-up. If no action is needed, plain text is fine.",
      },
      {
        guidance: true,
        description: "Use success, warning, and error variants only for system status that demands attention: \"Failed\", \"Degraded\", \"Action Required\". These have bold solid backgrounds designed to stand out.",
      },
      {
        guidance: true,
        description: "Use color variants (blue, purple, teal, etc.) for category tags that group or classify items: team names, content types, priority levels.",
      },
      {
        guidance: true,
        description: "Keep labels to one or two words. If you need more detail, put it in surrounding text instead of the badge.",
      },
      {
        guidance: true,
        description: "Add an icon when it helps identify the badge type quickly, but always include a text label alongside it.",
      },
      {
        guidance: true,
        description: "A string or number label keeps its character order under right-to-left, so `+3` and `@alice` read as written. When a rich label mixes directions, mark the direction on your own content, for example with `dir` or `<bdi>`.",
      },
      {
        guidance: false,
        description: "Apply a \"success\" badge to every healthy/active/normal item. If all rows show green \"Active\" badges, none stand out; the badge adds noise, not information. Show only the states that need user attention (errors, warnings, pending actions).",
      },
      {
        guidance: false,
        description: "Use badges for metadata. Durations (\"6h window\"), counts (\"12 trigger types\"), dates, and descriptions are not statuses or categories; use description text (Text with type=\"supporting\") instead.",
      },
      {
        guidance: false,
        description: "Use semantic status variants (success, warning, error, info) for categories or informational content. These are visually loud and should only indicate system state.",
      },
      {
        guidance: false,
        description: "Repeat the same badge in every row of a table or list. If the same value appears in most rows, it's not adding information; use plain text for common states and reserve badges for the exceptional ones.",
      },
      {
        guidance: false,
        description: "Make badges pressable; they are read-only indicators. Use a button or link if the user needs to take action.",
      },
    ],
  },
  props: [
    {
      name: "variant",
      type: "'neutral' | 'info' | 'success' | 'warning' | 'error' | 'blue' | 'cyan' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow'",
      description: "Visual style variant. Semantic variants (neutral, info, success, warning, error) use solid backgrounds. Non-semantic color variants use tinted backgrounds with colored text for categorization and tagging.",
      default: "'neutral'",
    },
    {
      name: "label",
      type: "string",
      description: "Badge text content. A badge is one line and at least as tall as that line of its label, so it grows with its text (a larger text size); it is as wide as its label, so it does not stretch to fill a grid cell or a stack; a label wider than the space available is cut with an ellipsis rather than escaping its container; a string or number label is also set as the badge's title so the full text stays reachable on hover.",
      required: true,
    },
    {
      name: "icon",
      type: "IconName",
      description: "Optional leading icon.",
    },
    {
      name: "accessibilityLabel",
      type: "string",
      description: "What screen readers say for the badge instead of its label, when the label alone is not enough (\"3 unread\" for a badge that shows 3).",
    },
    {
      name: "appearance",
      type: "'filled' | 'outline'",
      description: "How the badge is drawn: 'filled' (the variant's fill, as core Badge) or 'outline' (no fill: a 1-point stroke and words in the variant's colours, for a muted tag such as Beta after a feature's name). Orthogonal to `variant`, so every colour has both. Default 'filled'.",
      default: "'filled'",
    },
  ],
  examples: [
    {
      label: "Semantic and category colours",
      code: `
import {Badge, HStack} from '@astryxdesign/react-native';

<HStack
  gap={2}
  wrap="wrap"
>
  <Badge variant="neutral" label="neutral" />
  <Badge variant="info" label="info" />
  <Badge variant="success" label="success" />
  {/* …and 11 more Badge like these */}
</HStack>
`,
    },
    {
      label: "Outline",
      code: `
import {Badge, HStack} from '@astryxdesign/react-native';

<HStack
  gap={2}
  wrap="wrap"
>
  <Badge appearance="outline" variant="neutral" label="Beta" />
  <Badge appearance="outline" variant="info" label="info" />
  <Badge appearance="outline" variant="success" label="success" />
  {/* …and 11 more Badge like these */}
</HStack>
`,
    },
    {
      label: "Status beside a title",
      code: `
import {Badge, HStack, Heading, StackItem} from '@astryxdesign/react-native';

<HStack
  gap={2}
  vAlign="center"
>
  <StackItem size="static">
    <Heading level={4}>Release</Heading>
  </StackItem>
  <Badge
    variant="warning"
    label="Needs review from the release owners"
    icon="warning"
  />
</HStack>
`,
    },
  ],
};
