// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "NavHeadingMenu",
  displayName: "Nav Heading Menu",
  import: "@astryxdesign/react-native",
  group: "Navigation",
  category: "Navigation",
  keywords: [
    "nav",
    "menu",
    "navigation",
    "heading",
    "menu-item",
    "popover",
  ],
  usage: {
    description: "Accessible menu container and items for nav heading popovers. NavHeadingMenu is the menu container; NavHeadingMenuItem renders individual selectable items. Pass as the menu prop of SideNavHeading or TopNavHeading.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No arrow-key, Home/End or first-character typeahead navigation, and no press-drag-release across rows: there is no hardware-keyboard focus model here, and touch rows act on release.\n- minWidth takes dp only: core’s CSS-length arm (a string) is not offered (type override).\n- Rows use the library’s menu row metrics per size (element-height rows, block padding s0_5/s1/s1_5), not core’s item padding (s1/s2/s3).",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Menu items.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Controls min-width and item padding.",
      default: "'md'",
    },
    {
      name: "minWidth",
      type: "number",
      description: "Minimum width override.",
    },
  ],
  examples: [
    {
      label: "Heading menu",
      code: `
import {NavHeadingMenu, NavHeadingMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Products"
>
  <NavHeadingMenu>
    <NavHeadingMenuItem
      label="Dashboard"
      href="https://example.com/dashboard"
    />
    <NavHeadingMenuItem
      label="Analytics"
      href="https://example.com/analytics"
    />
    <NavHeadingMenuItem
      label="Settings"
      href="https://example.com/settings"
    />
  </NavHeadingMenu>
</MenuPreview>
`,
    },
    {
      label: "Rows with icons and descriptions",
      code: `
import {NavHeadingMenu, NavHeadingMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Products"
>
  <NavHeadingMenu size="lg">
    <NavHeadingMenuItem
      label="Acme Console"
      description="Current workspace"
      icon="check"
    />
    <NavHeadingMenuItem
      label="Acme Docs"
      description="Guides and references"
      icon="info"
      href="https://example.com/docs"
    />
    <NavHeadingMenuItem
      label="Archived"
      description="Read only"
      icon="clock"
      isDisabled
    />
  </NavHeadingMenu>
</MenuPreview>
`,
    },
    {
      label: "Wider than its size",
      code: `
import {NavHeadingMenu, NavHeadingMenuItem} from '@astryxdesign/react-native';

// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.
<MenuPreview
  title="Products"
>
  <NavHeadingMenu size="sm" minWidth={280}>
    <NavHeadingMenuItem
      label="Dashboard"
      href="https://example.com/dashboard"
    />
    <NavHeadingMenuItem
      label="Analytics"
      href="https://example.com/analytics"
    />
    <NavHeadingMenuItem
      label="Settings"
      href="https://example.com/settings"
    />
  </NavHeadingMenu>
</MenuPreview>
`,
    },
  ],
};
