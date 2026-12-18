// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SideNavCollapseButton",
  displayName: "Side Nav Collapse Button",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "The toggle that collapses a SideNav to an icon rail and back.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The icon-only and labelled forms (the library’s IconButton and Button) carry no expanded state; their name says which way they go.\n- handleRef is web-only (deprecated; pass collapsible).",
  },
  props: [
    {
      name: "collapsible",
      type: "{isCollapsed: boolean; onCollapsedChange: (arg0: boolean) => void}",
      description: "The isCollapsed and onCollapsedChange of the controlled config passed to SideNav.",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "Outside its side nav",
      code: `
import {SideNavCollapseButton} from '@astryxdesign/react-native';

<SideNavCollapseButton
  collapsible={{isCollapsed: false, onCollapsedChange: handleCollapsedChange}}
/>
`,
    },
    {
      label: "Custom content",
      code: `
import {SideNavCollapseButton, Text} from '@astryxdesign/react-native';

<SideNavCollapseButton
  collapsible={{isCollapsed: false, onCollapsedChange: handleCollapsedChange}}
>
  <Text>Hide menu</Text>
</SideNavCollapseButton>
`,
    },
  ],
};
