// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Link",
  displayName: "Link",
  import: "@astryxdesign/react-native",
  category: "Action",
  keywords: [
    "link",
    "anchor",
    "href",
    "hyperlink",
    "navigation",
    "url",
    "external",
    "textlink",
  ],
  usage: {
    description: "Words that navigate.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- icon is leading only: core's anatomy also has a trailing icon (an arrow after the words), not offered yet\n- A Link does not flow inside a paragraph: React Native lays out inline runs only within one Text and library Text takes words only, so a link is its own box (display=\"inline\" shrink-wraps it, \"block\" takes the line).",
    bestPractices: [
      {
        guidance: false,
        description: "Use generic text like \"press here\" or \"read more\"; describe the destination.",
      },
      {
        guidance: false,
        description: "Set `label` on text links; it replaces the link’s own words for screen readers.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "href",
      type: "string",
      description: "Astryx-owned links and pressable surfaces block javascript:, vbscript:, and data:text/html after control-character removal, outer-whitespace trimming, and case-insensitive scheme inspection.",
    },
    {
      name: "hasUnderline",
      type: "boolean",
      description: "hasUnderline.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "It cannot navigate or run `onClick`, and is announced as disabled.",
      default: "false",
    },
    {
      name: "isExternalLink",
      type: "boolean",
      description: "Opens outside the app, with the external icon",
      default: "false",
    },
    {
      name: "newTabLabel",
      type: "string",
      description: "Screen-reader text announcing that an external link opens outside the app.",
      default: "'(opens in new tab)'",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press event handler",
    },
    {
      name: "tooltip",
      type: "string",
      description: "tooltip.",
    },
    {
      name: "isStandalone",
      type: "boolean",
      description: "isStandalone.",
      default: "false",
    },
    {
      name: "size",
      type: "'4xs' | '3xs' | '2xs' | 'xsm' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'",
      description: "size.",
    },
    {
      name: "weight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "weight.",
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit'",
      description: "color.",
      default: "'accent'",
    },
    {
      name: "display",
      type: "'inline' | 'block'",
      description: "display.",
      default: "'inline'",
    },
    {
      name: "maxLines",
      type: "number",
      description: "maxLines.",
      default: "0",
    },
    {
      name: "children",
      type: "string",
      description: "children.",
      required: true,
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "icon",
      type: "IconName",
      description: "A glyph before the words, in the link's colour, inside the same press target (a back arrow on \"All orders\"). Mirrored in RTL like the icon itself is.",
    },
  ],
  examples: [
    {
      label: "Link",
      code: `
import {Link} from '@astryxdesign/react-native';

// RouterSample is the doc site’s in-memory router (it records the last href it was given), not a library component.
<RouterSample>
  <Link href="#" isStandalone>Learn more</Link>
</RouterSample>
`,
    },
    {
      label: "Standalone beside text",
      code: `
import {HStack, Link, Text} from '@astryxdesign/react-native';

// RouterSample is the doc site’s in-memory router (it records the last href it was given), not a library component.
<RouterSample>
  <HStack gap={2} vAlign="center" wrap="wrap">
    <Text type="supporting">Need help with billing?</Text>
    <Link isStandalone hasUnderline href="/help/billing">
      Contact support
    </Link>
  </HStack>
</RouterSample>
`,
    },
    {
      label: "Sizes and truncation",
      code: `
import {Link, VStack} from '@astryxdesign/react-native';

// RouterSample is the doc site’s in-memory router (it records the last href it was given), not a library component.
<RouterSample>
  <VStack gap={2}>
    <Link isStandalone href="/a" size="sm">Small link</Link>
    <Link isStandalone href="/b" size="lg" weight="bold">
      Large bold link
    </Link>
    <Link isStandalone href="/c" maxLines={1}>
      A very long link that is cut to one line with an ellipsis instead of wrapping
    </Link>
  </VStack>
</RouterSample>
`,
    },
  ],
};
