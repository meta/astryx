// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
      description: "Accessible label for the nav item. Rendered as visible text by default. When isIconOnly is true, used as the accessibility label instead.",
      required: true,
    },
    {
      name: "href",
      type: "string",
      description: "Navigation target URL.",
    },
    {
      name: "isSelected",
      type: "boolean",
      description: "Whether this nav item is currently selected. Marks it as the current page for screen readers and applies highlighted styles.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the nav item is disabled. Announces it as disabled, so the item cannot navigate, and prevents interaction.",
      default: "false",
    },
    {
      name: "isIconOnly",
      type: "boolean",
      description: "Renders the item as a square icon-only element. When true, label becomes the accessibility label and visible text is hidden. Requires icon to be set.",
      default: "false",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Optional icon to display before the label.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Custom content to render instead of the label text.",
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
