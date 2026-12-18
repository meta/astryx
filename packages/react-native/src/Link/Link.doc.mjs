// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "A styled anchor for inline and standalone text navigation. Supports external links, underline variants, tooltips, and custom link components for router integration. Use it for navigating between pages or to external URLs.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- icon is leading only: core's anatomy also has a trailing icon (an arrow after the words), not offered yet\n- A Link does not flow inside a paragraph: React Native lays out inline runs only within one Text and library Text takes words only, so a link is its own box (display=\"inline\" shrink-wraps it, \"block\" takes the line).",
    bestPractices: [
      {
        guidance: true,
        description: "Write descriptive, concise link text that clearly communicates the destination.",
      },
      {
        guidance: true,
        description: "Set `isStandalone` when the link appears outside of inline text, so it receives proper base font sizing.",
      },
      {
        guidance: true,
        description: "Put a Link inside a <Text maxLines> to truncate it with the surrounding text; inside a clamped Text the link flows in the text's lines.",
      },
      {
        guidance: true,
        description: "Only set `label` when the link content is not descriptive text (e.g. an icon-only link). For text links, the visible text is already the accessible name; adding `label` overrides it for screen readers, which is harmful.",
      },
      {
        guidance: false,
        description: "Use Link for actions that do not navigate; use a Button instead.",
      },
      {
        guidance: false,
        description: "Use generic text like \"press here\" or \"read more\"; describe the destination.",
      },
      {
        guidance: false,
        description: "Set `label` on text links; it replaces the link’s own words for screen readers.",
      },
      {
        guidance: false,
        description: "Give a Link inside a clamped Text its own `display` or `maxLines`, or render it as a button (`onClick` with no `href`), and expect the outer clamp to cut it; that Link keeps its own box.",
      },
      {
        guidance: false,
        description: "Put a Link with block-level content, such as an HStack with an icon, inside a clamped Text; block content breaks the clamp. Clamp a text-only Link, or place the composed Link outside the clamp.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible label. Only use when children are not self-descriptive (e.g. icon-only links). Omit for text links; the link text is the accessible name.",
    },
    {
      name: "href",
      type: "string",
      description: "Link destination URL. Astryx-owned links and pressable surfaces block javascript:, vbscript:, and data:text/html after control-character removal, outer-whitespace trimming, and case-insensitive scheme inspection. The same rule covers native anchors, custom routers, Markdown links, and every activation method. Relative paths, fragments, protocol-relative URLs, HTTP(S), mailto, tel, safe custom schemes, and accepted downloads keep their existing behavior. A rejected destination renders inertly without invoking a custom router. There is no bypass prop; exceptional behavior requires caller-owned custom rendering outside this guarantee. Images and other resource URLs have separate policies.",
    },
    {
      name: "hasUnderline",
      type: "boolean",
      description: "Always show underline",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the link. It cannot navigate or run `onClick`, and is announced as disabled.",
      default: "false",
    },
    {
      name: "isExternalLink",
      type: "boolean",
      description: "Opens in new tab with external icon and safe rel tokens",
      default: "false",
    },
    {
      name: "newTabLabel",
      type: "string",
      description: "Screen-reader text announcing that an external link opens in a new tab. Override for localization.",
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
      description: "Tooltip text",
    },
    {
      name: "isStandalone",
      type: "boolean",
      description: "Applies base font sizing",
      default: "false",
    },
    {
      name: "size",
      type: "'4xs' | '3xs' | '2xs' | 'xsm' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'",
      description: "Explicit font size override forwarded to Text.",
    },
    {
      name: "weight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "Font weight override forwarded to Text.",
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit'",
      description: "Text color forwarded to Text.",
      default: "'accent'",
    },
    {
      name: "display",
      type: "'inline' | 'block'",
      description: "Display type for Text.",
      default: "'inline'",
    },
    {
      name: "maxLines",
      type: "number",
      description: "Maximum lines before truncation.",
      default: "0",
    },
    {
      name: "children",
      type: "string",
      description: "Link content",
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
