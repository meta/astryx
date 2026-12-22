// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Banner",
  displayName: "Banner",
  import: "@astryxdesign/react-native",
  category: "Feedback & Status",
  keywords: [
    "banner",
    "alert",
    "notification",
    "callout",
    "notice",
    "status",
    "message",
    "info",
    "warning",
    "error",
    "success",
    "toast",
  ],
  usage: {
    description: "A persistent message at the top of a page or section.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- collapsible takes true or false only: core's config object ({defaultIsOpen}, or controlled {isOpen, onOpenChange}) is a mixed boolean/object union with no portable form, so the content always starts collapsed and its open state is the banner's own.\n- Not offered here: `role` (web only).",
    bestPractices: [],
  },
  props: [
    {
      name: "status",
      type: "'info' | 'warning' | 'error' | 'success'",
      description: "status.",
      required: true,
    },
    {
      name: "title",
      type: "string",
      description: "Title text displayed in the header.",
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
      description: "icon.",
    },
    {
      name: "isDismissable",
      type: "boolean",
      description: "isDismissable.",
      default: "false",
    },
    {
      name: "onDismiss",
      type: "() => void",
      description: "Called when the dismiss button is pressed; banner hides itself regardless of whether this is provided.",
    },
    {
      name: "dismissLabel",
      type: "string",
      description: "dismissLabel.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "container",
      type: "'card' | 'section'",
      description: "container.",
      default: "'card'",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "elevation.",
      default: "'none'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "collapsible",
      type: "boolean",
      description: "collapsible.",
      default: "true",
    },
  ],
  examples: [
    {
      label: "Show an async outcome",
      code: `
import {Banner, Button, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Button label="Save settings" onClick={handleClick} />
  <Banner status="success" title="Settings saved" />
</VStack>
`,
    },
    {
      label: "Details behind a toggle",
      code: `
import {Banner, Text, VStack} from '@astryxdesign/react-native';

<Banner
  status="error"
  title="3 fields need attention"
  description="Fix them to continue."
>
  <VStack gap={1}>
    <Text>Email is required.</Text>
    <Text>Password must be at least 12 characters.</Text>
    <Text>Accept the terms to continue.</Text>
  </VStack>
</Banner>
`,
    },
    {
      label: "Actions in the header",
      code: `
import {Banner} from '@astryxdesign/react-native';

<Banner
  status="info"
  title="A new version is available"
  isDismissable
/>
`,
    },
  ],
};
