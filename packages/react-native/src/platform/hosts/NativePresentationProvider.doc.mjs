// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "NativePresentationProvider",
  displayName: "Native Presentation Provider",
  import: "@astryxdesign/react-native/host",
  group: "hosts",
  usage: {
    description: "The platform's presentation host (UIKit sheets and popovers) under the library's `PresentationHostProvider`.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
};
