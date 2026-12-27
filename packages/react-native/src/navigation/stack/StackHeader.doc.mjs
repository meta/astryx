// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "StackHeader",
  displayName: "Stack Header",
  import: "@astryxdesign/react-native/navigation",
  group: "stack",
  usage: {
    description: "The screen's header, composed from parts. Renders nothing in the content; sets its navigator's options for this screen whenever the parts change.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "heading",
      type: "React.ReactElement",
      description: "The bar row's title: `StackHeaderTitle` (small) or `StackHeaderLargeTitle` (large, in the row beside the buttons).",
    },
    {
      name: "title",
      type: "React.ReactElement",
      description: "Under the bar row: a `StackHeaderLargeTitle` that collapses into the row on scroll.",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "The bar row's leading buttons.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "The bar row's trailing buttons; a `StackHeaderSearch` here sits in the bar.",
    },
    {
      name: "search",
      type: "React.ReactElement",
      description: "Under the title: a `StackHeaderSearch`.",
    },
  ],
};
