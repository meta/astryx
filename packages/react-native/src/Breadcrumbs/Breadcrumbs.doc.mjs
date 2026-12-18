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
    description: "Breadcrumbs show a trail of links from the root to the current page. Use them at the top of detail pages, settings panels, or anywhere the user needs to see where they are and navigate back up.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Menus on BreadcrumbItem are not offered; the BreadcrumbMenu* names exist for import parity only.\n- No nav landmark or list semantics: the trail’s name is a leading screen-reader-only element, and the current step says “current page” in its name (React Native has no aria-current).\n- A trail wider than its row folds middle steps into a “<n> more” menu (measured from onLayout); core keeps one line and has no fold. A folded step’s row shows its words, icon and link only.\n- Everything shows until the first layout; the fold was not checked on a device or under right-to-left.\n\nExported under a second name here, each the same component as the one in brackets (`astryx component <that name>` documents it): BreadcrumbMenuCheckboxItem (DropdownMenuCheckboxItem), BreadcrumbMenuDivider (DropdownMenuDivider), BreadcrumbMenuGroup (DropdownMenuGroup), BreadcrumbMenuItem (DropdownMenuItem), BreadcrumbMenuRadioGroup (DropdownMenuRadioGroup), BreadcrumbMenuRadioItem (DropdownMenuRadioItem), BreadcrumbMenuSubMenu (DropdownMenuSubMenu).",
    bestPractices: [
      {
        guidance: true,
        description: "Place breadcrumbs above the page heading so the user sees their location before reading the content.",
      },
      {
        guidance: true,
        description: "Keep labels short and match the page titles they link to: \"Settings\" not \"Application Settings Page\".",
      },
      {
        guidance: true,
        description: "Use the supporting variant in dense UIs like admin panels or sidebars where the breadcrumb should be subtle.",
      },
      {
        guidance: true,
        description: "Make the last item plain text, not a link; it represents the current page. The component does this automatically when you set isCurrent.",
      },
      {
        guidance: true,
        description: "On the web, core follows the WAI-ARIA breadcrumb pattern: a labelled navigation landmark around an ordered list, with the current item marked. React Native has no landmark or list semantics; the Accessibility & platform notes say what this library does.",
      },
      {
        guidance: true,
        description: "Give each trail its own label when a page renders more than one, so a screen reader can tell the trails apart.",
      },
      {
        guidance: false,
        description: "Use breadcrumbs as the primary navigation. They supplement a sidebar or top nav, not replace it.",
      },
      {
        guidance: false,
        description: "Show breadcrumbs on top-level pages that have no parent; they add clutter without helping the user.",
      },
      {
        guidance: false,
        description: "Let the trail grow beyond 5 levels. If you need more, consider simplifying the page hierarchy instead.",
      },
      {
        guidance: true,
        description: "The built-in slash separator mirrors automatically in RTL. For a custom separator, leave Unicode-mirrored angle quotes such as › alone; mirror arrows and Icon separators once with rtlStyles.mirror.",
      },
      {
        guidance: false,
        description: "Mirror a separator the bidi algorithm already mirrors. An angle-quote glyph such as › is Bidi_Mirrored, so it flips under RTL on its own and rtlStyles.mirror would flip it back. An arrow glyph such as → and any Icon separator are not, so those do need rtlStyles.mirror through xstyle.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "BreadcrumbItem elements to render inside the breadcrumb trail.",
      required: true,
    },
    {
      name: "separator",
      type: "React.ReactNode",
      description: "Separator rendered between breadcrumb items. The built-in slash mirrors automatically in RTL.",
      default: "'/'",
    },
    {
      name: "variant",
      type: "'default' | 'supporting'",
      description: "Visual variant: supporting is smaller with secondary text styling.",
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
