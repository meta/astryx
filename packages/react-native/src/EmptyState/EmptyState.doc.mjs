// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "EmptyState",
  displayName: "Empty State",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "emptystate",
    "empty",
    "placeholder",
    "nodata",
    "blank",
    "noresults",
    "illustration",
    "blankslate",
  ],
  usage: {
    description: "EmptyState shows a placeholder when a content area has no data. Use it for empty lists, zero search results, first-time setups, or cleared inboxes. Always include a title and a next step so the user is not stuck.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- headingLevel is not conveyed to screen readers: React Native 0.88 has no heading-level property, so the title is a header element of no level (as Heading's gap).",
    bestPractices: [
      {
        guidance: true,
        description: "Include a clear title and a call-to-action button so users know how to proceed.",
      },
      {
        guidance: true,
        description: "Use an illustration or icon that reinforces the context of the empty state.",
      },
      {
        guidance: true,
        description: "Use the compact variant inside cards or sidebars where space is limited.",
      },
      {
        guidance: false,
        description: "Leave an empty state without guidance; always explain what happened and what the user can do next.",
      },
      {
        guidance: false,
        description: "Use a generic message like \"No data\"; be specific about what is empty and why.",
      },
      {
        guidance: false,
        description: "Use an EmptyState for error messages that require immediate action; use a Banner instead.",
      },
    ],
  },
  props: [
    {
      name: "title",
      type: "string",
      description: "Primary message rendered as the configured heading level inside the empty state.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Optional secondary text providing additional context below the title.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Optional icon or illustration displayed above the title; rendered as decorative.",
    },
    {
      name: "actions",
      type: "React.ReactNode",
      description: "Optional action buttons displayed below the description, laid out horizontally by default and stacked vertically when isCompact is true.",
    },
    {
      name: "headingLevel",
      type: "1 | 2 | 3 | 4 | 5 | 6",
      description: "Controls only the rendered HTML heading tag (h1-h6) so the title fits the document outline. This is a semantic change for accessibility and does not change the visual size of the title, which stays fixed regardless of level.",
      default: "3",
    },
    {
      name: "isCompact",
      type: "boolean",
      description: "Enables the compact variant with reduced spacing for constrained content areas.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "First run with two actions",
      code: `
import {Button, EmptyState} from '@astryxdesign/react-native';

<EmptyState
  title="No projects yet"
  description="Create a project to start collecting feedback from your team."
  icon="upload"
  headingLevel={2}
  actions={
    <>
      <Button label="Create project" variant="primary" />
      <Button label="Import" variant="secondary" />
    </>
  }
/>
`,
    },
    {
      label: "Compact in a narrow panel",
      code: `
import {Button, EmptyState, VStack} from '@astryxdesign/react-native';

<VStack
  padding={2}
>
  <EmptyState
    title="Inbox cleared"
    description="New messages will appear here."
    icon="checkDouble"
    isCompact
    actions={
      <>
        <Button label="Refresh" variant="secondary" />
        <Button label="Settings" variant="ghost" />
      </>
    }
  />
</VStack>
`,
    },
  ],
};
