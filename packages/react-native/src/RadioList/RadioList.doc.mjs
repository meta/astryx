// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "A group of options where only one can be selected at a time. All options are visible at once, making it easy to compare choices. Use it when users need to pick one option from a small set.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- disabledMessage shows on a long press of an option and is each option’s accessibility hint; core shows it on hover and keyboard focus.\n- No arrow-key roving between options (a single Tab stop): each option is its own screen-reader and keyboard stop.\n- isRequired is shown by the label’s word; React Native 0.88 has no required state for a group, so a field made required only by FormLayout `defaultOptionality` is not announced as required.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep the number of options small: typically 2 to 7 choices.",
      },
      {
        guidance: true,
        description: "Use clear, concise labels that differentiate each option at a glance.",
      },
      {
        guidance: true,
        description: "Pre-select a default option when there's a sensible default; don't leave the group empty unless the choice is optional.",
      },
      {
        guidance: false,
        description: "Use when multiple selections are needed; use CheckboxList instead.",
      },
      {
        guidance: false,
        description: "Use for long lists; use Selector for better discoverability.",
      },
      {
        guidance: false,
        description: "Use horizontal layout with more than 4 options; it wraps awkwardly.",
      },
      {
        guidance: false,
        description: "Wrap a disabled RadioList in Tooltip to explain why it is disabled. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for the radio group (always rendered for accessibility).",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "The currently selected value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback fired when the selected value changes.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "RadioListItem elements.",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Whether to visually hide the label.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed below the label.",
    },
    {
      name: "orientation",
      type: "'vertical' | 'horizontal'",
      description: "Layout direction of the radio items.",
      default: "'vertical'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether all radio items are disabled.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the group is disabled. Applies to the whole-group disabled state (isDisabled), not per item. With isDisabled, shows a tooltip and keeps the radios focusable (selection stays blocked). Use this instead of wrapping a disabled RadioList in Tooltip.",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Whether the radio group is required.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Whether the field is optional (mutually exclusive with isRequired).",
      default: "false",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Status indicator ({ type, message }).",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "Size of the radio controls.",
      default: "'md'",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text for an info icon next to the label.",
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
