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
    description: "A side panel that floats above page content for inspectors and detail views: the \"press a table row, see its details\" pattern. Android back and the VoiceOver escape gesture close the drawer (unless purpose is required) and focus returns to the element that opened it. The entry and exit slide becomes a fade under the system’s Reduce Motion setting. Stacking contract: sibling drawers stack last-opened on top, Android back closes only the topmost, and closing peels innermost-first; render them as siblings, never nested.\n\nDrawer renders no close button of its own, so give every drawer a visible way to close, especially a non-modal one, which has no scrim to press.\n\nTheming: the panel is the single stable target (astryx-drawer).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Screen-reader focus is not moved into the drawer or returned to its opener by the library (the shared focus helpers are not wired: the drawer holds no ref to its opener and its content is the caller’s); the system Modal does that for a modal drawer (not measured), and a non-modal drawer in the layer gets no focus move.\n- No element is focused on open (core’s data-autofocus has no React Native equivalent).",
    bestPractices: [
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
        description: "Nest a Drawer inside another Drawer; render drawers as siblings; the last-opened stacks on top and Android back closes it first.",
      },
    ],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "isOpen.",
      required: true,
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Android back, the VoiceOver escape gesture and a scrim press call it with false as purpose allows; a DrawerHeader given the same callback calls it from its close button. With sibling drawers open, Android back only closes the last-opened one.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Compose your own header/body/footer; Children stay mounted during the exit animation; keep the last-selected item rendered instead of nulling content on close.",
      required: true,
    },
    {
      name: "side",
      type: "'start' | 'end'",
      description: "side.",
      default: "'end'",
    },
    {
      name: "experimental",
      type: "{isFullWidthOnMobile?: boolean}",
      description: "Experimental options: anything in this object may change or go away in a patch release, and omitting it keeps the stable behavior.",
    },
    {
      name: "hasScrim",
      type: "boolean",
      description: "true makes the drawer modal behind its scrim (pressing the scrim closes it unless purpose prevents it); false leaves the screen behind interactive.",
      default: "true",
    },
    {
      name: "purpose",
      type: "'required' | 'form' | 'info'",
      description: "info: Android back, the VoiceOver escape gesture and a scrim press close. form: back and the escape gesture close, a scrim press does not. required: neither closes and a modal drawer is announced as an alert dialog, so give its content a way out.",
      default: "'info'",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "padding.",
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
