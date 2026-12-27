// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CheckboxListItem",
  displayName: "Checkbox List Item",
  import: "@astryxdesign/react-native",
  group: "Checkbox",
  category: "Form Controls",
  usage: {
    description: "One checkbox row of a CheckboxList, or a standalone checkbox row.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- label is plain words: core’s rich ReactNode label (with links or buttons inside) and aria-label are web-only; put a Badge or count in endContent.\n- The row is one element, so a control inside endContent is not reached separately by VoiceOver or TalkBack (touch still reaches it).\n- Inside the library’s List (core standalone mode) the row does not read List’s density; it uses the balanced default.\n- Not offered here: `changeAction` (web only).",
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
    },
    {
      name: "description",
      type: "string",
      description: "Read as the checkbox's accessibility hint, so assistive technology can tell it is the explanation for that choice.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "align",
      type: "'center' | 'start' | 'first-line'",
      description: "align.",
      default: "'center'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
      default: "false",
    },
    {
      name: "isChecked",
      type: "CheckboxValue",
      description: "isChecked.",
    },
    {
      name: "onCheck",
      type: "(checked: boolean) => void",
      description: "onCheck.",
    },
  ],
  examples: [
    {
      label: "Standalone item in a list",
      code: `
import {CheckboxList, CheckboxListItem} from '@astryxdesign/react-native';

<CheckboxList
  label="View options"
>
  <CheckboxListItem
    label="Show completed tasks"
    isChecked={false}
    onCheck={setIsChecked}
  />
</CheckboxList>
`,
    },
    {
      label: "Collection mode with a badge",
      code: `
import {Badge, CheckboxList, CheckboxListItem} from '@astryxdesign/react-native';

<CheckboxList
  label="Plans to compare"
  value={["pro"]}
  onChange={setValue}
>
  <CheckboxListItem label="Free" value="free" />
  <CheckboxListItem
    label="Pro plan"
    value="pro"
    endContent={<Badge label="Recommended" />}
  />
  <CheckboxListItem
    label="Enterprise"
    value="enterprise"
    description="Contact sales"
  />
</CheckboxList>
`,
    },
  ],
};
