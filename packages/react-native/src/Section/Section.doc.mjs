// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Section",
  displayName: "Section",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  keywords: [
    "section",
    "panel",
    "container",
    "group",
    "fieldset",
    "region",
    "block",
  ],
  usage: {
    description: "A painted page region that groups related content.\n\nOn React Native (iOS and Android): it matches the web component.\n\nDifferences from the web component:\n- Not offered here: `xstyle` (web only).",
    bestPractices: [],
  },
  props: [
    {
      name: "variant",
      type: "'section' | 'transparent' | 'muted'",
      description: "variant.",
      default: "'section'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "dividers",
      type: "ReadonlyArray<'top' | 'bottom' | 'start' | 'end'>",
      description: "dividers.",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "padding.",
      default: "4",
    },
    {
      name: "paddingInline",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingInline.",
    },
    {
      name: "paddingInlineStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingInlineStart.",
    },
    {
      name: "paddingInlineEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingInlineEnd.",
    },
    {
      name: "paddingBlock",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingBlock.",
    },
    {
      name: "paddingBlockStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingBlockStart.",
    },
    {
      name: "paddingBlockEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "paddingBlockEnd.",
    },
  ],
  examples: [
    {
      label: "Page section",
      code: `
import {Heading, Section, Text, VStack} from '@astryxdesign/react-native';

<Section>
  <VStack gap={2}>
    <Heading level={3}>Notifications</Heading>
    <Text color="secondary">
      Choose which updates reach you and how often.
    </Text>
  </VStack>
</Section>
`,
    },
    {
      label: "Same-background sections with dividers",
      code: `
import {Heading, Section, Text, VStack} from '@astryxdesign/react-native';

<>
  <Section
    dividers={["bottom"]}
  >
    <VStack gap={2}>
      <Heading level={3}>Notifications</Heading>
      <Text color="secondary">
        Choose which updates reach you and how often.
      </Text>
    </VStack>
  </Section>
  <Section
    dividers={["bottom"]}
  >
    <Text>Privacy</Text>
  </Section>
  <Section><Text>Accessibility</Text></Section>
</>
`,
    },
    {
      label: "Full-bleed divider above an inset one",
      code: `
import {Divider, Section, Text, VStack} from '@astryxdesign/react-native';

<Section
  padding={0}
  variant="muted"
>
  <VStack gap={3} padding={4}>
    <Text>Account</Text>
    <Divider isFullBleed />
    <Text>Security</Text>
    <Divider />
    <Text>Privacy</Text>
  </VStack>
</Section>
`,
    },
    {
      label: "Logical padding",
      code: `
import {Heading, Section, Text, VStack} from '@astryxdesign/react-native';

<Section
  padding={2}
  paddingInline={6}
  paddingInlineStart={10}
  paddingInlineEnd={1}
  paddingBlock={3}
  paddingBlockStart={0.5}
  paddingBlockEnd={8}
>
  <VStack gap={2}>
    <Heading level={3}>Notifications</Heading>
    <Text color="secondary">
      Choose which updates reach you and how often.
    </Text>
  </VStack>
</Section>
`,
    },
  ],
};
