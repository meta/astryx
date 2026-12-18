// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AspectRatio",
  displayName: "Aspect Ratio",
  import: "@astryxdesign/react-native",
  category: "Layout",
  keywords: [
    "aspect-ratio",
    "ratio",
    "proportion",
    "responsive",
    "embed",
    "container",
    "widescreen",
    "thumbnail",
    "letterbox",
    "crop",
  ],
  usage: {
    description: "Maintains a fixed width-to-height ratio for its children as its container resizes. Use it for media containers like videos, images, thumbnails, or any content that needs consistent proportions. It takes its width from the container and derives its height from the ratio, so it needs an ancestor with a definite width.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- fit='cover'/'contain' give each child the whole box but cannot crop or letterbox it: React Native has no object-fit and a parent cannot size or restyle its child without cloning, so the child must fill the slot itself (an Image with flex 1 and its own resizeMode).",
    bestPractices: [
      {
        guidance: true,
        description: "Express the ratio as a fraction for readability — `ratio={16 / 9}` rather than `ratio={1.78}`. It is a number, so the string form `ratio=\"16/9\"` is a type error.",
      },
      {
        guidance: true,
        description: "Use for media that needs consistent proportions across screen sizes.",
      },
      {
        guidance: true,
        description: "Use `fit=\"cover\"` for images and video so the component sizes the child; the child should not repeat `width`/`height`/`objectFit` styles.",
      },
      {
        guidance: true,
        description: "Pass one child. With `fit` set, every direct child is stretched to fill the box, so put an overlay or caption inside a single wrapper child rather than passing it as a second child.",
      },
      {
        guidance: true,
        description: "Describe media children with `alt`, or `alt=\"\"` when the image is decorative. AspectRatio adds no role and no accessible name of its own, so the child carries the whole accessible description.",
      },
      {
        guidance: true,
        description: "For a breakpoint-dependent ratio, pass a different ratio as the window width changes.",
      },
      {
        guidance: false,
        description: "Use for general layout containers; use standard layout components instead.",
      },
      {
        guidance: false,
        description: "Nest AspectRatio containers; one level is sufficient.",
      },
      {
        guidance: false,
        description: "Constrain the height on its own. The width comes from the container, so a `height` or `maxHeight` by itself clamps the box off ratio; pair it with `width: \"auto\"` to size from the height instead.",
      },
      {
        guidance: false,
        description: "Place it in a parent that shrinks to fit its content, such as a row item with no width of its own. It contributes no intrinsic width there and collapses to zero.",
      },
    ],
  },
  props: [
    {
      name: "ratio",
      type: "number",
      description: "Aspect ratio as width/height (e.g. 16/9, 1). Emitted as a class-level declaration (never inline), so `xstyle` rules or unlayered consumer CSS can override it responsively.",
      required: true,
    },
    {
      name: "shape",
      type: "'rectangle' | 'ellipse'",
      description: "Container shape. Both respect the `ratio`. `ellipse` clips to an oval (a circle when `ratio={1}`).",
      default: "'rectangle'",
    },
    {
      name: "fit",
      type: "'cover' | 'contain' | 'center'",
      description: "How the child is sized inside the ratio box. `cover` fills and crops media, `contain` fills and letterboxes, `center` keeps the natural size centered. When omitted, the child styles itself.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content positioned absolutely to fill the container.",
      required: true,
    },
  ],
  examples: [
    {
      label: "16:9 box",
      code: `
import {AspectRatio} from '@astryxdesign/react-native';

// SampleBlock is a placeholder box the doc site draws, not a library component.
<AspectRatio
  ratio={16 / 9}
>
  <SampleBlock label="16:9" />
</AspectRatio>
`,
    },
    {
      label: "Circle (ratio 1, ellipse)",
      code: `
import {AspectRatio} from '@astryxdesign/react-native';

// SampleBlock is a placeholder box the doc site draws, not a library component.
<AspectRatio
  ratio={1}
  shape="ellipse"
  fit="cover"
>
  <SampleBlock label="1:1" />
</AspectRatio>
`,
    },
    {
      label: "Portrait 3:4",
      code: `
import {AspectRatio} from '@astryxdesign/react-native';

// SampleBlock is a placeholder box the doc site draws, not a library component.
<AspectRatio
  ratio={3 / 4}
  fit="center"
>
  <SampleBlock label="3:4" />
</AspectRatio>
`,
    },
  ],
};
