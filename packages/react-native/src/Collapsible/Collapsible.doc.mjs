// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Collapsible hides and reveals content behind a trigger button. Use it in settings panels, FAQ pages, or detail views to keep the page scannable while letting users drill into sections they care about. Wrap multiple collapsibles in CollapsibleGroup for accordion behavior. For custom collapsible components, use the `useCollapsible` hook directly (`astryx hook useCollapsible`).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- animatedLayout is web-only (no portable type): the content after a Collapsible moves with the next layout pass (LayoutAnimation), not on a shared motion role up to a container",
    bestPractices: [
      {
        guidance: true,
        description: "Give every trigger a meaningful accessible name. Visible text usually supplies it; custom trigger content should include VisuallyHidden text when its visuals do not.",
      },
      {
        guidance: true,
        description: "Use hasDividers on CollapsibleGroup for FAQ-style lists: built-in row hairlines with themed border tokens, no hand-rolled borders.",
      },
      {
        guidance: true,
        description: "Wrap each Collapsible in an Card for visual separation in accordion layouts, or use CollapsibleGroup's hasDividers for flat lists; don't combine both.",
      },
      {
        guidance: true,
        description: "Use CollapsibleGroup with type=\"single\" for settings or FAQ pages where only one section should be open at a time.",
      },
      {
        guidance: true,
        description: "Use type=\"multiple\" when users need to compare content across sections, like feature lists or pricing tiers.",
      },
      {
        guidance: true,
        description: "Start sections open (defaultIsOpen) when the content is likely needed on first view; don't make users press to see essential info.",
      },
      {
        guidance: false,
        description: "Hide critical or required content behind a collapsible; users may not discover it.",
      },
      {
        guidance: false,
        description: "Nest collapsibles more than two levels deep; it makes content hard to find and navigate.",
      },
      {
        guidance: false,
        description: "Use a collapsible for a single short paragraph; just show the text directly instead.",
      },
    ],
  },
  props: [
    {
      name: "trigger",
      type: "React.ReactNode",
      description: "Content shown in the trigger area (always visible).",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content that collapses and expands.",
    },
    {
      name: "defaultIsOpen",
      type: "boolean",
      description: "Default open state for standalone uncontrolled usage. Ignored when value binds the item to a surrounding CollapsibleGroup.",
      default: "true",
    },
    {
      name: "isOpen",
      type: "boolean",
      description: "Controlled open state for standalone usage. Ignored when value binds the item to a surrounding CollapsibleGroup.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disable the item so its trigger can't be toggled (dimmed and announced as disabled). Doesn't collapse an already-open item.",
      default: "false",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback invoked when standalone open state changes. A surrounding CollapsibleGroup owns grouped state and calls its onChange instead.",
    },
    {
      name: "chevronPosition",
      type: "'start' | 'end'",
      description: "Logical position of Collapsible's disclosure chevron. `end` (default) follows the label, pointing down when collapsed and up when expanded. `start` precedes the label, pointing inward toward content when collapsed (mirrored under RTL) and down when expanded. Inside a CollapsibleGroup this defaults to the group's chevronPosition.",
      default: "'end'",
    },
    {
      name: "value",
      type: "string",
      description: "Identifier used for group coordination. When set inside a CollapsibleGroup, the group owns open state and its onChange is the notification callback.",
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
