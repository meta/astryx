// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Overlay layers action or supporting content over media, cards, video, or other bounded surfaces with an optional scrim and reveal behavior.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use overlays for short, contextual actions or labels that belong directly to the underlying media or surface.",
      },
      {
        guidance: true,
        description: "Keep overlay content compact so it remains legible over the scrim and does not obscure important visual information.",
      },
      {
        guidance: false,
        description: "Do not use Overlay for floating content anchored outside the surface. Use Popover, Tooltip, or Dialog for those patterns.",
      },
    ],
  },
  props: [
    {
      name: "content",
      type: "React.ReactNode",
      description: "Content rendered inside the overlay scrim.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Base content such as an image, video, card, or media surface that the overlay sits on top of.",
    },
    {
      name: "showOn",
      type: "'hover' | 'always' | 'focus' | 'hover-or-focus'",
      description: "Visibility trigger. Hover mode also reveals on focus for keyboard accessibility; hover-or-focus is an alias for hover.",
      default: "'always'",
    },
    {
      name: "isOpen",
      type: "boolean",
      description: "Controlled visibility override. When set, this takes precedence over showOn and touch toggle behavior.",
    },
    {
      name: "scrim",
      type: "'dark' | 'light' | 'none'",
      description: "Scrim background mode. Set to 'none' to render overlay content without a scrim background. Native values: `dark` is the web's `\"dark\"`, `light` is the web's `\"light\"`, `none` is the web's `\"false\"`.",
      default: "'dark'",
    },
    {
      name: "position",
      type: "'fill' | 'bottom' | 'top'",
      description: "Where the scrim appears within the base surface.",
      default: "'fill'",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end'",
      description: "Alignment of the overlay content within the scrim.",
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
