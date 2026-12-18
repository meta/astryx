// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Drawer",
  displayName: "Drawer",
  import: "@astryxdesign/react-native",
  group: "Drawer",
  category: "Overlay",
  keywords: [
    "drawer",
    "side panel",
    "panel",
    "inspector",
    "detail view",
    "overlay",
    "slide",
    "sidebar",
    "dialog",
    "side drawer",
    "sidesheet",
  ],
  usage: {
    description: "A side panel that floats above page content for inspectors and detail views: the \"press a table row, see its details\" pattern. Unlike a docked panel it overlays the layout instead of reflowing it. Works on desktop and touch: the width budget applies on desktop and the panel preserves a 56 dp page reveal below 640 dp without exceeding the width budget. Android back and the VoiceOver escape gesture close the drawer (unless purpose is required) and focus returns to the element that opened it. The entry and exit slide becomes a fade under the system’s Reduce Motion setting. Stacking contract: sibling drawers stack last-opened on top, Android back closes only the topmost, and closing peels innermost-first; render them as siblings, never nested.\n\nLike Dialog, the drawer is a container: its content area is inset by --spacing-4 (16 dp) by default, by the padding prop, or by a theme's padding on drawer. Compose the header, body, and footer the way Dialog does, with a Layout: DrawerHeader in the header slot (it shows a close button when you pass it onOpenChange, like DialogHeader), the body in LayoutContent, and actions in LayoutFooter. The Layout redistributes the inset to those regions so they line up on one content line, and the header is not inset twice. A lone Section child also escapes the inset. Drawer renders no close button of its own, so give every drawer a visible way to close, especially a non-modal one, which has no scrim to press.\n\nChoosing a surface: use Dialog for a centered decision or short form, Drawer for full-height side detail that keeps the page in sight, BottomSheet for block-axis sheets on touch, and a docked panel (a layout column) when content should reflow the page instead of floating over it.\n\nTheming: the panel is the single stable target (astryx-drawer). DrawerHeader exposes astryx-drawer-header targets for its row, slots, and close icon.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Screen-reader focus is not moved into the drawer or returned to its opener by the library (the shared focus helpers are not wired: the drawer holds no ref to its opener and its content is the caller’s); the system Modal does that for a modal drawer (not measured), and a non-modal drawer in the layer gets no focus move.\n- No element is focused on open (core’s data-autofocus has no React Native equivalent).",
    bestPractices: [
      {
        guidance: true,
        description: "Use for contextual detail views (row inspectors, entity details) where the user should keep the underlying list in sight.",
      },
      {
        guidance: true,
        description: "Keep the caller as the source of truth: derive isOpen from selection state and clear the selection in onOpenChange.",
      },
      {
        guidance: true,
        description: "Use hasScrim={false} for master-detail flows; non-modal drawers do not trap focus and the page behind stays interactive.",
      },
      {
        guidance: true,
        description: "Keep the last-selected item rendered on close: children stay mounted during the exit animation, so nulling content mid-close blanks the panel while it slides out.",
      },
      {
        guidance: true,
        description: "Give every drawer a visible close action, usually DrawerHeader with onOpenChange; a non-modal drawer has no scrim to press.",
      },
      {
        guidance: true,
        description: "Use purpose=\"form\" when a stray scrim press would discard unsaved input.",
      },
      {
        guidance: false,
        description: "Use a Drawer for short confirmations or small forms; use Dialog or AlertDialog instead.",
      },
      {
        guidance: false,
        description: "Reach for a Drawer when the content should push the page aside; a Drawer floats over content, so use a docked panel or layout column instead.",
      },
      {
        guidance: false,
        description: "Use a Drawer as a bottom or top sheet; it is inline-axis only, so use BottomSheet for block-axis sheets.",
      },
      {
        guidance: false,
        description: "Nest a Drawer inside another Drawer; render drawers as siblings; the last-opened stacks on top and Android back closes it first.",
      },
    ],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "Whether the drawer is open. Fully controlled; pair with onOpenChange.",
      required: true,
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Called when the drawer requests an open-state change. Android back, the VoiceOver escape gesture and a scrim press call it with false as purpose allows; a DrawerHeader given the same callback calls it from its close button. The caller owns the open state. With sibling drawers open, Android back only closes the last-opened one.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the drawer. Required; the drawer has no built-in heading to derive a name from.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Drawer content, rendered inside a full-height scrollable area. Compose your own header/body/footer; Children stay mounted during the exit animation; keep the last-selected item rendered instead of nulling content on close.",
      required: true,
    },
    {
      name: "side",
      type: "'start' | 'end'",
      description: "Edge the drawer slides from: 'end' is right in LTR (the inspector convention), 'start' is left. Inline axis only; for a bottom sheet use BottomSheet.",
      default: "'end'",
    },
    {
      name: "experimental",
      type: "{isFullWidthOnMobile?: boolean}",
      description: "Experimental options: anything in this object may change or go away in a patch release, and omitting it keeps the stable behavior. isFullWidthOnMobile (default false) covers the full viewport width below the 640 dp mobile breakpoint instead of preserving the default 56 dp reveal of the page behind, which makes the drawer read as an overlay, not a navigation.",
    },
    {
      name: "hasScrim",
      type: "boolean",
      description: "Modal scrim behind the drawer. true uses showModal() (top layer, focus trap, scroll lock; pressing the scrim closes unless purpose prevents it; modal only); false uses the manual Popover API for a non-modal top-layer overlay that does NOT trap focus and keeps the page behind interactive.",
      default: "true",
    },
    {
      name: "purpose",
      type: "'required' | 'form' | 'info'",
      description: "Configures implicit dismissal, matching Dialog. info: Android back, the VoiceOver escape gesture and a scrim press close. form: back and the escape gesture close, a scrim press does not. required: neither closes and a modal drawer is announced as an alert dialog, so give its content a way out. A non-modal drawer has no scrim, so form and info behave the same.",
      default: "'info'",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Internal padding of the drawer content using the spacing scale, matching Dialog. When omitted, uses the theme default for drawers: --spacing-4 (16 dp) unless the theme sets padding on drawer. Pass 0 for a full-bleed content area. A lone Section child escapes the padding, bleed children such as Table and Divider compensate against it, and a Layout picks it up for its regions. The content area's block-end edge adds the home-indicator safe area on top in every mode.",
    },
    {
      name: "onDismissed",
      type: "() => void",
      description: "Called once the drawer has fully left the screen (its window is gone), whatever closed it: a swipe, Close, the scrim, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface.",
    },
  ],
  examples: [
    {
      label: "Basic",
      code: `
import {Button, Drawer, DrawerHeader, Text, VStack} from '@astryxdesign/react-native';

<>
  <Button
    label="Open drawer"
    variant="secondary"
    onClick={handleClick}
  />
  <Drawer
    isOpen={false}
    label="Details"
    onOpenChange={setIsOpen}
  >
    <VStack gap={3}>
      <DrawerHeader title="Details" onOpenChange={close} />
      <VStack gap={1}>
        <Text>Order 1042</Text>
        <Text type="supporting" color="secondary">
          Shipped · 3 items
        </Text>
        <Text type="supporting" color="secondary">
          $184.00
        </Text>
      </VStack>
    </VStack>
  </Drawer>
</>
`,
    },
    {
      label: "Modal or non-modal (hasScrim)",
      code: `
import {Button, Drawer, DrawerHeader, Text, VStack} from '@astryxdesign/react-native';

<>
  <Button
    label="Open panel"
    variant="secondary"
    onClick={handleClick}
  />
  <Drawer
    hasScrim={false}
    label="Details"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <VStack gap={3}>
      <DrawerHeader title="Details" onOpenChange={close} />
      <VStack gap={1}>
        <Text>Order 1042</Text>
        <Text type="supporting" color="secondary">
          Shipped · 3 items
        </Text>
        <Text type="supporting" color="secondary">
          $184.00
        </Text>
      </VStack>
    </VStack>
  </Drawer>
</>
`,
    },
    {
      label: "Edit form with footer actions",
      code: `
import {Button, Drawer, DrawerHeader, HStack, TextInput, VStack} from '@astryxdesign/react-native';

<>
  <Button
    label="Edit host"
    variant="secondary"
    onClick={handleClick}
  />
  <Drawer
    purpose="form"
    label="Edit host"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <VStack gap={3}>
      <DrawerHeader title="Edit host" onOpenChange={close} />
      <TextInput
        label="Host name"
        value="build-04.example.com"
        onChange={setValue}
      />
      <HStack gap={2} hAlign="end">
        <Button
          label="Cancel"
          variant="secondary"
          onClick={close}
        />
        <Button label="Save" variant="primary" onClick={close} />
      </HStack>
    </VStack>
  </Drawer>
</>
`,
    },
    {
      label: "Slide in from the start edge",
      code: `
import {Button, Drawer, DrawerHeader, VStack} from '@astryxdesign/react-native';

<>
  <Button
    label="Open navigation"
    variant="secondary"
    onClick={handleClick}
  />
  <Drawer
    side="start"
    label="Navigation"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <VStack gap={2}>
      <DrawerHeader title="Navigation" onOpenChange={close} />
      <Button label="Inbox" variant="ghost" onClick={close} />
      <Button label="Archive" variant="ghost" onClick={close} />
    </VStack>
  </Drawer>
</>
`,
    },
  ],
};
