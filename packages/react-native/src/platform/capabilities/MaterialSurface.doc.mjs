// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MaterialSurface",
  displayName: "Material Surface",
  import: "@astryxdesign/react-native",
  group: "capabilities",
  usage: {
    description: "A View painted as a material surface: its fill when opaque, else the backdrop behind its children.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "fill",
      type: "ColorValue",
      description: "The surface's opaque token fill (the translucent fallback lowers its alpha).",
      required: true,
    },
    {
      name: "variant",
      type: "MaterialVariant",
      description: "variant.",
    },
    {
      name: "intensity",
      type: "MaterialIntensity",
      description: "intensity.",
    },
    {
      name: "cornerRadius",
      type: "number",
      description: "cornerRadius.",
    },
    {
      name: "tint",
      type: "ColorValue",
      description: "tint.",
    },
    {
      name: "interactive",
      type: "boolean",
      description: "interactive.",
    },
    {
      name: "material",
      type: "SurfaceMaterial",
      description: "material.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
};
