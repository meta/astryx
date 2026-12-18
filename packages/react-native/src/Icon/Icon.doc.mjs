// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Icon",
  displayName: "Icon",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "icon",
    "svg",
    "glyph",
    "symbol",
    "pictogram",
    "graphic",
    "vector",
    "arrow",
    "chevron",
    "caret",
    "checkmark",
    "cross",
    "gear",
    "cog",
    "broom",
    "sparkle",
    "sparkles",
    "star",
    "heart",
    "bell",
    "trash",
    "pencil",
    "magnifyingglass",
    "paperclip",
    "house",
    "flame",
    "rocket",
    "lightning",
    "bolt",
    "globe",
    "sun",
    "moon",
    "bookmark",
    "thumbsup",
    "smiley",
    "emoji",
    "lock",
    "eye",
    "cloud",
    "hourglass",
    "trophy",
    "gift",
    "camera",
  ],
  usage: {
    description: "A theme glyph by shared name.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- color='tertiary' draws color.iconSecondary: the resolved themes define no tertiary icon token\n- Under the core default theme the built-in names draw Neutral's Lucide masks, an approximation of core's own minimal heroicons-style SVG fallbacks, which have no raster here\n- Under a theme with no icon set at all (a custom theme the library has no masks for) a built-in name draws an empty frame of the icon size, not the development error core’s spec asks for: platform symbols (SF Symbols, Material Symbols) are not built in\n- Not offered here: `defineTheme()`, `getIcon()`, `getIconRegistry()`, `registerIcons()`, `useIcon` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "For a meaningful standalone icon (no adjacent text), give it an accessible name via the `label` prop: it becomes an image element named by the label.",
      },
      {
        guidance: false,
        description: "Resize icons with arbitrary sizes; use the provided size props.",
      },
    ],
  },
  props: [
    {
      name: "icon",
      type: "IconName",
      description: "icon.",
      required: true,
    },
    {
      name: "color",
      type: "'primary' | 'secondary' | 'tertiary' | 'disabled' | 'accent' | 'info' | 'success' | 'error' | 'warning' | 'inherit'",
      description: "Native values: `primary` is the web's `\"primary\"`, `secondary` is the web's `\"secondary\"`, `tertiary` is the web's `\"tertiary\"`, `disabled` is the web's `\"disabled\"`, `accent` is the web's `\"accent\"`, `info` is the web's `\"info\"`, `success` is the web's `\"success\"`, `error` is the web's `\"error\"`, `warning` is the web's `\"warning\"`, `inherit` is the web's `\"inherit\"`.",
      default: "'inherit'",
    },
    {
      name: "size",
      type: "'xsm' | 'sm' | 'md' | 'lg'",
      description: "size.",
    },
    {
      name: "label",
      type: "string",
      description: "Setting it exposes the icon to screen readers as role=\"img\" with this text as the accessible name and stops hiding it from screen readers. This is the accessible-name / alt-text prop for icons: one prop instead of setting the label, role and hiding by hand.",
    },
    {
      name: "weight",
      type: "'regular' | 'medium' | 'bold'",
      description: "How heavy the glyph's strokes draw: 'regular' is Lucide's stroke (2 in the 24-unit glyph box), 'medium' 2.5, 'bold' 3; strokes scale with the icon's size. Omitted: the theme's native.iconWeight, else regular. Filled glyphs and app-registered images ignore it.",
    },
    {
      name: "scalesWithText",
      type: "boolean",
      description: "Whether the glyph grows with the text size (default true). False: the glyph keeps its nominal size (xsm, sm, md, lg = 12, 16, 20, 24) at every text size. Use it only when the glyph sits in a fixed-size control that itself does not grow, like Apple Maps' floating map controls; otherwise let icons scale. The control holding the fixed glyph should keep or offer the Large Content Viewer (iOS accessibilityShowsLargeContentViewer + accessibilityLargeContentTitle, which the library's largeContentProps sets on its own fixed controls such as the floating AppHeader's buttons; wrapping the Icon in LargeContentGlyph makes its glyph the viewer's image), so a long press at accessibility text sizes shows the glyph and its label enlarged, as Apple Maps' fixed controls do. Inside an owner's fixed icon frame (a tab bar) the frame decides either way.",
    },
  ],
  examples: [
    {
      label: "Sizes",
      code: `
import {HStack, Icon} from '@astryxdesign/react-native';

<HStack
  gap={3}
  vAlign="center"
>
  <Icon icon="calendar" size="xsm" />
  <Icon icon="calendar" size="sm" />
  <Icon icon="calendar" size="md" />
  <Icon icon="calendar" size="lg" />
</HStack>
`,
    },
    {
      label: "Fixed at every text size",
      code: `
import {Icon} from '@astryxdesign/react-native';

<Icon icon="search" size="md" scalesWithText={false} />
`,
    },
    {
      label: "Meaningful status icons",
      code: `
import {HStack, Icon} from '@astryxdesign/react-native';

<HStack
  gap={3}
  vAlign="center"
>
  <Icon icon="success" color="success" label="Passed" />
  <Icon
    icon="warning"
    color="warning"
    label="Needs attention"
  />
  <Icon icon="error" color="error" label="Failed" />
  <Icon icon="info" color="info" label="Information" />
</HStack>
`,
    },
    {
      label: "Decorative, beside text",
      code: `
import {HStack, Icon, Text} from '@astryxdesign/react-native';

<HStack
  gap={1}
  vAlign="center"
>
  <Icon icon="clock" color="secondary" size="sm" />
  <Text type="supporting">Updated 5 minutes ago</Text>
</HStack>
`,
    },
    {
      label: "Mirrored under right-to-left",
      code: `
import {HStack, Icon, InternationalizationProvider, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <HStack gap={3} vAlign="center">
    <Text type="supporting" color="secondary">LTR</Text>
    <Icon icon="chevronRight" />
    <Icon icon="externalLink" />
    <Icon icon="check" />
  </HStack>
  <InternationalizationProvider locale="ar" dir="rtl">
    <HStack gap={3} vAlign="center">
      <Text type="supporting" color="secondary">RTL</Text>
      <Icon icon="chevronRight" />
      <Icon icon="externalLink" />
      <Icon icon="check" />
    </HStack>
  </InternationalizationProvider>
</VStack>
`,
    },
  ],
};
