// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Divider",
  displayName: "Divider",
  import: "@astryxdesign/react-native",
  category: "Layout",
  keywords: [
    "divider",
    "separator",
    "hr",
    "rule",
    "line",
    "border",
    "spacer",
    "horizontal rule",
  ],
  usage: {
    description: "A line that separates sections, with an optional centred label.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Not announced as a separator: React Native has no separator role, so an unlabelled divider is hidden from screen readers and a labelled one reads as its label text\n- isFullBleed cancels the padding of the nearest HStack, VStack or Stack only; inside any other container (which publishes no padding) it has no effect",
    bestPractices: [],
  },
  props: [
    {
      name: "orientation",
      type: "'horizontal' | 'vertical'",
      description: "orientation.",
      default: "'horizontal'",
    },
    {
      name: "label",
      type: "string",
      description: "An empty string renders no label.",
    },
    {
      name: "variant",
      type: "'subtle' | 'strong'",
      description: "variant.",
      default: "'subtle'",
    },
    {
      name: "isFullBleed",
      type: "boolean",
      description: "isFullBleed.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Between sections",
      code: `
import {Divider, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Text>Account details</Text>
  <Divider />
  <Text>Notification settings</Text>
</VStack>
`,
    },
    {
      label: "Vertical, between row items",
      code: `
import {Divider, HStack, Icon, Text, VStack} from '@astryxdesign/react-native';

<HStack
  gap={3}
  vAlign="stretch"
>
  <VStack gap={1} hAlign="center">
    <Icon icon="create" />
    <Text>Edit</Text>
    <Text type="supporting" color="secondary">Rename</Text>
  </VStack>
  <Divider orientation="vertical" />
  <VStack gap={1} hAlign="center">
    <Icon icon="share" />
    <Text>Share</Text>
    <Text type="supporting" color="secondary">Link</Text>
  </VStack>
  <Divider orientation="vertical" />
  <VStack gap={1} hAlign="center">
    <Icon icon="trash" />
    <Text>Delete</Text>
    <Text type="supporting" color="secondary">Trash</Text>
  </VStack>
</HStack>
`,
    },
    {
      label: "Full bleed inside a padded stack",
      code: `
import {Divider, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
  padding={4}
>
  <Text>Reaches the stack edges</Text>
  <Divider isFullBleed />
  <Text>Below the divider</Text>
</VStack>
`,
    },
  ],
};
