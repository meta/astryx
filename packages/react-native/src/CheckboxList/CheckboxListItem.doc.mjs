// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CheckboxListItem",
  displayName: "Checkbox List Item",
  import: "@astryxdesign/react-native",
  group: "Checkbox",
  category: "Form Controls",
  usage: {
    description: "Individual checkbox item with label, description, and end content slot. Works in collection mode (inside a CheckboxList with a value array) or standalone mode (inside List, or inside a CheckboxList without value, such as a select-all item). A toggleable row is one press target: a touch on the label, the description or the box itself shows the pressed state on the row and its checkbox together.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- label is plain words: core’s rich ReactNode label (with links or buttons inside) and aria-label are web-only; put a Badge or count in endContent.\n- The row is one element, so a control inside endContent is not reached separately by VoiceOver or TalkBack (touch still reaches it).\n- Inside the library’s List (core standalone mode) the row does not read List’s density; it uses the balanced default.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Primary text label for the item. Rich labels may contain links or buttons, which keep their own behavior without toggling the item. A ReactNode label names the checkbox from its visible text; pass aria-label only when that text is absent, or include all visible label words in the override.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "Identity key. Required when the parent CheckboxList has a value array; the item throws without it there.",
    },
    {
      name: "description",
      type: "string",
      description: "Secondary content below the label. String or ReactNode. Exposed as the checkbox's accessible description through aria-describedby, so assistive technology can tell it is the explanation for that choice.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content rendered after the label area.",
    },
    {
      name: "align",
      type: "'center' | 'start' | 'first-line'",
      description: "Vertical alignment of the start and end content against the label, passed through to Item unchanged. `first-line` keeps a small mark (a checkbox) level with the first line of a wrapped label. See Item.align.",
      default: "'center'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether this individual item is disabled.",
      default: "false",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Whether this item is loading. Shows a spinner inside the checkbox and blocks interaction on this item. In collection mode, the toggled item also shows this automatically while the parent changeAction is pending.",
      default: "false",
    },
    {
      name: "isChecked",
      type: "CheckboxValue",
      description: "Direct checked state in standalone mode: inside List, or inside a CheckboxList without value (for example, a select-all item). Ignored when the parent CheckboxList has a value array.",
    },
    {
      name: "onCheck",
      type: "(checked: boolean) => void",
      description: "Direct check handler in standalone mode: inside List, or inside a CheckboxList without value. Ignored when the parent CheckboxList has a value array; that list's onChange receives the change.",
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
