// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SideNavSection",
  displayName: "Side Nav Section",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "A titled group of side-nav items.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- A hidden header (isHeaderHidden, or the collapsed rail) is read as plain words, not as a heading.",
  },
  props: [
    {
      name: "title",
      type: "string",
      description: "title.",
      required: true,
    },
    {
      name: "subtitle",
      type: "string",
      description: "subtitle.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "isHeaderHidden",
      type: "boolean",
      description: "isHeaderHidden.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "A titled group",
      code: `
import {SideNav, SideNavItem, SideNavSection} from '@astryxdesign/react-native';

<SideNav>
  <SideNavSection title="Workspace">
    <SideNavItem label="Dashboard" isSelected />
    <SideNavItem label="Projects" />
    <SideNavItem label="Settings" />
  </SideNavSection>
</SideNav>
`,
    },
    {
      label: "Sections in a side nav",
      code: `
import {SideNav, SideNavItem, SideNavSection} from '@astryxdesign/react-native';

<SideNav>
  <SideNavSection title="Workspace">
    <SideNavItem
      label="Dashboard"
      icon="viewColumns"
      isSelected
    />
    <SideNavItem label="Projects" icon="funnel" />
  </SideNavSection>
  <SideNavSection title="Library">
    <SideNavItem label="Components" icon="checkDouble" />
    <SideNavItem label="Tokens" icon="wrench" />
  </SideNavSection>
</SideNav>
`,
    },
  ],
};
