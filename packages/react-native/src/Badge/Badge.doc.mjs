// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A read-only status or category label, or, with children, a count, dot or glyph anchored on a corner of an icon, avatar or tab glyph (the anchored mode).\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "variant",
      type: "'neutral' | 'info' | 'success' | 'warning' | 'error' | 'blue' | 'cyan' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow'",
      description: "variant.",
      default: "'neutral'",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "icon",
      type: "IconName",
      description: "icon.",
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
