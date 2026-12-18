// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Breadcrumbs",
  displayName: "Breadcrumbs",
  import: "@astryxdesign/react-native",
  group: "Breadcrumbs",
  category: "Navigation",
  keywords: [
    "breadcrumbs",
    "breadcrumb",
    "navigation",
    "nav",
    "crumbs",
    "trail",
    "path",
    "hierarchy",
    "wayfinding",
    "steps",
  ],
  usage: {
    description: "Breadcrumbs.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Menus on BreadcrumbItem are not offered; the BreadcrumbMenu* names exist for import parity only.\n- No nav landmark or list semantics: the trail’s name is a leading screen-reader-only element, and the current step says “current page” in its name (React Native has no aria-current).\n- A trail wider than its row folds middle steps into a “<n> more” menu (measured from onLayout); core keeps one line and has no fold. A folded step’s row shows its words, icon and link only.\n- Everything shows until the first layout; the fold was not checked on a device or under right-to-left.\n\nExported under a second name here, each the same component as the one in brackets (`astryx component <that name>` documents it): BreadcrumbMenuCheckboxItem (DropdownMenuCheckboxItem), BreadcrumbMenuDivider (DropdownMenuDivider), BreadcrumbMenuGroup (DropdownMenuGroup), BreadcrumbMenuItem (DropdownMenuItem), BreadcrumbMenuRadioGroup (DropdownMenuRadioGroup), BreadcrumbMenuRadioItem (DropdownMenuRadioItem), BreadcrumbMenuSubMenu (DropdownMenuSubMenu).",
    bestPractices: [
      {
        guidance: true,
        description: "On the web, core follows the WAI-ARIA breadcrumb pattern: a labelled navigation landmark around an ordered list, with the current item marked. React Native has no landmark or list semantics; the Accessibility & platform notes say what this library does.",
      },
      {
        guidance: true,
        description: "Give each trail its own label when a page renders more than one, so a screen reader can tell the trails apart.",
      },
      {
        guidance: true,
        description: "Icon draws its chevron and arrow glyphs mirrored under right-to-left on its own.",
      },
      {
        guidance: false,
        description: "Mirror a separator yourself: an angle-quote glyph such as › flips under right-to-left on its own, and Icon mirrors its chevron and arrow glyphs.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "separator",
      type: "React.ReactNode",
      description: "separator.",
      default: "'/'",
    },
    {
      name: "variant",
      type: "'default' | 'supporting'",
      description: "variant.",
      default: "'default'",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label, read by screen readers.",
      default: "'Breadcrumb'",
    },
  ],
  examples: [
    {
      label: "A trail to the current page",
      code: `
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/react-native';

<Breadcrumbs>
  <BreadcrumbItem href="https://example.com/">
    Home
  </BreadcrumbItem>
  <BreadcrumbItem href="https://example.com/projects">
    Projects
  </BreadcrumbItem>
  <BreadcrumbItem>Astryx</BreadcrumbItem>
</Breadcrumbs>
`,
    },
    {
      label: "An icon separator",
      code: `
import {BreadcrumbItem, Breadcrumbs, Icon} from '@astryxdesign/react-native';

<Breadcrumbs
  separator={<Icon icon="chevronRight" />}
>
  <BreadcrumbItem
    href="https://example.com/"
    startIcon="viewColumns"
  >
    Dashboard
  </BreadcrumbItem>
  <BreadcrumbItem href="https://example.com/settings">
    Settings
  </BreadcrumbItem>
  <BreadcrumbItem>Members</BreadcrumbItem>
</Breadcrumbs>
`,
    },
    {
      label: "A long trail on a narrow screen",
      code: `
import {BreadcrumbItem, Breadcrumbs} from '@astryxdesign/react-native';

<Breadcrumbs
  variant="supporting"
>
  <BreadcrumbItem href="https://example.com/home">
    Home
  </BreadcrumbItem>
  <BreadcrumbItem href="https://example.com/workspaces">
    Workspaces
  </BreadcrumbItem>
  <BreadcrumbItem href="https://example.com/design-systems">
    Design systems
  </BreadcrumbItem>
  <BreadcrumbItem href="https://example.com/astryx">
    Astryx
  </BreadcrumbItem>
  <BreadcrumbItem href="https://example.com/components">
    Components
  </BreadcrumbItem>
  <BreadcrumbItem href="https://example.com/navigation">
    Navigation
  </BreadcrumbItem>
</Breadcrumbs>
`,
    },
  ],
};
