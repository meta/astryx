// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Overlay",
  displayName: "Overlay",
  import: "@astryxdesign/react-native",
  group: "Overlay",
  category: "Overlay",
  keywords: [
    "overlay",
    "scrim",
    "media",
    "hover",
    "focus",
    "image",
    "card",
  ],
  usage: {
    description: "Compact actions or labels layered over media, a card or another bounded surface, with an optional scrim and a reveal rule.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "content",
      type: "React.ReactNode",
      description: "content.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "showOn",
      type: "'hover' | 'always' | 'focus' | 'hover-or-focus'",
      description: "showOn.",
      default: "'always'",
    },
    {
      name: "isOpen",
      type: "boolean",
      description: "isOpen.",
    },
    {
      name: "scrim",
      type: "'dark' | 'light' | 'none'",
      description: "Set to 'none' to render overlay content without a scrim background. Native values: `dark` is the web's `\"dark\"`, `light` is the web's `\"light\"`, `none` is the web's `\"false\"`.",
      default: "'dark'",
    },
    {
      name: "position",
      type: "'fill' | 'bottom' | 'top'",
      description: "position.",
      default: "'fill'",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end'",
      description: "align.",
      default: "'end'",
    },
  ],
  examples: [
    {
      label: "Quick action over media",
      code: `
import {Overlay} from '@astryxdesign/react-native';

// PhotoSample is the doc site’s sample photo (a bundled image), not a library component.
// ActionSample is a plain pressable the doc site draws as the overlay’s action, not a library component.
<Overlay
  content={<ActionSample label="Quick view" />}
>
  <PhotoSample label="A dusk sky, purple to orange" />
</Overlay>
`,
    },
    {
      label: "Revealed by a pointer or a tap",
      code: `
import {Overlay} from '@astryxdesign/react-native';

// PhotoSample is the doc site’s sample photo (a bundled image), not a library component.
// ActionSample is a plain pressable the doc site draws as the overlay’s action, not a library component.
<>
  <Overlay
    showOn="hover"
    content={<ActionSample label="Quick view" />}
  >
    <PhotoSample label="A dusk sky, purple to orange" />
  </Overlay>
  <Overlay
    showOn="hover"
    isOpen
    content={<ActionSample label="Quick view" />}
  >
    <PhotoSample label="A dusk sky, purple to orange" />
  </Overlay>
</>
`,
    },
    {
      label: "Caption strip at the bottom",
      code: `
import {Overlay, Text} from '@astryxdesign/react-native';

// PhotoSample is the doc site’s sample photo (a bundled image), not a library component.
<Overlay
  position="bottom"
  align="start"
  content={<Text id="overlay-caption">Sunrise over the bay</Text>}
>
  <PhotoSample label="A dusk sky, purple to orange" />
</Overlay>
`,
    },
  ],
};
