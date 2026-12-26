// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNav",
  displayName: "Top Nav",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  keywords: [
    "topnav",
    "navbar",
    "appbar",
    "header",
    "toolbar",
    "navigation",
    "menubar",
    "topbar",
  ],
  usage: {
    description: "The product's navigation bar.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Not a navigation landmark: React Native has no landmark roles, so label is a leading screen-reader-only text.\n- Start items scroll sideways when they do not fit, with a fade at each edge that has items out of view; core keeps one row and leaves overflow to the app (a More menu). The fade is a React Native backgroundImage gradient and was not checked on a device; the items out of view stay elements, and that VoiceOver/TalkBack scroll them into view as they move to them is not measured.\n- centerContent centres by equal start/end sides, not a CSS grid: a side wider than half the rest pushes the centre off centre.",
    bestPractices: [],
  },
  props: [
    {
      name: "heading",
      type: "React.ReactNode",
      description: "heading.",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "startContent.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "centerContent",
      type: "React.ReactNode",
      description: "Center content slot (tabs, search bar, primary navigation): when provided, it is centred between equal start and end sides.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the bar, read first (React Native has no navigation landmark).",
      default: "'Top navigation'",
    },
  ],
  examples: [
    {
      label: "Items as children",
      code: `
import {TopNav, TopNavHeading, TopNavItem, TopNavMenu} from '@astryxdesign/react-native';

<TopNav
  heading={<TopNavHeading heading="Acme" />}
>
  <TopNavItem
    label="Overview"
    href="https://example.com"
    isSelected
  />
  <TopNavItem
    label="Projects"
    href="https://example.com/projects"
  />
  <TopNavMenu
    label="Products"
    items={[
      {
        title: "Analytics",
        description: "Usage metrics and trends",
        href: "https://example.com/analytics",
      },
      {
        title: "Automation",
        description: "Workflows and rules",
        href: "https://example.com/automation",
      },
    ]}
  />
</TopNav>
`,
    },
  ],
};
