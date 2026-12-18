// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ClickableCard",
  displayName: "Clickable Card",
  import: "@astryxdesign/react-native",
  group: "Card",
  category: "Container",
  keywords: [
    "card",
    "clickable",
    "interactive",
    "navigation",
    "action",
    "link",
  ],
  usage: {
    description: "An interactive card for navigation or action targets. Nested interactive elements work independently.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- press feedback follows core’s touch press model for cards (useRowPressFeedback: 150 ms onset, a flash for a quick tap, a fade over motion.medium; Android ripple); in light mode `color.overlayPressed` reads lighter than UIKit’s list highlight, and the feel is unverified on a device\n- a screen reader reads the card as one element named by label; press controls nested inside take their own touches but are not separate screen-reader elements or card actions\n- disabled content is not dimmed (no opacity): only children that inherit the owner colour draw in the disabled ink\n- padding defaults to spacing step 4 under every theme (no theme card-padding token); width, height and maxWidth are web-only; target is web-only (the href opens through the app’s opener)\n\nNative additions: long press.",
    bestPractices: [
      {
        guidance: true,
        description: "Use for cards that navigate to a detail page or trigger a single action.",
      },
      {
        guidance: true,
        description: "Nest buttons or links freely inside; they handle their own events.",
      },
      {
        guidance: false,
        description: "Use for toggling selection; use SelectableCard for that.",
      },
      {
        guidance: false,
        description: "Use with a transparent variant and no padding only to borrow the press model for a surface that owns its own box. Compose the chrome-free recipe in the useClickableContainer docs instead: it adds no Card styles to the page.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessibility label.",
      required: true,
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler: fires on card surface only.",
    },
    {
      name: "href",
      type: "string",
      description: "Navigation URL. Plain, new-tab, Cmd/Ctrl-click, and middle-click activation all follow the shared navigation rule described on the Link `href` prop.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the card and removes a link destination; the card keeps its tab stop and is announced as disabled.",
      default: "false",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Card content.",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inner padding.",
      default: "4",
    },
    {
      name: "variant",
      type: "'default' | 'transparent' | 'muted' | 'blue' | 'cyan' | 'gray' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow'",
      description: "Background color variant.",
      default: "'default'",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "Resting shadow depth. Often raised to signal the whole card is pressable.",
      default: "'none'",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "onLongPress",
      type: "() => void",
      description: "Called when the card is held for the long-press duration (LONG_PRESS_MS, 500 ms). The hold consumes the touch: the release does not also run onClick, and a touch that moves past the slop first runs neither. Screen readers reach it as the standard long-press action. Offer the same action somewhere in the main UI too.",
    },
  ],
  examples: [
    {
      label: "Card that opens a product page",
      code: `
import {ClickableCard, Heading, Text, VStack} from '@astryxdesign/react-native';

<ClickableCard
  label="View product details"
  href="#"
  padding={4}
>
  <VStack gap={1}>
    <Heading level={3} color="inherit">
      Wireless Headphones
    </Heading>
    <Text color="inherit">Noise-cancelling, 30-hour battery.</Text>
  </VStack>
</ClickableCard>
`,
    },
    {
      label: "Card with a press action and a nested button",
      code: `
import {Button, ClickableCard, HStack, Heading, Text, VStack} from '@astryxdesign/react-native';

<ClickableCard
  label="Team standup notes"
  elevation="low"
  onClick={handleClick}
>
  <VStack gap={2}>
    <Heading level={3}>Team standup notes</Heading>
    <Text color="secondary">Updated 2 hours ago</Text>
    <HStack>
      <Button label="Share" variant="secondary" size="sm" />
    </HStack>
  </VStack>
</ClickableCard>
`,
    },
    {
      label: "Long press",
      code: `
import {ClickableCard, Heading, Text, VStack} from '@astryxdesign/react-native';

<ClickableCard
  label="Kind of Blue"
  elevation="low"
  variant="default"
  onClick={handleClick}
  onLongPress={handleLongPress}
>
  <VStack gap={1}>
    <Heading level={3}>Kind of Blue</Heading>
    <Text color="secondary">Miles Davis · 1959</Text>
  </VStack>
</ClickableCard>
`,
    },
    {
      label: "Navigation grid",
      code: `
import {ClickableCard, Grid, Icon, Text, VStack} from '@astryxdesign/react-native';

<Grid
  columns={2}
  gap={3}
>
  <ClickableCard
    padding={3}
    label="Inbox"
    href="https://example.com/inbox"
  >
    <VStack gap={2}>
      <Icon icon="bell" color="secondary" />
      <Text weight="semibold">Inbox</Text>
    </VStack>
  </ClickableCard>
  <ClickableCard
    padding={3}
    label="People"
    href="https://example.com/people"
  >
    <VStack gap={2}>
      <Icon icon="person" color="secondary" />
      <Text weight="semibold">People</Text>
    </VStack>
  </ClickableCard>
  <ClickableCard
    padding={3}
    label="Saved"
    href="https://example.com/saved"
  >
    <VStack gap={2}>
      <Icon icon="bookmark" color="secondary" />
      <Text weight="semibold">Saved</Text>
    </VStack>
  </ClickableCard>
  <ClickableCard
    padding={3}
    label="Home"
    href="https://example.com/home"
  >
    <VStack gap={2}>
      <Icon icon="home" color="secondary" />
      <Text weight="semibold">Home</Text>
    </VStack>
  </ClickableCard>
</Grid>
`,
    },
  ],
};
