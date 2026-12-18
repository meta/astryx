// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
      description: "Primary label text for the item.",
      required: true,
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon displayed before the label. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "description",
      type: "string",
      description: "Secondary description text displayed below the label.",
    },
    {
      name: "layout",
      type: "'stacked' | 'inline'",
      description: "How the label and description sit together. 'stacked' puts the description on its own line; 'inline' keeps both on one line so the row fits a fixed-height host. Inside a Selector trigger the trigger's padding sizes itself to whichever layout you pick, so both land on the 4 dp rhythm; an InputGroup pins the row height and forces 'inline'.",
      default: "'stacked'",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Additional content rendered after the label and description.",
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
