// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "A table-of-contents sidebar for documentation pages, help centers, wikis, and long settings pages. Use it for navigation within a single page, not for app routes. Features a sliding indicator track that animates to the active heading. Each entry is a link that a press activates.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- no built-in scroll-spy: React Native has no document headings to observe, so an uncontrolled Outline changes its active entry only when pressed; pass activeId from the app’s own scroll position\n- the Outline does not scroll the content (scrollContainerRef is web-only): a press reports onNavigateStart then onNavigateEnd at once and the app scrolls; offset and hasScrollOnClick are accepted and have no effect\n- items are data only: generating them from Markdown (useOutlineFromMarkdown) is not offered\n- the region name is leading words, not a navigation landmark",
    bestPractices: [
      {
        guidance: true,
        description: "Pass a flat ordered list of headings and let level control indentation.",
      },
      {
        guidance: true,
        description: "Use activeId when custom scroll logic owns the active section.",
      },
      {
        guidance: true,
        description: "Use density=\"compact\" in dense sidebars where vertical space is tight.",
      },
      {
        guidance: true,
        description: "Pass items as data: core’s useOutlineFromMarkdown and useOutlineFromDOM, which build them from content, are not offered here.",
      },
      {
        guidance: true,
        description: "Scroll the content yourself from the navigation callbacks: core’s scrollContainerRef is web-only, and the Outline does not scroll the content here.",
      },
      {
        guidance: true,
        description: "Set offset to the height of a fixed header that overlays the content, so headings land below it instead of underneath it.",
      },
      {
        guidance: false,
        description: "Use Outline for application navigation - use SideNav or TopNav for routes.",
      },
      {
        guidance: false,
        description: "Use Outline for expandable hierarchy - use TreeList when nodes need expand and collapse.",
      },
      {
        guidance: false,
        description: "Rely on onNavigateEnd to mean \"arrived\" - it also fires when the user interrupts the scroll.",
      },
    ],
  },
  props: [
    {
      name: "items",
      type: "ReadonlyArray<OutlineItem>",
      description: "Ordered heading items. Each item has id, label, and level (1-6). The id should match the target heading’s id.",
      required: true,
    },
    {
      name: "activeId",
      type: "string",
      description: "Currently active heading id. Providing this prop makes active state controlled and disables built-in scroll-spy.",
    },
    {
      name: "onActiveIdChange",
      type: "(id: string) => void",
      description: "Called when the active item changes from built-in scroll-spy or from an outline link press.",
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
      description: "Density variant controlling item padding. 'compact' for dense UIs, 'default' for standard spacing.",
      default: "'default'",
    },
    {
      name: "onNavigateStart",
      type: "(id: string) => void",
      description: "Called with the item id when navigation begins, before the scroll starts. Pair with onNavigateEnd to drive an arrival effect (flash, ring, pulse) on the target heading.",
    },
    {
      name: "onNavigateEnd",
      type: "(id: string) => void",
      description: "Called with the item id once the navigation resolves - when the smooth scroll settles, or when reduced motion turns it into an instant jump. Fires exactly once per onNavigateStart, including when the user interrupts the scroll, so a \"navigating\" state can never leak.",
    },
    {
      name: "offset",
      type: "number",
      description: "Height in dp of a fixed header overlaying the top of the scroll root. Shifts both the activation line and the scroll landing by the same amount, so a heading activates exactly where navigating to it puts it - below the header, not underneath it. Leave at 0 when nothing overlays the content.",
      default: "0",
    },
    {
      name: "hasScrollOnClick",
      type: "boolean",
      description: "Whether activating an item smooth-scrolls to it. Set to false to own the scrolling yourself (virtualized content, a router): the Outline still updates the active item, the hash, and the navigate callbacks, but performs no scroll.",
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
