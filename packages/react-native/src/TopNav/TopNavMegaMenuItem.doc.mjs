// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TopNavMegaMenuItem",
  displayName: "Top Nav Mega Menu Item",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  usage: {
    description: "One destination or action in a TopNavMegaMenu.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- icon takes a shared icon name, not free-form content (core accepts any React node).\n- No hover highlight: touch screens send no hover, and only the press feedback is drawn.\n- as (a custom link element) is web-only: routing goes through LinkProvider’s opener.",
  },
  props: [
    {
      name: "title",
      type: "string",
      description: "title.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Optional icon name drawn at the leading side.",
    },
    {
      name: "href",
      type: "string",
      description: "URL to navigate to when pressed.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Callback when item is pressed.",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
  ],
  examples: [
    {
      label: "Destination with a description",
      code: `
import {TopNavMegaMenuItem} from '@astryxdesign/react-native';

<TopNavMegaMenuItem
  title="Analytics"
  description="Usage metrics and trends"
  icon="info"
  href="https://example.com/analytics"
/>
`,
    },
    {
      label: "An action without a destination",
      code: `
import {TopNavMegaMenuItem} from '@astryxdesign/react-native';

<TopNavMegaMenuItem title="Start a trial" />
`,
    },
  ],
};
