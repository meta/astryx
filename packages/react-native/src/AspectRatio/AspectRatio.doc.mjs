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
    description: "Aspect Ratio.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- fit='cover'/'contain' give each child the whole box but cannot crop or letterbox it: React Native has no object-fit and a parent cannot size or restyle its child without cloning, so the child must fill the slot itself (an Image with flex 1 and its own resizeMode).\n- Not offered here: `xstyle` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "For a breakpoint-dependent ratio, pass a different ratio as the window width changes.",
      },
      {
        guidance: false,
        description: "Place it in a parent that shrinks to fit its content, such as a row item with no width of its own.",
      },
    ],
  },
  props: [
    {
      name: "ratio",
      type: "number",
      description: "ratio.",
      required: true,
    },
    {
      name: "shape",
      type: "'rectangle' | 'ellipse'",
      description: "shape.",
      default: "'rectangle'",
    },
    {
      name: "fit",
      type: "'cover' | 'contain' | 'center'",
      description: "`cover` and `contain` give the child the whole box, and the child fills it and crops or letterboxes itself (an Image with its own resizeMode); `center` keeps the natural size centered.",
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
