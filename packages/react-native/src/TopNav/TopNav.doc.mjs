// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "TopNav is a horizontal navigation bar for product-level navigation in application headers. Use TopNav for 5 or fewer always-visible navigation items, or minimal navigation paired with search and controls. For complex navigation hierarchies, use a sidebar; to filter content, use tabs or filter buttons instead.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Not a navigation landmark: React Native has no landmark roles, so label is a leading screen-reader-only text.\n- Start items scroll sideways when they do not fit, with a fade at each edge that has items out of view; core keeps one row and leaves overflow to the app (a More menu). The fade is a React Native backgroundImage gradient and was not checked on a device; the items out of view stay elements, and that VoiceOver/TalkBack scroll them into view as they move to them is not measured.\n- centerContent centres by equal start/end sides, not a CSS grid: a side wider than half the rest pushes the centre off centre.",
    bestPractices: [
      {
        guidance: true,
        description: "Include a product logo and name in the heading slot to clearly identify the application.",
      },
      {
        guidance: true,
        description: "Limit primary navigation items to 5 or fewer for quick scanning and minimal cognitive load.",
      },
      {
        guidance: false,
        description: "Avoid using TopNav to filter page content; use Tabs or filter controls instead.",
      },
      {
        guidance: false,
        description: "Avoid deeply nested navigation hierarchies; keep menus to one level of depth.",
      },
    ],
  },
  props: [
    {
      name: "heading",
      type: "React.ReactNode",
      description: "Heading slot content (logo, brand): positioned at the left edge of the nav bar.",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "Start content slot for navigation items or breadcrumbs: positioned after the heading, left-aligned.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Alias for startContent. Prefer startContent when composing with heading, centerContent, or endContent; children keeps the common React nav-item pattern from silently dropping items.",
    },
    {
      name: "centerContent",
      type: "React.ReactNode",
      description: "Center content slot (tabs, search bar, primary navigation): when provided, it is centred between equal start and end sides.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "End content slot for search, icons, or user profile: positioned at the right edge.",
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
