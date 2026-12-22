// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "NativeGestureOwnerProvider",
  displayName: "Native Gesture Owner Provider",
  import: "@astryxdesign/react-native/host",
  group: "hosts",
  usage: {
    description: "The platform's gesture owner under the library's seam: `GestureOwnerView` becomes the owner frame every library drag draws itself in (`useOwnerViewComponent`), inside the platform's `GestureRootView` (iOS: the root that lets a library drag win over the content pop). Where the native views are absent they are plain Views, so this provider is safe everywhere (Jest, web, an app without the pod).\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
};
