// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "PlatformSymbol",
  displayName: "Platform Symbol",
  import: "@astryxdesign/react-native",
  group: "capabilities",
  usage: {
    description: "PlatformSymbol and Icon's symbol path. PlatformSymbol draws an Astryx icon name with the platform's `SymbolView` (SF Symbols on iOS, through `@astryxdesign/react-native`) and renders `fallback` wherever the view is absent, the platform is off, or the name has no faithful symbol (`SYMBOL_NAMES`, with the iOS version that introduced it). Icon draws a platform symbol only where the provider's icon source is `platform` for the current theme (opt-in, so icon fidelity can be compared), or the theme itself asks for platform icons (ThemeDefinition `native.iconSource`, iOS Default). Under Bold Text the weight steps up one (as SF Symbols follow the text weight); under Reduce Motion `effect` is dropped.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "icon",
      type: "string",
      description: "An Astryx icon name (built-in, e.g. `close`, `chevronRight`), resolved through `SYMBOL_NAMES`.",
      required: true,
    },
    {
      name: "size",
      type: "number",
      description: "Side of the square in dp (already text-scaled by the library).",
      required: true,
    },
    {
      name: "color",
      type: "ColorValue",
      description: "color.",
      required: true,
    },
    {
      name: "weight",
      type: "SymbolWeight",
      description: "weight.",
    },
    {
      name: "effect",
      type: "SymbolEffect",
      description: "effect.",
    },
    {
      name: "mirrored",
      type: "boolean",
      description: "Mirror for right-to-left layouts (the library decides which icons mirror).",
    },
    {
      name: "style",
      type: "StyleProp<ViewStyle>",
      description: "style.",
    },
    {
      name: "fallback",
      type: "React.ReactNode",
      description: "Drawn where no platform symbol draws `icon` (default: nothing).",
    },
  ],
};
