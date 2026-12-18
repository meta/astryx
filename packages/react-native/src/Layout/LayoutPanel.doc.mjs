// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "LayoutPanel",
  displayName: "Layout Panel",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "A side panel of a Layout: navigation, settings, inspector.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- resizable takes useResizable (dp sizes, or percent() of a measured containerSize); core’s percentage minSize/maxSize, shrinkOrder and autoSaveId are not offered (ResizeHandle’s gaps).\n- role is web-only and React Native has no landmark roles: label is read first as screen-reader-only text, not as a landmark name.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "hasDivider.",
      default: "false",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "padding.",
    },
    {
      name: "isScrollable",
      type: "boolean",
      description: "isScrollable.",
      default: "true",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read first as screen-reader-only text (React Native has no landmarks).",
    },
    {
      name: "width",
      type: "number",
      description: "Width of the panel in dp.",
    },
    {
      name: "resizable",
      type: "ResizableProps | UseResizableResult",
      description: "resizable.",
    },
  ],
  examples: [
    {
      label: "Start panel with a divider",
      code: `
import {Layout, LayoutContent, LayoutPanel, Text} from '@astryxdesign/react-native';

<Layout
  start={
    <LayoutPanel hasDivider width={200}>
      Panel Content
    </LayoutPanel>
  }
  content={
    <LayoutContent>
      <Text color="secondary">Main content area</Text>
    </LayoutContent>
  }
/>
`,
    },
    {
      label: "Inspector at the end",
      code: `
import {Layout, LayoutContent, LayoutPanel, Text} from '@astryxdesign/react-native';

<Layout
  end={
    <LayoutPanel hasDivider width={144} label="Inspector">
      <Text>Properties</Text>
    </LayoutPanel>
  }
  content={
    <LayoutContent>
      <Text color="secondary">Main content area</Text>
    </LayoutContent>
  }
/>
`,
    },
  ],
};
