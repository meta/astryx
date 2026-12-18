// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Section is the correct way to create page regions and group related content on a page. Use it for settings groups, form sections, sidebar areas, or any time you need visual separation between parts of a page. If you are tempted to use a Card for a page section, use Section instead.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use Section for page-level grouping: settings panels, form groups, sidebar regions. These are sections of a page, not discrete items.",
      },
      {
        guidance: true,
        description: "Start with the default variant. Use muted only to call attention to a specific region.",
      },
      {
        guidance: true,
        description: "Add dividers between same-background sections that need separation.",
      },
      {
        guidance: true,
        description: "Combine with a heading + Stack for a typical page section pattern.",
      },
      {
        guidance: false,
        description: "Use Card when you mean Section. Cards are for discrete items (one notification, one profile). Sections are for page regions.",
      },
      {
        guidance: true,
        description: "To center a Section, set marginInlineStart and marginInlineEnd to 'auto' in xstyle. If Astryx source is compiled in your app's own StyleX pass, the marginInline shorthand loses to Section's own inline margins.",
      },
    ],
  },
  props: [
    {
      name: "variant",
      type: "'section' | 'transparent' | 'muted'",
      description: "Background variant applied to the section container.",
      default: "'section'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content rendered inside the section.",
    },
    {
      name: "dividers",
      type: "ReadonlyArray<'top' | 'bottom' | 'start' | 'end'>",
      description: "Which sides of the section have divider borders.",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Internal padding using the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10). Use padding={0} for edge-to-edge content.",
      default: "4",
    },
    {
      name: "paddingInline",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inline (horizontal) padding override. Overrides only the inline-axis padding while preserving block padding from `padding` or the container theme default. Accepts the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10).",
    },
    {
      name: "paddingInlineStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inline-start padding override (left in LTR, right in RTL). Overrides paddingInline and padding on that edge only.",
    },
    {
      name: "paddingInlineEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inline-end padding override (right in LTR, left in RTL). Overrides paddingInline and padding on that edge only.",
    },
    {
      name: "paddingBlock",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Block (vertical) padding override. Overrides only the block-axis padding while preserving inline padding from `padding` or the container theme default. Accepts the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10).",
    },
    {
      name: "paddingBlockStart",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Block-start (top) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.",
    },
    {
      name: "paddingBlockEnd",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Block-end (bottom) padding, using the spacing scale. Overrides paddingBlock and padding on that edge only.",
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
