// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Theme",
  displayName: "Theme",
  import: "@astryxdesign/react-native",
  group: "Utilities",
  category: "Utility",
  keywords: [
    "theme",
    "theming",
    "provider",
    "color-scheme",
  ],
  usage: {
    description: "Wraps a subtree with a specific Astryx theme. Here the theme is a ThemeDefinition generated at build time from the theme packages; core’s runtime defineTheme() objects, its CSS build output and its CSS custom-property tokens are not accepted.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- theme takes a build-time generated ThemeDefinition (npm run theme); runtime defineTheme() objects are not accepted\n- A theme's component overrides (defineTheme components) are converted at build time and applied over each component's own look; hover-only rules and computed values React Native cannot draw are not applied, and each generated theme lists them",
    bestPractices: [
      {
        guidance: true,
        description: "Build app themes ahead of time: here a theme is a ThemeDefinition generated at build time.",
      },
      {
        guidance: true,
        description: "Core’s runtime themes (defineTheme objects created at run time) are not accepted here.",
      },
      {
        guidance: true,
        description: "Token names always start with `--` (e.g. `--color-accent`, `--color-background-surface`). Do not omit the prefix.",
      },
      {
        guidance: false,
        description: "Expect every web component override to apply: each generated theme lists the rules React Native cannot draw, which are left out.",
      },
    ],
  },
  props: [
    {
      name: "theme",
      type: "ThemeDefinition",
      description: "Theme object to apply. Prefer built theme objects for static production themes; use runtime `defineTheme()` for dynamic themes. Its `motion` can set `tempo` (0.75–1.5) and `character` (`'crisp' | 'standard' | 'expressive'`).",
      required: true,
    },
    {
      name: "mode",
      type: "'light' | 'dark' | 'system'",
      description: "Color mode. System takes the page’s light or dark scheme: reset.css makes it the reader’s preference, and the page or its host can set the root’s scheme itself.",
      default: "'system'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content to render with the theme.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Neutral theme",
      code: `
import {Theme, neutralTheme} from '@astryxdesign/react-native';

// ThemeSample is the doc site’s preview (a heading, body text and a primary-action chip drawn from the theme’s tokens), not a library component.
<Theme
  mode="light"
  theme={neutralTheme}
>
  <ThemeSample
    title="Theme preview"
    body="Cards, text, and buttons inherit tokens from the selected theme."
    action="Primary action"
  />
</Theme>
`,
    },
    {
      label: "Second theme (y2k)",
      code: `
import {Theme, y2kTheme} from '@astryxdesign/react-native';

// ThemeSample is the doc site’s preview (a heading, body text and a primary-action chip drawn from the theme’s tokens), not a library component.
<Theme
  theme={y2kTheme}
  mode="light"
>
  <ThemeSample
    title="Theme preview"
    body="Cards, text, and buttons inherit tokens from the selected theme."
    action="Primary action"
  />
</Theme>
`,
    },
    {
      label: "Custom theme",
      code: `
import {Theme} from '@astryxdesign/react-native';

// CustomThemeScreen is the doc site’s small screen (an AppHeader, a panel over a map and a TabBar, drawn in the theme around it), not a library component.
<Theme
  theme={coralTheme}
>
  <CustomThemeScreen />
</Theme>
`,
    },
    {
      label: "Nested theme",
      code: `
import {Theme, neutralTheme, y2kTheme} from '@astryxdesign/react-native';

// ThemeSample is the doc site’s preview (a heading, body text and a primary-action chip drawn from the theme’s tokens), not a library component.
<Theme
  theme={neutralTheme}
  mode="light"
>
  <ThemeSample
    title="Theme preview"
    body="Cards, text, and buttons inherit tokens from the selected theme."
    action="Primary action"
  />
  <Theme theme={y2kTheme} mode="light">
    <ThemeSample
      title="Theme preview"
      body="Cards, text, and buttons inherit tokens from the selected theme."
      action="Primary action"
    />
  </Theme>
</Theme>
`,
    },
  ],
};
