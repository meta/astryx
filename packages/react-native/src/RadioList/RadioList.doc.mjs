// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "RadioList",
  displayName: "Radio List",
  import: "@astryxdesign/react-native",
  group: "Radio",
  category: "Form Controls",
  keywords: [
    "radiolist",
    "radio",
    "radiogroup",
    "radiobutton",
    "optionlist",
    "singlechoice",
    "choicelist",
  ],
  usage: {
    description: "A labelled group of options where exactly one is chosen.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- disabledMessage shows on a long press of an option and is each option’s accessibility hint; core shows it on hover and keyboard focus.\n- No arrow-key roving between options (a single Tab stop): each option is its own screen-reader and keyboard stop.\n- isRequired is shown by the label’s word; React Native 0.88 has no required state for a group, so a field made required only by FormLayout `defaultOptionality` is not announced as required.",
    bestPractices: [],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "onChange.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "orientation",
      type: "'vertical' | 'horizontal'",
      description: "orientation.",
      default: "'vertical'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and keeps the radios focusable (selection stays blocked).",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
    },
  ],
  examples: [
    {
      label: "Shipping speed",
      code: `
import {RadioList, RadioListItem} from '@astryxdesign/react-native';

<RadioList
  label="Shipping"
  value="standard"
  onChange={setValue}
>
  <RadioListItem
    value="standard"
    label="Standard"
    description="5–7 business days"
  />
  <RadioListItem
    value="express"
    label="Express"
    description="2 business days"
  />
  <RadioListItem value="pickup" label="Pick up in store" />
</RadioList>
`,
    },
    {
      label: "Options with prices",
      code: `
import {RadioList, RadioListItem, Text} from '@astryxdesign/react-native';

<RadioList
  label="Plan"
  value="team"
  onChange={setValue}
>
  <RadioListItem
    value="personal"
    label="Personal"
    description="One member"
    endContent={<Text color="secondary">Free</Text>}
  />
  <RadioListItem
    value="team"
    label="Team"
    description="Up to 20 members"
    endContent={<Text color="secondary">$8</Text>}
  />
  <RadioListItem
    value="business"
    label="Business"
    description="Unlimited members"
    endContent={<Text color="secondary">$15</Text>}
  />
</RadioList>
`,
    },
  ],
};
