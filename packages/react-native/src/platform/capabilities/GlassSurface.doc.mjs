// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "GlassSurface",
  displayName: "Glass Surface",
  import: "@astryxdesign/react-native",
  group: "capabilities",
  usage: {
    description: "A View painted as chrome glass. With the platform's glass view the view IS the glass and its children sit inside it; otherwise a View with the material layer (or solid fill) behind its children. Layout, accessibility and touch props apply to the outer view in every paint.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "material",
      type: "SurfaceMaterial",
      description: "Default `'material'`: the glass wherever it exists (see `useGlassPaint`).",
    },
    {
      name: "variant",
      type: "'regular' | 'clear'",
      description: "`regular` (default) or `clear` glass.",
    },
    {
      name: "tint",
      type: "ColorValue | null",
      description: "The glass tint; default the chrome tint (`backgroundSurface` at 0.6). `null` leaves the glass untinted.",
    },
    {
      name: "isInteractive",
      type: "boolean",
      description: "The glass responds to presses on the content (press, stretch, shimmer). Default false.",
    },
    {
      name: "cornerRadius",
      type: "number | 'capsule'",
      description: "Corner radius in pt, or `'capsule'` (half the short side, kept as the surface resizes).",
    },
    {
      name: "fill",
      type: "ColorValue",
      description: "The solid and translucent paints' colour. Default `backgroundSurface`.",
    },
    {
      name: "opaqueStyle",
      type: "StyleProp<ViewStyle>",
      description: "Extra style under the opaque paint only (a shadow a floating bar keeps when solid).",
    },
    {
      name: "paintState",
      type: "GlassPaintState",
      description: "Paint chosen by the caller (`useGlassPaint()`), so a component that branches on it does not resolve it twice.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "isMaterialized",
      type: "boolean",
      description: "isMaterialized.",
    },
    {
      name: "animatesLayout",
      type: "boolean",
      description: "animatesLayout.",
    },
    {
      name: "morph",
      type: "{readonly from: GlassShape; readonly to: GlassShape}",
      description: "A shape morph: the glass takes the shape between `from` and `to` at `progress` (on the UI thread).",
    },
    {
      name: "progress",
      type: "number | Animated.Value | Animated.AnimatedInterpolation<number>",
      description: "0…1 through the morph: a number, or an Animated value (the native driver updates the native view).",
    },
    {
      name: "intensity",
      type: "MaterialIntensity",
      description: "The blur material below iOS 26.",
    },
  ],
};
