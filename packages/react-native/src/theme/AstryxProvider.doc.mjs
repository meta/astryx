// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AstryxProvider",
  displayName: "Astryx Provider",
  group: "theme",
  usage: {
    description: "AstryxProvider (rn-library.md section 3.3; proposal B §1.4) — the library's theme root. Renders no view.\n\nOn React Native (iOS and Android): this library only; no examples here.",
  },
  props: [
    {
      name: "theme",
      type: "ThemeDefinition",
      description: "Default: the parent provider's theme, else core's default theme.",
    },
    {
      name: "tokens",
      type: "ThemeTokenOverrides",
      description: "LIBRARY ADDITION: token values laid over `theme` (or the inherited theme) per mode, at runtime: an accent, radii or\nany colour (theme/tokenOverrides.ts; `tokenOverridesFromCssVariables` reads core custom-property names).",
    },
    {
      name: "nativeTheme",
      type: "NativeTheme",
      description: "Upstream native-theme data: its icons and its `components` override layer.",
    },
    {
      name: "components",
      type: "ThemeComponentOverrides",
      description: "Component overrides applied over the theme's and the native theme's (rules in the generated shape;).\nDefault: the parent provider's.",
    },
    {
      name: "mode",
      type: "ModePreference",
      description: "Default: the parent's mode, else 'system'.",
    },
    {
      name: "fonts",
      type: "FontRegistry",
      description: "The faces the app registered, family → weight → PostScript name (`fonts.ts`). Default: the parent provider's, else the\ntable a host published in this runtime before the bundle ran (the app's host prelude: a namespaced runtime\nneeds no `fonts` prop), else none (system faces).",
    },
    {
      name: "icons",
      type: "IconAssetRegistry",
      description: "icons.",
    },
    {
      name: "textScaleOverride",
      type: "number",
      description: "Test and doc-site only: forces the text scale `scaled()` metrics use instead of reading useWindowDimensions().fontScale,\nand multiplies type in `textStyle()` (`typeScale`), compounding with the system size React Native applies; no caps.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
  ],
};
