// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SelectorOption",
  displayName: "Selector Option",
  import: "@astryxdesign/react-native",
  group: "Selector",
  category: "Form Controls",
  usage: {
    description: "SelectorOption is one option row as Selector draws it: an icon, the label and a description.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Core places SelectorOption inside Selector’s renderOption, which is web-only here (a render function returning web UI); Selector rows draw the option label, so the part is placed directly.\n- label and description take words (text slots); core accepts any React node.",
  },
  props: [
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
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "layout",
      type: "'stacked' | 'inline'",
      description: "layout.",
      default: "'stacked'",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
  ],
  examples: [
    {
      label: "Option content",
      code: `
import {SelectorOption} from '@astryxdesign/react-native';

<SelectorOption label="Apple" />
`,
    },
    {
      label: "Icon, description and end content",
      code: `
import {Badge, SelectorOption, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <SelectorOption
    label="Production"
    description="us-east"
    icon="success"
    endContent={<Badge label="Live" variant="success" />}
  />
  <SelectorOption
    label="Staging"
    description="us-west"
    icon="warning"
    endContent={<Badge label="Paused" variant="warning" />}
  />
</VStack>
`,
    },
  ],
};
