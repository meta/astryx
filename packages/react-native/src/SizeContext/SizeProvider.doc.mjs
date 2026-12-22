// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SizeProvider",
  displayName: "Size Provider",
  import: "@astryxdesign/react-native",
  group: "SizeContext",
  usage: {
    description: "The size cascade for unsized parts in a subtree (core SizeContext's provider).\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "value",
      type: "'sm' | 'md' | 'lg' | null",
      description: "The size unsized parts in this subtree draw at; `null` clears an outer provider. A part's explicit size still wins.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "The subtree that inherits the size.",
    },
  ],
  examples: [
    {
      label: "Unsized parts follow the provider; an explicit size wins",
      code: `
import {SizeProvider} from '@astryxdesign/react-native';

// SizeSample is the doc site’s swatch that draws the slot size it reads, not a library component.
<SizeProvider
  value="lg"
>
  <SizeSample label="inherits" />
  <SizeSample label="explicit sm" size="sm" />
</SizeProvider>
`,
    },
    {
      label: "The nearest provider wins",
      code: `
import {SizeProvider} from '@astryxdesign/react-native';

// SizeSample is the doc site’s swatch that draws the slot size it reads, not a library component.
<>
  <SizeSample
    label="no provider"
  />
  <SizeProvider
    value="lg"
  >
    <SizeSample label="outer lg" />
    <SizeProvider value="sm">
      <SizeSample label="inner" />
    </SizeProvider>
  </SizeProvider>
</>
`,
    },
    {
      label: "value={null} clears an outer provider",
      code: `
import {SizeProvider} from '@astryxdesign/react-native';

// SizeSample is the doc site’s swatch that draws the slot size it reads, not a library component.
<SizeProvider
  value="lg"
>
  <SizeSample label="outer lg" />
  <SizeProvider value={null}>
    <SizeSample label="part default" />
  </SizeProvider>
</SizeProvider>
`,
    },
  ],
};
