// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Dialog",
  displayName: "Dialog",
  import: "@astryxdesign/react-native",
  group: "Dialog",
  category: "Overlay",
  keywords: [
    "dialog",
    "modal",
    "popup",
    "overlay",
    "lightbox",
    "alert",
    "confirm",
    "prompt",
    "backdrop",
    "focus trap",
    "imperative",
  ],
  usage: {
    description: "Dialog displays a modal overlay that blocks interaction with the page until the user responds. Use it for delete confirmations, edit forms, terms acceptance, or any decision that should not be skipped.\n\nFor cases where you want to show a dialog without managing open state, use the `useImperativeDialog` hook: call `dialog.show(content)` and render `dialog.element` in your tree.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Screen-reader focus is not moved or returned by the library: the system Modal moves it into the dialog and back on close (not measured). The shared helpers (useAccessibilityFocus, useAccessibilityFocusReturn) are not wired: the dialog holds no ref to its opener (the app opens it) and its content is the caller’s.\n- The dialog is not named by its header title: React Native has no aria-labelledby, so the surface carries role=\"dialog\" with no label and the title is read as the first element.\n- Reduce Motion: the fade is the system Modal’s own animation, whose duration is not set or measured against core’s 200 ms limit.",
    bestPractices: [
      {
        guidance: true,
        description: "Choose the right purpose: info for dismissable content, form to prevent accidental backdrop dismissal, required when the user must respond.",
      },
      {
        guidance: true,
        description: "Include a clear title in the header so users immediately understand what the dialog is asking.",
      },
      {
        guidance: true,
        description: "Use purpose=\"form\" for dialogs with inputs so the user can't accidentally lose data by pressing the backdrop.",
      },
      {
        guidance: true,
        description: "Keep dialogs focused on a single task; if the content grows beyond what fits, consider a full page instead.",
      },
      {
        guidance: false,
        description: "Use a dialog for simple messages that could be shown inline or as a toast notification.",
      },
      {
        guidance: false,
        description: "Nest dialogs inside other dialogs; restructure the flow into steps within a single dialog instead. The one exception is an AlertDialog that confirms a destructive action: it asks one question, and dismissing it closes only the alert.",
      },
      {
        guidance: false,
        description: "Use the fullscreen variant for simple confirmations; it is meant for complex content like editors or long forms.",
      },
    ],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "Whether the dialog is open.",
      required: true,
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback when dialog visibility changes.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Dialog content.",
      required: true,
    },
    {
      name: "variant",
      type: "'standard' | 'fullscreen'",
      description: "Dialog variant: fullscreen expands to fill the entire viewport.",
      default: "'standard'",
    },
    {
      name: "purpose",
      type: "'required' | 'form' | 'info'",
      description: "Controls dismissal behavior: required disables Android back, the VoiceOver escape gesture and backdrop press; form disables backdrop press after interaction; info allows both.",
      default: "'info'",
    },
    {
      name: "isInline",
      type: "boolean",
      description: "Renders dialog content inline, without the backdrop or modal behavior. For documentation previews and showcases only.",
      default: "false",
    },
    {
      name: "onDismissed",
      type: "() => void",
      description: "Called once the dialog has fully left the screen (its window is gone), whatever closed it: its own actions, the scrim, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface.",
    },
  ],
  examples: [
    {
      label: "Inline preview",
      code: `
import {Button, Dialog, HStack, Heading, Text, VStack} from '@astryxdesign/react-native';

<Dialog
  isOpen
  isInline
  onOpenChange={setIsOpen}
>
  <VStack gap={2}>
    <Heading level={3}>Dialog Title</Heading>
    <Text type="body">
      Are you sure you want to proceed? This action can be undone later from settings.
    </Text>
  </VStack>
  <HStack gap={2} hAlign="end">
    <Button label="Cancel" variant="ghost" />
    <Button label="Confirm" variant="primary" />
  </HStack>
</Dialog>
`,
    },
    {
      label: "Confirm from a trigger",
      code: `
import {Button, Dialog, DialogHeader, HStack, Text} from '@astryxdesign/react-native';

<>
  <Button
    label="Delete file"
    variant="secondary"
    onClick={handleClick}
  />
  <Dialog
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <DialogHeader
      title="Delete file?"
      subtitle="You can restore it from the trash for 30 days."
      onOpenChange={setIsOpen}
    />
    <Text>The file moves to the trash.</Text>
    <HStack gap={2} hAlign="end">
      <Button label="Cancel" variant="ghost" onClick={handleClick} />
      <Button
        label="Delete"
        variant="destructive"
        onClick={handleClick}
      />
    </HStack>
  </Dialog>
</>
`,
    },
    {
      label: "Form purpose",
      code: `
import {Button, Dialog, DialogHeader, HStack, Text} from '@astryxdesign/react-native';

<>
  <Button
    label="Edit profile"
    variant="secondary"
    onClick={handleClick}
  />
  <Dialog
    purpose="form"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <DialogHeader
      title="Edit profile"
      onOpenChange={setIsOpen}
    />
    <Text>Fields go here.</Text>
    <HStack gap={2} hAlign="end">
      <Button label="Save" variant="primary" onClick={handleClick} />
    </HStack>
  </Dialog>
</>
`,
    },
    {
      label: "Required response",
      code: `
import {Button, Dialog, DialogHeader, HStack, Text} from '@astryxdesign/react-native';

<>
  <Button
    label="Review terms"
    variant="secondary"
    onClick={handleClick}
  />
  <Dialog
    purpose="required"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <DialogHeader title="Updated terms" />
    <Text>Accept the updated terms to continue.</Text>
    <HStack gap={2} hAlign="end">
      <Button
        label="Decline"
        variant="ghost"
        onClick={handleClick}
      />
      <Button
        label="Accept"
        variant="primary"
        onClick={handleClick}
      />
    </HStack>
  </Dialog>
</>
`,
    },
    {
      label: "Fullscreen",
      code: `
import {Button, Dialog, DialogHeader, Text} from '@astryxdesign/react-native';

<>
  <Button
    label="Open editor"
    variant="secondary"
    onClick={handleClick}
  />
  <Dialog
    variant="fullscreen"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <DialogHeader title="Editor" onOpenChange={setIsOpen} />
    <Text>Long-form content scrolls inside the surface.</Text>
  </Dialog>
</>
`,
    },
  ],
};
