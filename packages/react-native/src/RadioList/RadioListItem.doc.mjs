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
    description: "An enabled option’s touch target grows toward 44 dp through an invisible hit area.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- label is plain words: core’s rich ReactNode label (with links or buttons inside) and aria-label are web-only; put a Badge or price in endContent.\n- The row is one element, so a control inside startContent or endContent is not reached separately by VoiceOver or TalkBack (touch still reaches it).\n- Outside a RadioList an option is drawn unchosen and does nothing.",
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
      name: "description",
      type: "string",
      description: "Secondary text displayed below the label.",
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
      name: "startContent",
      type: "React.ReactNode",
      description: "startContent.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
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
