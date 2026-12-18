// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Pagination lets users step through pages of content. Place it below a table, list, or card grid so users can move forward and backward through results. Pick a variant to match the context: numbered pages for data tables, a count for large lists, compact for tight spaces, or dots for carousels.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- changeAction is web-only (it returns a promise): no built-in pending state while an async page load runs\n- the region name is leading words, not a navigation landmark\n- Not offered here: `getPageHref()` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Place pagination below the content it controls so users see results before navigating.",
      },
      {
        guidance: true,
        description: "Use the pages variant for data tables where users need to jump to a specific page.",
      },
      {
        guidance: true,
        description: "Use the count variant with a page size selector when users need to control how many items they see at once.",
      },
      {
        guidance: true,
        description: "Use the dots variant for carousels and walkthroughs where the total is small and position matters more than a number.",
      },
      {
        guidance: true,
        description: "Pass totalItems when the total is known so users can see how much content remains.",
      },
      {
        guidance: true,
        description: "On the web, core takes getPageHref when each page has its own URL; here pages change through onChange.",
      },
      {
        guidance: false,
        description: "Show pagination when all items fit on a single page; there is nothing to paginate.",
      },
      {
        guidance: false,
        description: "Use the dots variant for more than about 10 pages; the dots become too small to be useful.",
      },
      {
        guidance: false,
        description: "Place pagination above the content; users expect it at the bottom.",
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
      description: "Current page number (1-based). Page 1 is the first page.",
      required: true,
    },
    {
      name: "onChange",
      type: "(page: number) => void",
      description: "Called when the page changes.",
      required: true,
    },
    {
      name: "totalItems",
      type: "number",
      description: "Total number of items. Used to calculate page count. Takes precedence over totalPages if both provided.",
    },
    {
      name: "totalPages",
      type: "number",
      description: "Total number of pages. Use when you know page count but not item count.",
    },
    {
      name: "hasMore",
      type: "boolean",
      description: "Whether more pages exist after the current one. Use for cursor-based pagination where total is unknown.",
    },
    {
      name: "pageSize",
      type: "number",
      description: "Number of items per page. Coerced to a positive integer; non-finite values fall back to the default.",
      default: "10",
    },
    {
      name: "pageSizeOptions",
      type: "ReadonlyArray<number>",
      description: "Available page size options. Shows a page size selector dropdown when provided.",
    },
    {
      name: "onPageSizeChange",
      type: "(pageSize: number) => void",
      description: "Called when the page size changes. Automatically resets to page 1.",
    },
    {
      name: "variant",
      type: "'pages' | 'count' | 'compact' | 'dots' | 'input' | 'none'",
      description: "Visual variant controlling what appears between prev/next buttons. 'pages' shows page number buttons with ellipsis, 'count' shows 'X-Y of Z' text, 'compact' shows 'Page X of Y' (add first/last buttons with hasFirstLast), 'dots' shows dot indicators, 'input' shows an editable page-number box with a leading label ('Page [ n ] / N') flanked by first/last buttons by default (the box needs a known total to clamp against, so it is disabled in cursor/hasMore mode), 'none' shows just prev/next buttons.",
      default: "'pages'",
    },
    {
      name: "pageLabel",
      type: "string",
      description: "The noun rendered before the editable box in the 'input' variant, e.g. 'Page' or 'Row'. Navigation is always page-based (via onChange); this only relabels the box. Defaults to the localized 'Page'.",
    },
    {
      name: "hasFirstLast",
      type: "boolean",
      description: "Whether to show first/last («/») double-chevron buttons flanking prev/next. Applies to the 'input' variant (shown unless false) and the 'compact' variant (shown only when true); other variants ignore it. Omitted when the page count is unknown (cursor/hasMore pagination).",
    },
    {
      name: "step",
      type: "number",
      description: "Number of pages the previous/next buttons advance per press. Clamped to the valid page range, so a step that would overshoot lands on the first/last page. When greater than 1, the buttons' accessible names reflect the stride. Non-integer or values < 1 fall back to 1.",
      default: "1",
    },
    {
      name: "siblingCount",
      type: "number",
      description: "Number of page buttons to show on each side of the current page. Only applies when variant='pages'.",
      default: "1",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "Size of the pagination controls.",
      default: "'md'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the component is disabled.",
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
