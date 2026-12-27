// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Pagination",
  displayName: "Pagination",
  import: "@astryxdesign/react-native",
  category: "Navigation",
  keywords: [
    "pagination",
    "pager",
    "paginator",
    "pagenavigation",
    "paging",
    "paginate",
    "pages",
    "pagecontrol",
  ],
  usage: {
    description: "Previous/next controls with page numbers, a range, a page count, dots or a page box.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- changeAction is web-only (it returns a promise): no built-in pending state while an async page load runs\n- the region name is leading words, not a navigation landmark\n- Not offered here: `getPageHref()` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "On the web, core takes getPageHref when each page has its own URL; here pages change through onChange.",
      },
      {
        guidance: false,
        description: "Navigate in onChange: here a page change has no link of its own.",
      },
    ],
  },
  props: [
    {
      name: "page",
      type: "number",
      description: "page.",
      required: true,
    },
    {
      name: "onChange",
      type: "(page: number) => void",
      description: "onChange.",
      required: true,
    },
    {
      name: "totalItems",
      type: "number",
      description: "totalItems.",
    },
    {
      name: "totalPages",
      type: "number",
      description: "totalPages.",
    },
    {
      name: "hasMore",
      type: "boolean",
      description: "hasMore.",
    },
    {
      name: "pageSize",
      type: "number",
      description: "pageSize.",
      default: "10",
    },
    {
      name: "pageSizeOptions",
      type: "ReadonlyArray<number>",
      description: "pageSizeOptions.",
    },
    {
      name: "onPageSizeChange",
      type: "(pageSize: number) => void",
      description: "onPageSizeChange.",
    },
    {
      name: "variant",
      type: "'pages' | 'count' | 'compact' | 'dots' | 'input' | 'none'",
      description: "variant.",
      default: "'pages'",
    },
    {
      name: "pageLabel",
      type: "string",
      description: "pageLabel.",
    },
    {
      name: "hasFirstLast",
      type: "boolean",
      description: "hasFirstLast.",
    },
    {
      name: "step",
      type: "number",
      description: "Number of pages the previous/next buttons advance per press.",
      default: "1",
    },
    {
      name: "siblingCount",
      type: "number",
      description: "siblingCount.",
      default: "1",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read as leading words (React Native has no navigation landmark).",
      default: "'Pagination'",
    },
  ],
  examples: [
    {
      label: "Compact with first and last",
      code: `
import {Pagination} from '@astryxdesign/react-native';

<Pagination
  variant="compact"
  totalPages={12}
  hasFirstLast
  page={3}
  onChange={setPage}
/>
`,
    },
    {
      label: "Dots under a carousel",
      code: `
import {HStack, Pagination, VStack} from '@astryxdesign/react-native';

<VStack gap={2}>
  <PlaceholderArt seed="meadow" ratio={16 / 9} radius="inner" />
  <HStack hAlign="center">
    <Pagination
      variant="dots"
      totalPages={5}
      page={2}
      size="sm"
      onChange={setPage}
    />
  </HStack>
</VStack>
`,
    },
    {
      label: "Page box",
      code: `
import {Pagination} from '@astryxdesign/react-native';

<Pagination
  variant="input"
  totalPages={40}
  page={7}
  size="sm"
  onChange={setPage}
/>
`,
    },
    {
      label: "Unknown total (cursor pagination)",
      code: `
import {Pagination} from '@astryxdesign/react-native';

<Pagination
  variant="compact"
  hasMore
  page={3}
  onChange={setPage}
/>
`,
    },
  ],
};
