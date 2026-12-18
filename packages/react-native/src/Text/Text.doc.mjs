// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Text",
  displayName: "Text",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "text",
    "typography",
    "label",
    "paragraph",
    "heading",
    "caption",
    "font",
    "body",
    "subtitle",
  ],
  usage: {
    description: "Text renders styled body text and headings from the theme. Use Text with a semantic type for body copy, labels, and captions, and Heading for section titles.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- hasShrinkToFit shrinks on iOS and Android only; react-native-web cuts the line with an ellipsis instead (it has no shrink-to-fit), and it never shrinks below the 1× type size for large-text readers\n- maxLines truncation shows no tooltip with the full words (core shows one on hover; touch has no hover); the full words stay the accessible text\n- justify='end' moves the text block to the end edge, but the lines of a wrapped multi-line block keep natural alignment: React Native textAlign has no logical end value\n\nNative additions: shrink to fit.",
    bestPractices: [
      {
        guidance: true,
        description: "Pick a semantic type (body, label, supporting, large, code) instead of manually setting size and weight; the theme handles the details.",
      },
      {
        guidance: true,
        description: "Set accessibilityLevel on Heading when the visual level differs from the document outline so screen readers announce the correct hierarchy.",
      },
      {
        guidance: true,
        description: "Use maxLines with a number to truncate long content; the full words stay the accessible text (no tooltip here; see the gaps).",
      },
      {
        guidance: true,
        description: "Enable hasTabularNumbers for columns of numeric data so digits align vertically across rows.",
      },
      {
        guidance: false,
        description: "Override size and weight when a semantic type already matches; extra overrides fight the theme and break when themes change.",
      },
      {
        guidance: false,
        description: "Skip heading levels in the document outline; go h1 then h2 then h3, never h1 then h3.",
      },
      {
        guidance: false,
        description: "Use React Native’s own Text for copy; Text and Heading apply the correct theme tokens automatically.",
      },
      {
        guidance: false,
        description: "Pass a `variant` prop; Text does not have a `variant` prop. Use `type` for semantic styling (body, label, large, supporting, code) or use Heading for headings.",
      },
      {
        guidance: false,
        description: "Use Text for headings; use Heading with a `level` prop (1–6) for section titles and headings.",
      },
    ],
  },
  props: [
    {
      name: "type",
      type: "'body' | 'large' | 'label' | 'supporting' | 'code' | 'display-1' | 'display-2' | 'display-3' | 'inherit'",
      description: "Semantic text type. Determines size, weight, and line-height from the theme. 'inherit' takes all three from the surrounding text instead. Themes may add custom types. Note: this prop is called `type`, not `variant`.",
      default: "'body'",
    },
    {
      name: "children",
      type: "string",
      description: "Text content.",
      required: true,
    },
    {
      name: "size",
      type: "'4xs' | '3xs' | '2xs' | 'xsm' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'",
      description: "Explicit font size override. Overrides the size from `type` but preserves other type properties. Prefer using `type` alone.",
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit' | 'success' | 'warning' | 'error' | 'info'",
      description: "Text color. Defaults to 'secondary' for the 'supporting' type, 'primary' for all others. Themes may add custom colors.",
    },
    {
      name: "weight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "Font weight override.",
    },
    {
      name: "maxLines",
      type: "number",
      description: "Maximum lines before truncation. 0 means no truncation. Truncated words stay the accessible text; no tooltip shows them.",
      default: "0",
    },
    {
      name: "justify",
      type: "'start' | 'center' | 'end'",
      description: "Text alignment (justification). Uses logical values (start/end) for i18n/RTL compatibility.",
      default: "'start'",
    },
    {
      name: "hasStrikethrough",
      type: "boolean",
      description: "Apply strikethrough text decoration.",
      default: "false",
    },
    {
      name: "hasTabularNumbers",
      type: "boolean",
      description: "Use tabular (monospace) numbers for aligned numeric data.",
      default: "false",
    },
    {
      name: "hasShrinkToFit",
      type: "boolean",
      description: "Shrinks the words to fit in maxLines (1 when maxLines is 0) instead of cutting them with an ellipsis, down to minimumScale of the size. For a heading or figure that must stay whole; body text should wrap.",
    },
    {
      name: "minimumScale",
      type: "number",
      description: "The smallest share of the size hasShrinkToFit may shrink to, from 0.1 to 1. Default 0.6.",
    },
    {
      name: "maxFontSizeMultiplier",
      type: "number",
      description: "The app's own limit on how far the text size grows these words (React Native's maxFontSizeMultiplier; 1 or more, smaller values are ignored). The line height grows with the limited size too. Default: the surrounding owner's limit, else none. The library sets no limit of its own.",
    },
  ],
  examples: [
    {
      label: "Semantic types",
      code: `
import {Text} from '@astryxdesign/react-native';

<>
  <Text
    type="body"
  >
    body: Make space.
  </Text>
  <Text
    type="large"
  >
    large: Make space.
  </Text>
  <Text
    type="label"
  >
    label: Make space.
  </Text>
  <Text
    type="supporting"
  >
    supporting: Make space.
  </Text>
  <Text
    type="code"
  >
    code: Make space.
  </Text>
  <Text
    type="display-3"
  >
    display-3: Make space.
  </Text>
</>
`,
    },
    {
      label: "Colours",
      code: `
import {Text} from '@astryxdesign/react-native';

<>
  <Text
    color="primary"
  >
    primary text
  </Text>
  <Text
    color="secondary"
  >
    secondary text
  </Text>
  <Text
    color="disabled"
  >
    disabled text
  </Text>
  <Text
    color="placeholder"
  >
    placeholder text
  </Text>
  <Text
    color="accent"
  >
    accent text
  </Text>
</>
`,
    },
    {
      label: "Size and weight overrides",
      code: `
import {Text} from '@astryxdesign/react-native';

<Text
  type="body"
  size="lg"
  weight="semibold"
>
  The quick brown fox jumps over the lazy dog.
</Text>
`,
    },
    {
      label: "Truncated to two lines",
      code: `
import {Text} from '@astryxdesign/react-native';

<Text
  maxLines={2}
>
  Release notes for the spring update cover the new review flow, faster search, offline drafts and a long list of smaller fixes across the app.
</Text>
`,
    },
    {
      label: "Justification",
      code: `
import {Text} from '@astryxdesign/react-native';

<>
  <Text
    justify="start"
  >
    start aligned
  </Text>
  <Text
    justify="center"
  >
    center aligned
  </Text>
  <Text
    justify="end"
  >
    end aligned
  </Text>
</>
`,
    },
  ],
};
