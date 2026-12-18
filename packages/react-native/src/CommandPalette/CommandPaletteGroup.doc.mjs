// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CommandPaletteGroup",
  displayName: "Command Palette Group",
  import: "@astryxdesign/react-native",
  group: "CommandPalette",
  category: "Overlay",
  usage: {
    description: "Visual grouping with a heading label. Place inside CommandPaletteList.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- The group is not named by its heading (React Native has no aria-labelledby): the heading is a header element read before the items.",
  },
  props: [
    {
      name: "heading",
      type: "string",
      description: "Group heading text.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "CommandPaletteItem children.",
      required: true,
    },
  ],
  examples: [],
};
