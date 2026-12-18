// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "A small colored dot that communicates status like online/offline presence or severity levels. Supports five semantic variants and an optional pulse animation. Always pair with a visible text label, as color alone should not carry meaning.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use StatusDot as a binary present/absent signal; avoid encoding many distinct states in a single dot, since color and size alone cannot reliably distinguish them.",
      },
      {
        guidance: true,
        description: "Always pair with a visible text label so status is not conveyed by color alone.",
      },
      {
        guidance: true,
        description: "Provide a descriptive `label` prop for screen reader accessibility.",
      },
      {
        guidance: true,
        description: "Pair the dot with an icon that carries the status as a distinct shape when it must stand on its own without adjacent text, so meaning survives without color.",
      },
      {
        guidance: true,
        description: "If you can't add a label or an icon, make sure the status is conveyed elsewhere accessibly (e.g. adjacent text, a table column, or a live region).",
      },
      {
        guidance: false,
        description: "Rely on color alone to communicate status; StatusDot is not fully accessible in isolation, so the builder must make the status distinguishable in context via a label, an icon, or an accessible alternative.",
      },
      {
        guidance: false,
        description: "Use the pulse animation for purely decorative purposes; reserve it for states that require immediate attention.",
      },
    ],
  },
  props: [
    {
      name: "variant",
      type: "'success' | 'warning' | 'error' | 'accent' | 'neutral'",
      description: "Semantic color variant.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label surfaced via aria-label.",
      required: true,
    },
    {
      name: "isPulsing",
      type: "boolean",
      description: "Enables a pulse animation; respects prefers-reduced-motion: reduce.",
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
      description: "Optional icon rendered centered inside the dot, painted in currentColor (the variant's ink). Gives the status a non-color mark, so use a different icon per status. Booleans and empty strings are ignored, so `cond && <Icon />` is safe. Same contract as AvatarStatusDot.",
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
