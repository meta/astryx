// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SelectableCard",
  displayName: "Selectable Card",
  import: "@astryxdesign/react-native",
  group: "Card",
  category: "Container",
  keywords: [
    "card",
    "selectable",
    "toggle",
    "checkbox",
    "radio",
    "selection",
  ],
  usage: {
    description: "A card that toggles between selected and unselected states with an accent border. For navigation use ClickableCard.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- press feedback follows core’s touch press model for cards (useRowPressFeedback: 150 ms onset, a flash for a quick tap, a fade over motion.medium; Android ripple); in light mode `color.overlayPressed` reads lighter than UIKit’s list highlight, and the feel is unverified on a device\n- a screen reader reads the card as one checkbox named by label; press controls nested inside are not separate screen-reader elements\n- disabled content is not dimmed (no opacity): only children that inherit the owner colour draw in the disabled ink\n- a selection ring colour for a theme-added variant (core --selectable-card-ring-color) is not offered: variants are a closed set\n- padding defaults to spacing step 4 under every theme (no theme card-padding token); width, height and maxWidth are web-only",
    bestPractices: [
      {
        guidance: true,
        description: "Use for multi-select choices: filter chips, feature add-ons, or option grids where several can be on.",
      },
      {
        guidance: true,
        description: "Use for multi-select groups; track the selected IDs in a Set.",
      },
      {
        guidance: true,
        description: "Toggle selection with a press.",
      },
      {
        guidance: false,
        description: "Use for navigation; use ClickableCard for that.",
      },
      {
        guidance: false,
        description: "Use for a single-select group: each card is a checkbox, so assistive technology announces a multi-select group, one checkbox per card.",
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
      name: "isSelected",
      type: "boolean",
      description: "Controlled selection state.",
      required: true,
    },
    {
      name: "onChange",
      type: "(isSelected: boolean) => void",
      description: "Called when toggled.",
      required: true,
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the card.",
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
      description: "Resting shadow depth. The selection ring composes on top, so a selected card keeps its shadow.",
      default: "'none'",
    },
  ],
  examples: [
    {
      label: "Selectable plan card",
      code: `
import {Heading, SelectableCard, Text, VStack} from '@astryxdesign/react-native';

<SelectableCard
  label="Pro plan"
  isSelected
  padding={4}
  onChange={setIsSelected}
>
  <VStack gap={1}>
    <Heading level={3}>Pro plan</Heading>
    <Text>
      $29/month, unlimited projects and priority support.
    </Text>
  </VStack>
</SelectableCard>
`,
    },
    {
      label: "Add-ons",
      code: `
import {SelectableCard, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <SelectableCard
    label="Extra storage, $5 a month"
    isSelected
    onChange={handleChange}
  >
    <VStack gap={1}>
      <Text weight="semibold">Extra storage</Text>
      <Text type="supporting">$5/mo</Text>
    </VStack>
  </SelectableCard>
  <SelectableCard
    label="Priority support, $19 a month"
    isSelected={false}
    onChange={handleChange}
  >
    <VStack gap={1}>
      <Text weight="semibold">Priority support</Text>
      <Text type="supporting">$19/mo</Text>
    </VStack>
  </SelectableCard>
  <SelectableCard
    label="Audit log, $9 a month"
    isSelected={false}
    onChange={handleChange}
  >
    <VStack gap={1}>
      <Text weight="semibold">Audit log</Text>
      <Text type="supporting">$9/mo</Text>
    </VStack>
  </SelectableCard>
</VStack>
`,
    },
  ],
};
