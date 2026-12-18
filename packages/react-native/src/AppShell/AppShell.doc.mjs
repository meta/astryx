// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AppShell",
  displayName: "App Shell",
  import: "@astryxdesign/react-native",
  group: "AppShell",
  category: "Layout",
  keywords: [
    "appshell",
    "layout",
    "scaffold",
    "sidebar",
    "sidenav",
    "topnav",
    "header",
    "navigation",
    "dashboard",
    "shell",
    "page",
    "frame",
  ],
  usage: {
    description: "AppShell is the page shell for an application. It provides slots for top navigation, side navigation, banners, and main content. Use it as the root wrapper for every page. It handles responsive mobile navigation and skip-to-content automatically. Configure side nav collapse on SideNav with its collapsible prop.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- mobileNav's configuration object (hasToggle, isOpen/onOpenChange, content, breakpoint, defaultIsMobile) is not offered: the contract keeps its content form, so false disables the drawer and a node replaces it.\n- The mobile breakpoint is a fixed 768 dp: core resolves md through the Theme’s widthBreakpoints, which the React Native tokens do not carry.\n- Below the breakpoint the generated drawer opens only through AppShellContext, which MobileNavToggle reads (the default example puts one in its top nav).\n- No skip link and no banner/navigation/main landmarks: React Native has no landmark roles; screen-reader users move by headings and elements.\n- height='auto' keeps the banner and top nav sticky together and lets the side nav scroll with the page (core keeps each nav sticky on its own).",
    bestPractices: [
      {
        guidance: true,
        description: "Choose the right height: use \"fill\" for dashboards with internal scrolling and \"auto\" for pages that grow with content.",
      },
      {
        guidance: true,
        description: "Set `contentPadding` based on content type: 4 for forms and settings, 0 for tables and dashboards.",
      },
      {
        guidance: true,
        description: "Give every nav slot an accessible name. A screen reader names TopNav and SideNav by their labels. Pass `label` to TopNav; SideNav has a translated default name.",
      },
      {
        guidance: true,
        description: "Start the page heading inside `children`. AppShell owns the banner and main content areas, but it renders no heading, so the first heading in the content area is the page’s top heading.",
      },
      {
        guidance: true,
        description: "On phones, opt the page into the full screen with `viewport-fit=cover` in the viewport meta tag (`width=device-width, initial-scale=1, viewport-fit=cover`). AppShell then extends its header under the status bar and out to the screen sides, and keeps the header's items and the end of the content inside the device's safe area. An installed web app can also draw under the status bar with `<meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black-translucent\">`. In landscape only the header is inset: an inline SideNav and the content's sides still reach under a notch, so keep content padding there. A shell with no header region or phone top bar keeps no top inset; keep top padding there.",
      },
      {
        guidance: false,
        description: "Nest one AppShell inside another; it's the outermost layout frame.",
      },
      {
        guidance: false,
        description: "Use for sub-page layouts; use Layout for content areas within AppShell.",
      },
      {
        guidance: false,
        description: "Wrap the children in a second main content frame. AppShell already provides the content area.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Main content area, rendered inside a <main> element.",
    },
    {
      name: "contentPadding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Padding for the main content area. Set based on the dominant content pattern: 4 (16 dp) for forms/settings/text, 0 for dashboards/maps/tables. Override individual sections with Section.",
      default: "0",
    },
    {
      name: "topNav",
      type: "React.ReactNode",
      description: "Top navigation slot, typically TopNav.",
    },
    {
      name: "sideNav",
      type: "React.ReactNode",
      description: "Side navigation slot, typically SideNav.",
    },
    {
      name: "mobileNav",
      type: "React.ReactNode",
      description: "Mobile navigation configuration. Accepts false (disable), a config object (tune auto behavior), or ReactNode (full custom drawer). The config object is {hasToggle?: boolean, isOpen?: boolean, onOpenChange?: (isOpen: boolean) => void, content?: ReactNode, breakpoint?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'none', defaultIsMobile?: boolean}; breakpoint defaults to 'md', resolves through the nearest Theme's widthBreakpoints, and switches to the wider layout at equality. 'none' is always non-mobile and ignores defaultIsMobile.",
    },
    {
      name: "banner",
      type: "React.ReactNode",
      description: "Banner slot for system-wide announcements, placed above the topNav.",
    },
    {
      name: "height",
      type: "'fill' | 'auto'",
      description: "Height behavior: 'fill' makes the shell fill the viewport (100dvh) with independent scroll containers; 'auto' lets the shell grow with content and uses sticky positioning for nav.",
      default: "'fill'",
    },
    {
      name: "variant",
      type: "'wash' | 'surface' | 'section' | 'elevated'",
      description: "Navigation background style controlling how nav areas contrast with content. 'wash' uses wash background, 'surface' uses surface background, 'section' adds dividers between nav and content, 'elevated' uses wash nav with elevated surface content and border radius.",
      default: "'elevated'",
    },
  ],
  examples: [
    {
      label: "Top nav, side nav and content",
      code: `
import {AppShell, HStack, Heading, MobileNavToggle, StackItem, Text, TopNav, TopNavHeading, VStack} from '@astryxdesign/react-native';

<AppShell
  topNav={
    <TopNav
      heading={
        <HStack gap={2} vAlign="center">
          <MobileNavToggle />
          <StackItem size="static">
            <TopNavHeading heading="Acme" />
          </StackItem>
        </HStack>
      }
    />
  }
  sideNav={
    <VStack padding={3} gap={2}>
      <Text type="label" weight="semibold" color="primary">
        Dashboard
      </Text>
      <Text type="label" weight="normal" color="secondary">
        Settings
      </Text>
      <Text type="label" weight="normal" color="secondary">
        Help
      </Text>
    </VStack>
  }
  variant="surface"
  contentPadding={4}
  height="auto"
>
  <VStack gap={3}>
    <Heading level={2}>Dashboard</Heading>
    <Text color="secondary">
      Welcome back. Here is an overview of your workspace.
    </Text>
  </VStack>
</AppShell>
`,
    },
    {
      label: "Side nav kept inline (mobile drawer disabled)",
      code: `
import {AppShell, Heading, Text, VStack} from '@astryxdesign/react-native';

<AppShell
  sideNav={
    <VStack padding={3} gap={2}>
      <Text type="label" weight="semibold" color="primary">
        Home
      </Text>
      <Text type="label" weight="normal" color="secondary">
        Files
      </Text>
      <Text type="label" weight="normal" color="secondary">
        Help
      </Text>
    </VStack>
  }
  mobileNav={false}
  variant="section"
  contentPadding={4}
  height="auto"
>
  <VStack gap={2}>
    <Heading level={3}>Home</Heading>
    <Text color="secondary">3 files changed.</Text>
  </VStack>
</AppShell>
`,
    },
    {
      label: "System banner above the top nav",
      code: `
import {AppShell, Banner, HStack, Heading, Text, VStack} from '@astryxdesign/react-native';

<AppShell
  banner={
    <Banner
      status="info"
      title="Scheduled maintenance tonight"
      container="section"
    />
  }
  topNav={
    <HStack
      paddingInline={4}
      paddingBlock={3}
      vAlign="center"
    >
      <Heading level={4}>My App</Heading>
    </HStack>
  }
  contentPadding={4}
  variant="surface"
  height="auto"
>
  <VStack gap={3}>
    <Heading level={2}>Dashboard</Heading>
    <Text color="secondary">
      Welcome back. Here is an overview of your workspace.
    </Text>
  </VStack>
</AppShell>
`,
    },
  ],
};
