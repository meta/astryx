// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "LayoutPanel",
  displayName: "Layout Panel",
  import: "@astryxdesign/react-native",
  group: "Layout",
  category: "Layout",
  usage: {
    description: "Sidebar for navigation, settings, or inspector panels.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- resizable takes useResizable (dp sizes, or percent() of a measured containerSize); core’s percentage minSize/maxSize, shrinkOrder and autoSaveId are not offered (ResizeHandle’s gaps).\n- role is web-only and React Native has no landmark roles: label is read first as screen-reader-only text, not as a landmark name.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Panel content.",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "Line on the edge that faces the content: the inline end in the start slot, the inline start in the end slot. Without it and without padding, the panel and the content share one gap. The Layout's defaultHasDividers does not apply. Beside a ResizeHandle that draws its own line, leave it false.",
      default: "false",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Internal padding on every edge, using the spacing scale. Replaces the automatic inset and the gap shared with the content. 0 is full bleed.",
    },
    {
      name: "isScrollable",
      type: "boolean",
      description: "Enable scrollable overflow.",
      default: "true",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read first as screen-reader-only text (React Native has no landmarks). While the region scrolls, it also names the scrolling region, which otherwise takes a translated \"Content\".",
    },
    {
      name: "width",
      type: "number",
      description: "Width of the panel in dp. Ignored when resizable is provided; the hook controls width. Beside a ResizeHandle given a useResizable region's props, a panel at width={region.size} is inert while the region is collapsed, and focus inside it moves to the handle as it collapses.",
    },
    {
      name: "resizable",
      type: "ResizableProps | UseResizableResult",
      description: "The output of useResizable(), or its props. When provided, the hook drives the panel width and a ResizeHandle should be placed adjacent to the panel. Carries the region's axis ('horizontal' | 'vertical'), which must match the adjacent ResizeHandle's direction. With the hook's own value, the panel slides closed and open from the edge facing its ResizeHandle; a hand-built object does not slide. Either way, focus inside the panel moves to its ResizeHandle as it collapses, and the panel is inert while collapsed.",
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
