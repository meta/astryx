// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "BreadcrumbItem",
  displayName: "Breadcrumb Item",
  import: "@astryxdesign/react-native",
  group: "Breadcrumbs",
  category: "Navigation",
  usage: {
    description: "One step of a Breadcrumbs trail.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- menu and menuSize are not offered: a step cannot open a sibling menu.",
  },
  props: [
    {
      name: "children",
      type: "string",
      description: "children.",
      required: true,
    },
    {
      name: "href",
      type: "string",
      description: "href.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler for the breadcrumb item.",
    },
    {
      name: "isCurrent",
      type: "boolean",
      description: "Marks this item as the current page for screen readers.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "startIcon.",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
  ],
  examples: [
    {
      label: "A link step",
      code: `
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/react-native';

<Breadcrumbs>
  <BreadcrumbItem href="https://example.com/">
    Home
  </BreadcrumbItem>
  <BreadcrumbItem href="https://example.com/projects">
    Projects
  </BreadcrumbItem>
  <BreadcrumbItem>Astryx</BreadcrumbItem>
</Breadcrumbs>
`,
    },
    {
      label: "An action step",
      code: `
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/react-native';

<Breadcrumbs>
  <BreadcrumbItem onClick={handleClick}>Recent</BreadcrumbItem>
  <BreadcrumbItem>Report</BreadcrumbItem>
</Breadcrumbs>
`,
    },
    {
      label: "The last step opted out of being current",
      code: `
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/react-native';

<Breadcrumbs>
  <BreadcrumbItem href="https://example.com/">
    Home
  </BreadcrumbItem>
  <BreadcrumbItem
    href="https://example.com/archive"
    isCurrent={false}
  >
    Archive
  </BreadcrumbItem>
</Breadcrumbs>
`,
    },
  ],
};
