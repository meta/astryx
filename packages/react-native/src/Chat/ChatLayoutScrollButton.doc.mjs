// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatLayoutScrollButton",
  displayName: "Chat Layout Scroll Button",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Floating scroll-to-bottom button that appears when the user scrolls away from the latest messages. It fades in as a compact icon button and expands to show a label when new messages arrive. ChatLayout renders this by default: pass a custom element to the scrollButton prop to override, or null to hide it entirely.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The button keeps the library Button/IconButton’s element radius instead of core’s fully rounded pill.",
  },
  props: [
    {
      name: "isVisible",
      type: "boolean",
      description: "Whether the button is visible. Bind to a scroll-position check so the button only appears when the user has scrolled up.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Optional label that expands the button (e.g. \"New messages\"). Use to signal unread content below the fold.",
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
