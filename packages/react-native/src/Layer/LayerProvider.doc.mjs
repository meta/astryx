// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "LayerProvider",
  displayName: "Layer Provider",
  import: "@astryxdesign/react-native",
  group: "Utilities",
  category: "Utility",
  usage: {
    description: "App-level configuration for toasts and the viewport inset. A nested provider mounts no second toast viewport and keeps the outer toast configuration; one that declares an inset applies its declared edges to the anchored layers in its subtree.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- Nested providers: core passes a nested LayerProvider through to the outer one; here each provider hosts its own layers and tooltip (the nearest wins), which the doc site relies on to keep example layers inside their preview.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Application subtree that can use the shared layer context.",
      required: true,
    },
    {
      name: "toast",
      type: "LayerToastConfig",
      description: "Toast viewport configuration. Controls position, maxVisible, and a toast-only inset that overrides the provider inset per edge for toasts shown through useToast.",
    },
  ],
  examples: [
    {
      label: "Hosts the tooltip every control shows on a long press",
      code: `
import {LayerProvider} from '@astryxdesign/react-native';

// LayerSample is the doc site’s demo (a control whose long press shows the provider’s tooltip, and a toggle that presents a layer through the library’s layer hook), not a library component.
<LayerProvider><LayerSample /></LayerProvider>
`,
    },
    {
      label: "A layer presented above the app",
      code: `
import {LayerProvider} from '@astryxdesign/react-native';

// LayerSample is the doc site’s demo (a control whose long press shows the provider’s tooltip, and a toggle that presents a layer through the library’s layer hook), not a library component.
<LayerProvider>
  <LayerSample presentOnMount />
</LayerProvider>
`,
    },
  ],
};
