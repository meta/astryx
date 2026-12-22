// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "StatusDot",
  displayName: "Status Dot",
  import: "@astryxdesign/react-native",
  category: "Feedback & Status",
  keywords: [
    "statusdot",
    "dot",
    "indicator",
    "status",
    "signal",
    "presence",
    "availability",
    "online",
    "pip",
  ],
  usage: {
    description: "A small coloured dot for presence or severity, optionally pulsing.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "variant",
      type: "'success' | 'warning' | 'error' | 'accent' | 'neutral'",
      description: "variant.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read by screen readers.",
      required: true,
    },
    {
      name: "isPulsing",
      type: "boolean",
      description: "isPulsing.",
      default: "false",
    },
    {
      name: "tooltip",
      type: "string",
      description: "Tooltip text to explain the status meaning.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Optional icon rendered centered inside the dot, painted in the variant's ink.",
    },
  ],
  examples: [
    {
      label: "Status dot",
      code: `
import {HStack, StatusDot, Text} from '@astryxdesign/react-native';

<HStack
  gap={2}
  vAlign="center"
>
  <StatusDot variant="success" label="Online" />
  <Text>Online</Text>
</HStack>
`,
    },
    {
      label: "Variants with a distinct icon each",
      code: `
import {HStack, StatusDot, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <HStack gap={2} vAlign="center">
    <StatusDot variant="success" label="Online" icon="check" />
    <Text>Online</Text>
  </HStack>
  <HStack gap={2} vAlign="center">
    <StatusDot
      variant="warning"
      label="Degraded"
      icon="warning"
    />
    <Text>Degraded</Text>
  </HStack>
  <HStack gap={2} vAlign="center">
    <StatusDot variant="error" label="Offline" icon="close" />
    <Text>Offline</Text>
  </HStack>
  <HStack gap={2} vAlign="center">
    <StatusDot
      variant="accent"
      label="Syncing"
      icon="arrowUp"
    />
    <Text>Syncing</Text>
  </HStack>
  <HStack gap={2} vAlign="center">
    <StatusDot variant="neutral" label="Unknown" icon="info" />
    <Text>Unknown</Text>
  </HStack>
</VStack>
`,
    },
  ],
};
