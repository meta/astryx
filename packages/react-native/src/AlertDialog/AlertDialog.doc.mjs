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
    description: "AlertDialog asks the user to confirm a destructive or irreversible action before it happens. Use it for things like deleting content, revoking access, or discarding unsaved changes.\n\nOn the web, core follows the WAI-ARIA alert dialog pattern: focus moves into the dialog on open and back to the trigger on close, and pressing outside does not dismiss it. The Accessibility & platform notes below say what this library does on iOS and Android.\n\nAlertDialog passes its requested width through to Dialog, which clamps the surface to the container and dynamic viewport with token gutters. Generic Dialog footers should wrap, but Dialog does not own action semantics or order; consumer composition controls that. AlertDialog owns its confirmation semantics: above 640 dp, actions render horizontally and may move onto another row; at 640 dp and below, the destructive action appears above Cancel and both buttons fill the footer width. Button labels retain their standard single-line behavior. The breakpoint follows available width, not the input device. The body scrolls when block space is constrained.\n\nIn core the two actions are tracked as one group, the way iOS tracks the actions of an alert: the highlight follows the finger from one action to the other and the release runs the action under it. Here each button tracks its own press (see the gaps).\n\nUnder a finger, on a phone or tablet, the alert also appears and leaves the way an iOS alert does: it scales down slightly into place while it and the dimming fade in, on the entrance timing of the theme, and it fades out with the dimming when it closes, on the exit timing of the theme. While it appears a touch does nothing (keys and assistive technology still act). While it leaves nothing reaches it: a touch, a press, a key or an assistive-technology activation does nothing, and a toast it raised stays live. With reduced motion it only cross-fades.\n\nFor cases where you want to show an alert without managing open state, use the `useImperativeAlertDialog` hook: call `alert.show(options)` and render `alert.element` in your tree.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Core tracks the two actions as one pointer group (the highlight follows the finger between them and the release runs the action under it); here each button tracks its own press.\n- Cancel takes initial focus by a screen-reader focus event sent after the modal opens (useAccessibilityFocus); whether it lands after the system Modal moves focus itself is not measured on a device. The inline form moves no focus.\n- The dialog is not named or described by its title and description (no aria-labelledby/-describedby in React Native); both are read as elements.",
    bestPractices: [
      {
        guidance: true,
        description: "Make the action button label specific: \"Delete project\" is better than \"OK\" or \"Confirm\".",
      },
      {
        guidance: true,
        description: "Describe what will happen in the description so the user knows the consequences before confirming.",
      },
      {
        guidance: true,
        description: "Keep the cancel button as the least-destructive focus target. On narrow screens the destructive action is visually and structurally above Cancel, but Cancel still receives initial focus.",
      },
      {
        guidance: true,
        description: "Use concise, specific action labels. Above 640 dp, complete buttons may move onto another row; at 640 dp and below, the destructive action appears above Cancel and both buttons fill the footer width.",
      },
      {
        guidance: false,
        description: "Use AlertDialog for non-destructive actions; use a standard Dialog instead.",
      },
      {
        guidance: false,
        description: "Rely on color alone to signal danger; the action label itself should say what will happen.",
      },
      {
        guidance: false,
        description: "Close the dialog from onAction before the work finishes; hold it open with isActionLoading and call onOpenChange(false) when the action settles.",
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
      description: "Visibility change callback.",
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
      description: "Action button label.",
      required: true,
    },
    {
      name: "onAction",
      type: "() => void",
      description: "Called when action button is pressed. Does NOT auto-close.",
      required: true,
    },
    {
      name: "cancelLabel",
      type: "string",
      description: "Cancel button label.",
      default: "'Cancel'",
    },
    {
      name: "actionVariant",
      type: "'primary' | 'secondary' | 'ghost' | 'destructive'",
      description: "Action button variant.",
      default: "'destructive'",
    },
    {
      name: "isActionLoading",
      type: "boolean",
      description: "Shows loading spinner on the action button.",
    },
    {
      name: "isInline",
      type: "boolean",
      description: "Renders alert dialog content inline without modal behavior. For documentation previews and showcases only. Not being a modal, the inline content is announced as a group, not as an alert dialog.",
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
