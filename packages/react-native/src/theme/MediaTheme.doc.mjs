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
    description: "The base behavior flips the color scheme so every light and dark token resolves to the correct side.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- mode 'auto' cannot measure the painted surface in React Native and always uses fallback\n- A theme's onDark/onLight component overrides are not applied; only its on-media token overrides are\n- Not offered here: `defineTheme()` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Set a background color on the parent view.",
      },
    ],
  },
  props: [
    {
      name: "mode",
      type: "'dark' | 'light' | 'auto' | 'off'",
      description: "mode.",
      required: true,
    },
    {
      name: "fallback",
      type: "'dark' | 'light'",
      description: "Which side auto uses when the backdrop behind the surface cannot be measured.",
      default: "'dark'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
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
