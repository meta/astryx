// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SegmentedControlItem",
  displayName: "Segmented Control Item",
  import: "@astryxdesign/react-native",
  group: "SegmentedControl",
  category: "Action",
  usage: {
    description: "Segmented Control Item.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "value.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "When true, only the icon is displayed and label is used as the accessibility label.",
      default: "false",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon name drawn before the label.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Segment in a control",
      code: `
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/react-native';

<SegmentedControl
  label="Segmented control"
  value="item-1"
  onChange={setValue}
>
  <SegmentedControlItem value="item-1" label="Item" />
  <SegmentedControlItem value="item-2" label="Other" />
</SegmentedControl>
`,
    },
  ],
};
