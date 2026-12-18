// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNavItem",
  displayName: "Top Nav Item",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "Navigation link item for use in TopNav startContent: a link with a selected state.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Selected is the selected state and fill: React Native has no “current page” state (core aria-current=\"page\").\n- icon takes a shared icon name, not free-form content (core accepts any React node).\n- No hover highlight: touch screens send no hover, and only the press feedback is drawn.\n- as (a custom link element) is web-only: routing goes through LinkProvider’s opener.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "When isIconOnly is true, used as the accessibility label instead.",
      required: true,
    },
    {
      name: "href",
      type: "string",
      description: "href.",
    },
    {
      name: "isSelected",
      type: "boolean",
      description: "Marks it as the current page for screen readers and applies highlighted styles.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Announces it as disabled; the item cannot navigate or be pressed.",
      default: "false",
    },
    {
      name: "isIconOnly",
      type: "boolean",
      description: "When true, label becomes the accessibility label and visible text is hidden.",
      default: "false",
    },
    {
      name: "icon",
      type: "IconName",
      description: "icon.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
  ],
  examples: [
    {
      label: "A row of destinations",
      code: `
import {TopNavItem} from '@astryxdesign/react-native';

<>
  <TopNavItem
    label="Overview"
    href="https://example.com/overview"
    isSelected
  />
  <TopNavItem
    label="Projects"
    href="https://example.com/projects"
  />
  <TopNavItem
    label="Reports"
    href="https://example.com/reports"
    icon="viewColumns"
  />
  <TopNavItem
    label="Search"
    href="https://example.com/search"
    icon="search"
    isIconOnly
  />
</>
`,
    },
    {
      label: "Icon only, named by its label",
      code: `
import {TopNavItem} from '@astryxdesign/react-native';

<TopNavItem
  label="Search"
  icon="search"
  isIconOnly
  href="https://example.com/search"
/>
`,
    },
    {
      label: "Custom content instead of the words",
      code: `
import {TopNavItem} from '@astryxdesign/react-native';

<TopNavItem label="Inbox, 3 unread" href="https://example.com/inbox" />
`,
    },
  ],
};
