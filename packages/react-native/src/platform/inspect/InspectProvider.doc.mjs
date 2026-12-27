// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "InspectProvider",
  displayName: "Inspect Provider",
  import: "@astryxdesign/react-native",
  group: "inspect",
  usage: {
    description: "InspectProvider and useInspectable: the opt-in component inspector.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "registry",
      type: "InspectRegistry",
      description: "The registry to record into (default: one of the provider's own, read with `useInspectRegistry`).",
    },
    {
      name: "isActive",
      type: "boolean",
      description: "Records while true (default false: idle).",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
};
