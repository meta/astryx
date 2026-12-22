// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A placeholder for a content area with no data.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- headingLevel is not conveyed to screen readers: React Native 0.88 has no heading-level property, so the title is a header element of no level (as Heading's gap).",
    bestPractices: [],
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
      description: "Optional icon name drawn above the title; rendered as decorative.",
    },
    {
      name: "actions",
      type: "React.ReactNode",
      description: "actions.",
    },
    {
      name: "headingLevel",
      type: "1 | 2 | 3 | 4 | 5 | 6",
      description: "The title’s heading level. React Native conveys the header role, not the level, and the level does not change the visual size of the title, which stays fixed regardless of level.",
      default: "3",
    },
    {
      name: "isCompact",
      type: "boolean",
      description: "isCompact.",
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
