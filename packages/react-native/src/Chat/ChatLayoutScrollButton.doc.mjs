// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatLayoutScrollButton",
  displayName: "Chat Layout Scroll Button",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "The floating \"scroll to latest\" button above the composer.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The button keeps the library Button/IconButton’s element radius instead of core’s fully rounded pill.",
  },
  props: [
    {
      name: "isVisible",
      type: "boolean",
      description: "isVisible.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler: typically scrolls to bottom and dismisses the new message indicator.",
      required: true,
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
  ],
  examples: [],
};
