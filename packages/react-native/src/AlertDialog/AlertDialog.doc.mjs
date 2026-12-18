// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AlertDialog",
  displayName: "Alert Dialog",
  import: "@astryxdesign/react-native",
  group: "Dialog",
  category: "Overlay",
  keywords: [
    "alert",
    "alertdialog",
    "confirm",
    "confirmation",
    "destructive",
    "delete",
    "modal",
    "dialog",
    "imperative",
  ],
  usage: {
    description: "On the web, core follows the WAI-ARIA alert dialog pattern: focus moves into the dialog on open and back to the trigger on close, and pressing outside does not dismiss it. The Accessibility & platform notes below say what this library does on iOS and Android.\n\nThe breakpoint follows available width, not the input device.\n\nIn core the two actions are tracked as one group, the way iOS tracks the actions of an alert: the highlight follows the finger from one action to the other and the release runs the action under it. Here each button tracks its own press (see the gaps).\n\nWhile it leaves nothing reaches it: a touch, a press, a key or an assistive-technology activation does nothing, and a toast it raised stays live.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Core tracks the two actions as one pointer group (the highlight follows the finger between them and the release runs the action under it); here each button tracks its own press.\n- Cancel takes initial focus by a screen-reader focus event sent after the modal opens (useAccessibilityFocus); whether it lands after the system Modal moves focus itself is not measured on a device. The inline form moves no focus.\n- The dialog is not named or described by its title and description (no aria-labelledby/-describedby in React Native); both are read as elements.\n- Not offered here: `useImperativeAlertDialog` (web only).",
    bestPractices: [],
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
      description: "onOpenChange.",
      required: true,
    },
    {
      name: "title",
      type: "string",
      description: "Dialog title, shown as the dialog’s heading.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Consequence description, shown under the title.",
      required: true,
    },
    {
      name: "actionLabel",
      type: "string",
      description: "actionLabel.",
      required: true,
    },
    {
      name: "onAction",
      type: "() => void",
      description: "Called when action button is pressed.",
      required: true,
    },
    {
      name: "cancelLabel",
      type: "string",
      description: "cancelLabel.",
      default: "'Cancel'",
    },
    {
      name: "actionVariant",
      type: "'primary' | 'secondary' | 'ghost' | 'destructive'",
      description: "actionVariant.",
      default: "'destructive'",
    },
    {
      name: "isActionLoading",
      type: "boolean",
      description: "isActionLoading.",
    },
    {
      name: "isInline",
      type: "boolean",
      description: "Not being a modal, the inline content is announced as a group, not as an alert dialog.",
      default: "false",
    },
    {
      name: "onDismissed",
      type: "() => void",
      description: "Called once the alert has fully left the screen (its window is gone), whatever closed it: its action or Cancel, back or escape, or `isOpen` set to false. Not called when it unmounts or while it is hidden (`isHidden`). Use `onDismissed` (not `onOpenChange(false)`) to present the next surface.",
    },
  ],
  examples: [
    {
      label: "Confirm a deletion",
      code: `
import {AlertDialog, Button} from '@astryxdesign/react-native';

<>
  <Button
    label="Delete item"
    variant="destructive"
    onClick={handleClick}
  />
  <AlertDialog
    title="Delete item?"
    description="This action cannot be undone."
    actionLabel="Delete"
    isOpen={false}
    onOpenChange={setIsOpen}
    onAction={handleAction}
  />
</>
`,
    },
  ],
};
