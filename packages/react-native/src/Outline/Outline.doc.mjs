// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Outline",
  displayName: "Outline",
  import: "@astryxdesign/react-native",
  group: "Outline",
  category: "Navigation",
  keywords: [
    "outline",
    "table of contents",
    "toc",
    "heading navigation",
    "scroll spy",
    "documentation",
    "anchors",
    "sliding indicator",
  ],
  usage: {
    description: "A table of contents for one long page: heading entries beside a track with a sliding active indicator.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- no built-in scroll-spy: React Native has no document headings to observe, so an uncontrolled Outline changes its active entry only when pressed; pass activeId from the app’s own scroll position\n- the Outline does not scroll the content (scrollContainerRef is web-only): a press reports onNavigateStart then onNavigateEnd at once and the app scrolls; offset and hasScrollOnClick are accepted and have no effect\n- items are data only: generating them from Markdown (useOutlineFromMarkdown) is not offered\n- the region name is leading words, not a navigation landmark",
    bestPractices: [
      {
        guidance: true,
        description: "Pass items as data: core’s useOutlineFromMarkdown and useOutlineFromDOM, which build them from content, are not offered here.",
      },
      {
        guidance: true,
        description: "Scroll the content yourself from the navigation callbacks: core’s scrollContainerRef is web-only, and the Outline does not scroll the content here.",
      },
    ],
  },
  props: [
    {
      name: "items",
      type: "ReadonlyArray<OutlineItem>",
      description: "The id names a heading in the app's own content: the Outline reports it and the app scrolls.",
      required: true,
    },
    {
      name: "activeId",
      type: "string",
      description: "Providing this prop makes the active state controlled (there is no built-in scroll-spy here).",
    },
    {
      name: "onActiveIdChange",
      type: "(id: string) => void",
      description: "Called when a press on an item changes the active item.",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read by screen readers.",
      default: "'Table of contents'",
    },
    {
      name: "density",
      type: "'default' | 'compact'",
      description: "density.",
      default: "'default'",
    },
    {
      name: "onNavigateStart",
      type: "(id: string) => void",
      description: "Called with the item id when an item is pressed, before onNavigateEnd.",
    },
    {
      name: "onNavigateEnd",
      type: "(id: string) => void",
      description: "Called with the item id right after onNavigateStart: the Outline does not scroll the content, the app does. Fires exactly once per onNavigateStart, so a \"navigating\" state can never leak.",
    },
    {
      name: "offset",
      type: "number",
      description: "Accepted and has no effect here: the Outline does not scroll the content.",
      default: "0",
    },
    {
      name: "hasScrollOnClick",
      type: "boolean",
      description: "Accepted and has no effect here: the Outline never scrolls; a press updates the active item and calls the navigate callbacks.",
      default: "true",
    },
  ],
  examples: [
    {
      label: "Basic",
      code: `
import {Outline} from '@astryxdesign/react-native';

<Outline
  items={[{"id":"overview","label":"Overview","level":2},{"id":"installation","label":"Installation","level":2},{"id":"theming","label":"Theming","level":2},{"id":"tokens","label":"Tokens","level":3},{"id":"accessibility","label":"Accessibility","level":2}]}
/>
`,
    },
    {
      label: "Default and compact density",
      code: `
import {HStack, Outline, Text, VStack} from '@astryxdesign/react-native';

<HStack
  gap={4}
  wrap="wrap"
>
  <VStack gap={1}>
    <Text type="supporting" color="secondary">default</Text>
    <Outline
      items={[
        {id: "overview", label: "Overview", level: 2},
        {
          id: "installation",
          label: "Installation",
          level: 2,
        },
        {id: "theming", label: "Theming", level: 2},
        {id: "tokens", label: "Tokens", level: 3},
        {
          id: "accessibility",
          label: "Accessibility",
          level: 2,
        },
      ]}
    />
  </VStack>
  <VStack gap={1}>
    <Text type="supporting" color="secondary">compact</Text>
    <Outline
      density="compact"
      items={[
        {id: "overview", label: "Overview", level: 2},
        {
          id: "installation",
          label: "Installation",
          level: 2,
        },
        {id: "theming", label: "Theming", level: 2},
        {id: "tokens", label: "Tokens", level: 3},
        {
          id: "accessibility",
          label: "Accessibility",
          level: 2,
        },
      ]}
    />
  </VStack>
</HStack>
`,
    },
    {
      label: "Controlled active section",
      code: `
import {Button, Outline, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Outline
    items={[
      {id: "overview", label: "Overview", level: 2},
      {id: "installation", label: "Installation", level: 2},
      {id: "theming", label: "Theming", level: 2},
      {id: "tokens", label: "Tokens", level: 3},
      {
        id: "accessibility",
        label: "Accessibility",
        level: 2,
      },
    ]}
    activeId="overview"
    onActiveIdChange={setActiveId}
  />
  <Button
    label="Next section"
    variant="secondary"
    size="sm"
    onClick={handleClick}
  />
</VStack>
`,
    },
    {
      label: "Navigate callbacks",
      code: `
import {Heading, Outline, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Outline
    items={[
      {id: "overview", label: "Overview", level: 2},
      {id: "installation", label: "Installation", level: 2},
      {id: "theming", label: "Theming", level: 2},
      {id: "tokens", label: "Tokens", level: 3},
      {
        id: "accessibility",
        label: "Accessibility",
        level: 2,
      },
    ]}
    activeId="overview"
    onActiveIdChange={handleActiveIdChange}
    onNavigateEnd={setActiveId}
  />
  <Heading level={4}>Overview</Heading>
</VStack>
`,
    },
  ],
};
