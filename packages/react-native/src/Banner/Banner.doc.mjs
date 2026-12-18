// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Banner shows a persistent message at the top of a page or section. Use it for form errors, system updates, maintenance notices, or success confirmations that the user needs to see until they act on it.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- collapsible takes true or false only: core's config object ({defaultIsOpen}, or controlled {isOpen, onOpenChange}) is a mixed boolean/object union with no portable form, so the content always starts collapsed and its open state is the banner's own.\n- Not offered here: `role` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Pick a status that matches the message: info for updates, warning for caution, error for problems, success for confirmations.",
      },
      {
        guidance: true,
        description: "Use the card container inside page content and the section container for full-width messages that span the entire page.",
      },
      {
        guidance: true,
        description: "Make info and success banners dismissable. Keep error banners visible until the user fixes the issue.",
      },
      {
        guidance: true,
        description: "Keep titles short and scannable: \"Payment failed\" not \"There was a problem processing your most recent payment.\"",
      },
      {
        guidance: false,
        description: "Use Banner for short-lived messages that disappear on their own; use Toast instead.",
      },
      {
        guidance: false,
        description: "Stack multiple banners with the same status; combine related messages into one banner.",
      },
      {
        guidance: true,
        description: "Set collapsible={false} when the user needs the content to act on the message, like the list of fields that failed validation. Keep the default toggle when the detail is long enough to bury the banner's own message.",
      },
      {
        guidance: true,
        description: "Banner status controls color and icon only; it does not create a live region. Announce async outcomes from the transition handler with useAnnounce.",
      },
      {
        guidance: false,
        description: "Rely on the status color or icon alone to carry meaning; say which status it is in the title text, because the icon is decorative to a screen reader.",
      },
    ],
  },
  props: [
    {
      name: "status",
      type: "'info' | 'warning' | 'error' | 'success'",
      description: "Status type controlling icon and color.",
      required: true,
    },
    {
      name: "title",
      type: "string",
      description: "Title text or ReactNode displayed in the header.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Description text rendered below the title in the header.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Override the default status icon.",
    },
    {
      name: "isDismissable",
      type: "boolean",
      description: "Whether the banner can be dismissed by the user.",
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
      description: "Accessible name and visible tooltip for the dismiss button (pass it already translated). Defaults to \"Dismiss <title>\" for a string title, so stacked banners are distinguishable; set it when the title is a ReactNode.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Action content rendered in the header area, end-aligned. Wraps to its own row below the text when the header is too narrow to hold both.",
    },
    {
      name: "container",
      type: "'card' | 'section'",
      description: "Container type: card has border-radius; section is full-width with no border-radius for page-level use.",
      default: "'card'",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "Resting shadow depth. Use for a floating banner that hovers above content; `none` is the default inline banner. A `card`-container banner rounds its shadow to match.",
      default: "'none'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content rendered in the card-background area below the colored header. Sits behind an expand/collapse toggle unless `collapsible={false}`.",
    },
    {
      name: "collapsible",
      type: "boolean",
      description: "Whether the content area (children) sits behind an expand/collapse toggle in the header. On by default, starting collapsed. `false` opts out: children are always visible with no toggle. `{defaultIsOpen: true}` starts open; `{isOpen, onOpenChange}` is controlled. Takes the same CollapsibleConfig as Collapsible.",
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
