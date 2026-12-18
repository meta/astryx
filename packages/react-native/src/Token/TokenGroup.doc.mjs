// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TokenGroup",
  displayName: "Token Group",
  import: "@astryxdesign/react-native",
  group: "Token",
  usage: {
    description: "A named set of selectable tokens, single or multiple selection, wrapping or in one scrolling row.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Token children; give each a `value` when the group selects.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the group.",
      required: true,
    },
    {
      name: "backGesture",
      type: "'always' | 'atLeadingEdge' | 'never'",
      description: "When the back gesture may begin on a drag that starts on a scrolling row (`layout=\"scroll\"`). 'atLeadingEdge' (the default): only once it shows its first token; until then the drag scrolls. 'always': a drag toward the back direction goes back from any position; the other way still scrolls. 'never': the row keeps every horizontal drag. Under every value the leading screen-edge strip still goes back on iOS.",
    },
    {
      name: "type",
      type: "'single' | 'multiple'",
      description: "Selection mode: one token at a time, or many.",
    },
    {
      name: "value",
      type: "ReadonlyArray<string>",
      description: "The selected tokens' values (single: zero or one). With onChange, members are filter tokens.",
    },
    {
      name: "onChange",
      type: "(value: ReadonlyArray<string>) => void",
      description: "Called with the new selected values.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Default size for chips in the group; a token's own size wins.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether every token in the group is disabled.",
    },
    {
      name: "layout",
      type: "'wrap' | 'scroll'",
      description: "Wrap onto more lines, or one horizontally scrolling row.",
    },
    {
      name: "id",
      type: "string",
      description: "Stable identifier: testID and nativeID on the base target.",
    },
    {
      name: "isHidden",
      type: "boolean",
      description: "Removes the component from layout and from the accessibility tree without unmounting it.",
    },
  ],
};
