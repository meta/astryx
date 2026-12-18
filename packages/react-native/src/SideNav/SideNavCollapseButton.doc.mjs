// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SideNavCollapseButton",
  displayName: "Side Nav Collapse Button",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "Toggle button for sidenav collapse. Place inside SideNav (reads context automatically) or outside it (hand the same controlled collapsible config to both). Renders as an icon-only ghost button by default.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The icon-only and labelled forms (the library’s IconButton and Button) carry no expanded state; their name says which way they go.\n- handleRef is web-only (deprecated; pass collapsible).",
  },
  props: [
    {
      name: "collapsible",
      type: "{isCollapsed: boolean; onCollapsedChange: (arg0: boolean) => void}",
      description: "The isCollapsed and onCollapsedChange of the controlled config passed to SideNav. Only needed when the button is rendered outside the sidenav, where collapse context cannot reach it.",
    },
    {
      name: "label",
      type: "string",
      description: "Custom button label. When provided, renders as a text button with chevron. When omitted, renders icon-only.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Button size. Defaults to the size its container cascades ('sm' inside a SideNav footer) and to 'md' with no container. Set it when the button sits outside a sized container and has to match its neighbours.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Custom button content. Overrides the default chevron icon and label.",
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
