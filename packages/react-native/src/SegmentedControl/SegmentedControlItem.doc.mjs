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
    description: "Individual segment item rendering as a radio button within the segmented control.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "Unique value for this segment, matched against the parent value.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for this segment. Rendered as visible text unless isLabelHidden is true.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Whether the label is visually hidden. When true, only the icon is displayed and label is used as the accessibility label.",
      default: "false",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon element displayed before the label.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether this individual item is disabled. A disabled selected item keeps the control's Tab stop.",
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
