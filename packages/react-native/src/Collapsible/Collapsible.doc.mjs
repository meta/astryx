// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Collapsible",
  displayName: "Collapsible",
  import: "@astryxdesign/react-native",
  group: "Collapsible",
  category: "Container",
  keywords: [
    "accordion",
    "collapse",
    "expandable",
    "disclosure",
    "toggle",
    "panel",
    "foldable",
    "expander",
    "expand",
  ],
  usage: {
    description: "A trigger row that shows and hides its content.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- animatedLayout is web-only (no portable type): the content after a Collapsible moves with the next layout pass (LayoutAnimation), not on a shared motion role up to a container\n- Not offered here: `useCollapsible` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Start sections open (defaultIsOpen) when the content is likely needed on first view; don't make users press to see essential info.",
      },
    ],
  },
  props: [
    {
      name: "trigger",
      type: "React.ReactNode",
      description: "trigger.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "defaultIsOpen",
      type: "boolean",
      description: "defaultIsOpen.",
      default: "true",
    },
    {
      name: "isOpen",
      type: "boolean",
      description: "isOpen.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disable the item so its trigger can't be toggled (dimmed and announced as disabled).",
      default: "false",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
    },
    {
      name: "chevronPosition",
      type: "'start' | 'end'",
      description: "chevronPosition.",
      default: "'end'",
    },
    {
      name: "value",
      type: "string",
      description: "value.",
    },
  ],
  examples: [
    {
      label: "Collapsible",
      code: `
import {Card, Collapsible, Text} from '@astryxdesign/react-native';

<Card>
  <Collapsible
    trigger="Order details"
    isOpen
    onOpenChange={setIsOpen}
  >
    <Text>2 items, shipped Monday.</Text>
  </Collapsible>
</Card>
`,
    },
    {
      label: "Starts closed, keeps its own state",
      code: `
import {Card, Collapsible, Text} from '@astryxdesign/react-native';

<Card>
  <Collapsible
    defaultIsOpen={false}
    trigger="Shipping and returns"
  >
    <Text>
      Orders ship within two business days. Returns are free for 30 days.
    </Text>
  </Collapsible>
</Card>
`,
    },
    {
      label: "Trigger with an icon and supporting words",
      code: `
import {Card, Collapsible, HStack, Icon, Text, VStack} from '@astryxdesign/react-native';

<Card>
  <Collapsible
    chevronPosition="start"
    trigger={
      <HStack gap={2} vAlign="center">
        <Icon icon="info" size="sm" />
        <VStack>
          <Text weight="medium">Billing details</Text>
          <Text type="supporting" color="secondary">
            Card ending 4242
          </Text>
        </VStack>
      </HStack>
    }
  >
    <Text>
      Next invoice on the 1st. Change the card from the billing page.
    </Text>
  </Collapsible>
</Card>
`,
    },
  ],
};
