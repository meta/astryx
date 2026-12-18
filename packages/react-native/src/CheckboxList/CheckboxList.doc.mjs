// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CheckboxList",
  displayName: "Checkbox List",
  import: "@astryxdesign/react-native",
  group: "Checkbox",
  category: "Form Controls",
  keywords: [
    "checkboxlist",
    "checkbox",
    "checkboxgroup",
    "multichoice",
    "multiselect",
    "checklist",
  ],
  usage: {
    description: "A labelled group of checkboxes whose checked items form a list of values.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- changeAction (optimistic async change with a pending spinner on the toggled item) is web-only: it returns a promise; set isLoading on the item while your own change is pending.\n- disabledMessage shows on a long press of an item and is each item’s accessibility hint; core shows it on hover and keyboard focus.\n- isReadOnly blocks presses and keeps full colour, but React Native has no read-only accessibility state to tell screen readers.\n- The group has no group role: React Native 0.88 has none for a checkbox group, so the label and description are read as text before the items.",
    bestPractices: [
      {
        guidance: false,
        description: "Put buttons or links inside the trailing slot (endContent); the whole row is already tappable, so a nested button creates two competing press targets.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "value",
      type: "ReadonlyArray<string>",
      description: "value.",
    },
    {
      name: "onChange",
      type: "(values: ReadonlyArray<string>) => void",
      description: "onChange.",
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
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "density.",
      default: "'balanced'",
    },
    {
      name: "hasDividers",
      type: "boolean",
      description: "hasDividers.",
      default: "false",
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
      description: "With isDisabled, shows a tooltip and keeps the checkboxes focusable (toggling stays blocked).",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "isReadOnly.",
      default: "false",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "status.",
    },
  ],
  examples: [
    {
      label: "Notification channels",
      code: `
import {CheckboxList, CheckboxListItem} from '@astryxdesign/react-native';

<CheckboxList
  label="Notify me by"
  value={["email"]}
  onChange={setValue}
>
  <CheckboxListItem
    value="email"
    label="Email"
    description="A summary every morning"
  />
  <CheckboxListItem value="push" label="Push notifications" />
  <CheckboxListItem
    value="sms"
    label="Text messages"
    description="Carrier rates may apply"
  />
</CheckboxList>
`,
    },
    {
      label: "Select all (standalone items)",
      code: `
import {CheckboxList, CheckboxListItem} from '@astryxdesign/react-native';

<CheckboxList
  label="Status"
>
  <CheckboxListItem
    label="All statuses"
    isChecked="indeterminate"
    onCheck={handleCheck}
  />
  <CheckboxListItem label="Open" isChecked onCheck={handleCheck} />
  <CheckboxListItem
    label="In review"
    isChecked={false}
    onCheck={handleCheck}
  />
  <CheckboxListItem
    label="Closed"
    isChecked={false}
    onCheck={handleCheck}
  />
</CheckboxList>
`,
    },
  ],
};
