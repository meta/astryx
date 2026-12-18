// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "MediaTheme",
  displayName: "Media Theme",
  import: "@astryxdesign/react-native",
  group: "Utilities",
  category: "Utility",
  keywords: [
    "theme",
    "dark-mode",
    "light-mode",
    "media",
    "inverted",
    "overlay",
    "scrim",
    "toast",
    "tooltip",
  ],
  usage: {
    description: "Provides token overrides for content rendered on inverted surfaces: media overlays, scrims, toasts, and tooltips. The base behavior flips the color scheme so every light and dark token resolves to the correct side. Only a small set of tokens need explicit overrides beyond that. Themes can further customize component appearance on media surfaces via onDark/onLight in defineTheme(), with both token overrides (e.g. \"--color-accent\": \"#90CAF9\") and component overrides (e.g. ghost buttons get a border on dark surfaces).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- mode 'auto' cannot measure the painted surface in React Native and always uses fallback\n- A theme's onDark/onLight component overrides are not applied; only its on-media token overrides are",
    bestPractices: [
      {
        guidance: true,
        description: "Use for any content placed over a dark background (image overlays, video scrims, dark cards) or other inverted surfaces like toasts and tooltips.",
      },
      {
        guidance: true,
        description: "Prefer mode=\"auto\" when the surface color comes from a theme token. A token named \"inverted\" is not guaranteed to be inverted, and auto measures what was actually painted instead of trusting the name. It can even decide that a surface needs no media context at all.",
      },
      {
        guidance: true,
        description: "Pair with a background color: MediaTheme flips the token context but does not add a background. Set a background color on the parent view.",
      },
      {
        guidance: true,
        description: "Themes can customize components on media surfaces via onDark.components and onLight.components in defineTheme(). For example, add a border to ghost buttons on dark surfaces.",
      },
      {
        guidance: false,
        description: "Use MediaTheme for app-level dark mode: use Theme with mode=\"dark\" or mode=\"system\" instead. MediaTheme is for local surface inversions, not page-wide color scheme.",
      },
    ],
  },
  props: [
    {
      name: "mode",
      type: "'dark' | 'light' | 'auto' | 'off'",
      description: "Surface luminance context: dark for content over dark backgrounds (light text, white-tinted interactions), light for content over light backgrounds (dark text, black-tinted interactions), auto to decide from the painted surface (no media context when the ambient text already reads on the surface at 3:1, otherwise the side that reads better), and off to turn it off explicitly. The element renders either way, so a surface can switch contexts without remounting children.",
      required: true,
    },
    {
      name: "fallback",
      type: "'dark' | 'light'",
      description: "Which side auto uses when the surface cannot be measured: during SSR, on the first client frame, and whenever the backdrop is not knowable from CSS, most often a background-image, whose pixels need sampling (useImageMode) rather than a computed style. Ignored unless mode is auto.",
      default: "'dark'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content to render with inverted token context. Components inherit the correct colors automatically.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Auto (uses fallback)",
      code: `
import {MediaTheme} from '@astryxdesign/react-native';

// MediaSample is the doc site’s content (words and a chip that read the media tokens), not a library component.
// MediaSurface is the doc site’s stand-in for the media a MediaTheme sits on, not a library component.
<MediaSurface
  side="dark"
>
  <MediaTheme mode="auto">
    <MediaSample
      title="Media overlay"
      body="Text and actions adapt to the media surface."
      action="Watch now"
    />
  </MediaTheme>
</MediaSurface>
`,
    },
    {
      label: "Content on a dark surface",
      code: `
import {MediaTheme} from '@astryxdesign/react-native';

// MediaSample is the doc site’s content (words and a chip that read the media tokens), not a library component.
// MediaSurface is the doc site’s stand-in for the media a MediaTheme sits on, not a library component.
<MediaSurface
  side="dark"
>
  <MediaTheme mode="dark">
    <MediaSample
      title="Media overlay"
      body="Text and actions adapt to the media surface."
      action="Watch now"
    />
  </MediaTheme>
</MediaSurface>
`,
    },
    {
      label: "Content on a light surface",
      code: `
import {MediaTheme} from '@astryxdesign/react-native';

// MediaSample is the doc site’s content (words and a chip that read the media tokens), not a library component.
// MediaSurface is the doc site’s stand-in for the media a MediaTheme sits on, not a library component.
<MediaSurface
  side="light"
>
  <MediaTheme mode="light">
    <MediaSample
      title="Media overlay"
      body="Text and actions adapt to the media surface."
      action="Watch now"
    />
  </MediaTheme>
</MediaSurface>
`,
    },
  ],
};
