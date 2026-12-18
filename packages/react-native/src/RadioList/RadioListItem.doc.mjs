// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "RadioListItem",
  displayName: "Radio List Item",
  import: "@astryxdesign/react-native",
  group: "Radio",
  category: "Form Controls",
  usage: {
    description: "Individual radio item with label, description, and content slots. An enabled option’s touch target grows toward 44 dp through an invisible hit area. It never shrinks below the row and stops at half the gap to a closer neighbour; the row keeps its size. That hit area is the row’s `::after`, so decorate a row with a child.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- label is plain words: core’s rich ReactNode label (with links or buttons inside) and aria-label are web-only; put a Badge or price in endContent.\n- The row is one element, so a control inside startContent or endContent is not reached separately by VoiceOver or TalkBack (touch still reaches it).\n- Outside a RadioList an option is drawn unchosen and does nothing.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Primary label for the radio item. Rich labels may contain links or buttons, which keep their own behavior without selecting the item. The label text names the radio; use aria-label only when that text is absent, or retain every visible label word in the override.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "Value of this radio item.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Secondary content displayed below the label. Links and buttons keep their own press behaviour — the row only delegates presses from its non-interactive surface to the radio.",
    },
    {
      name: "align",
      type: "'center' | 'start' | 'first-line'",
      description: "Vertical alignment of the start and end content against the label, passed through to Item unchanged. `first-line` keeps a small mark (a radio) level with the first line of a wrapped label. See Item.align.",
      default: "'center'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether this individual radio item is disabled.",
      default: "false",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "Content to render before the radio circle.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content to render after the label.",
    },
  ],
  examples: [
    {
      label: "Option in a radio list",
      code: `
import {RadioList, RadioListItem} from '@astryxdesign/react-native';

<RadioList
  label="Radio list"
  value="option-1"
  onChange={setValue}
>
  <RadioListItem value="option-1" label="Option" />
  <RadioListItem value="option-2" label="Another option" />
</RadioList>
`,
    },
  ],
};
