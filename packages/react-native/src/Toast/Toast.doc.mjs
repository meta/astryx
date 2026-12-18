// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Toast",
  displayName: "Toast",
  import: "@astryxdesign/react-native",
  group: "Toast",
  category: "Overlay",
  keywords: [
    "toast",
    "notification",
    "snackbar",
    "alert",
    "message",
    "feedback",
    "status",
  ],
  usage: {
    description: "Toast shows a brief, non-blocking notification to confirm an action or present temporary information. Use it for scenarios where the user needs feedback but not a decision, such as saving, deleting, or changing a status.\n\nFor production use, prefer the `useToast()` hook; it handles positioning, stacking, auto-dismiss, and deduplication via `ToastViewport`. Toasts stay within viewport and safe-area gutters, wrap long message content, and enter, exit, or swipe-dismiss toward their configured top or bottom edge. The vertical swipe uses the same spatial model as placement motion: top Toasts leave upward and bottom Toasts leave downward. Swipe waits for dominant edge-directed intent before cancelling native touch movement and reports the existing manual dismissal reason. Set `isAutoHide: false` explicitly when an action or message must remain available. The `Toast` component renders the visual toast element inline and is useful for previews, documentation, and static showcases where the viewport lifecycle is not needed.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Swipe-to-dismiss is drawn by this library (responder handlers + Animated): its feel, the dp thresholds (core’s px numbers) and the native-driver motion are unverified on a device. The sideways swipe is this library’s addition; core swipes only toward the region’s edge. A screen reader dismisses with the dismiss button.\n- renderContent is web-only (a render function returning web UI), so a custom card layout is not offered.\n- Placements follow the LayerProvider’s toast config (position, maxVisible, inset in dp); the provider-level inset (numbers or CSS lengths) is not offered, so a bar floating over an edge is declared in toast.inset.\n- Auto-hide pauses while a finger is on the card, not on hover or focus (core does both) and not while a screen reader is reading the toast (core leaves timed content to WCAG 2.2.1; set isAutoHide={false} when a message must stay).\n\nNative additions: swipe to dismiss.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep messages short: only a few words that tell the user what happened, like \"Changes saved\" or \"Message sent\".",
      },
      {
        guidance: true,
        description: "Add a short undo action in the endContent slot for reversible operations. Set isAutoHide to false when the action must remain available.",
      },
      {
        guidance: true,
        description: "Use uniqueID to deduplicate toasts that fire from repeated actions, like pressing a save button multiple times.",
      },
      {
        guidance: true,
        description: "Use error type for failures that need attention but not immediate action; it persists until dismissed so the user won't miss it.",
      },
      {
        guidance: false,
        description: "Don't use a toast for critical errors that block the user. Use Banner for persistent, in-context messaging that requires acknowledgment.",
      },
      {
        guidance: false,
        description: "Don't put long or multi-line content in a toast; it disappears after 5 seconds and the user may not finish reading.",
      },
      {
        guidance: false,
        description: "Don't show form validation errors as toasts. Use inline field validation so the user can see exactly which field needs fixing.",
      },
    ],
  },
  props: [
    {
      name: "body",
      type: "React.ReactNode",
      description: "Primary message content.",
      required: true,
    },
    {
      name: "type",
      type: "'info' | 'error'",
      description: "Toast type controlling background color. Error toasts persist until dismissed.",
      default: "'info'",
    },
    {
      name: "isAutoHide",
      type: "boolean",
      description: "Whether the toast auto-dismisses. Defaults to true for info, false for error.",
    },
    {
      name: "autoHideDuration",
      type: "number",
      description: "Duration in ms before auto-dismiss. Timed content must satisfy WCAG 2.2.1.",
      default: "5000",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content rendered at the trailing end (e.g. Undo button, link). Keep action labels short.",
    },
    {
      name: "uniqueID",
      type: "string",
      description: "Unique identifier for deduplication.",
    },
    {
      name: "collisionBehavior",
      type: "'overwrite' | 'ignore'",
      description: "Behavior when a toast with matching uniqueID already exists.",
      default: "'overwrite'",
    },
    {
      name: "onHide",
      type: "(reason: 'auto' | 'manual') => void",
      description: "Callback fired when the toast is removed.",
    },
    {
      name: "onDismiss",
      type: "(reason: 'auto' | 'manual') => void",
      description: "Callback fired when the toast is dismissed.",
      required: true,
    },
    {
      name: "backGesture",
      type: "'always' | 'atLeadingEdge' | 'never'",
      description: "When the back gesture may begin on a drag that starts on the toast. Unset: the toast keeps the drags toward the edge it dismisses to (the content-wide back swipe yields). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture; 'never' keeps that direction too. Under every value the leading screen-edge strip still goes back on iOS.",
    },
  ],
  examples: [
    {
      label: "Changes saved",
      code: `
import {Button, LayerProvider, Toast} from '@astryxdesign/react-native';

<>
  <Button
    label="Show again"
    variant="secondary"
    size="sm"
    onClick={handleClick}
  />
  <LayerProvider>
    <Toast body="Changes saved" onDismiss={noop} />
  </LayerProvider>
</>
`,
    },
    {
      label: "With an undo action",
      code: `
import {Button, LayerProvider, Toast} from '@astryxdesign/react-native';

<>
  <Button
    label="Show again"
    variant="secondary"
    size="sm"
    onClick={handleClick}
  />
  <LayerProvider>
    <Toast
      body="Message archived"
      isAutoHide={false}
      endContent={<Button label="Undo" variant="ghost" size="sm" />}
      onDismiss={noop}
    />
  </LayerProvider>
</>
`,
    },
    {
      label: "Swipe to dismiss",
      code: `
import {Button, LayerProvider, Toast} from '@astryxdesign/react-native';

<>
  <Button
    label="Show again"
    variant="secondary"
    size="sm"
    onClick={handleClick}
  />
  <LayerProvider>
    <Toast
      body="Draft saved"
      isAutoHide={false}
      onDismiss={noop}
    />
  </LayerProvider>
</>
`,
    },
    {
      label: "Placements",
      code: `
import {Button, LayerProvider, Toast} from '@astryxdesign/react-native';

<>
  <Button
    label="Show again"
    variant="secondary"
    size="sm"
    onClick={handleClick}
  />
  <Button
    label="Move to bottom centre"
    variant="secondary"
    size="sm"
    onClick={handleClick}
  />
  <LayerProvider
    toast={{position: "bottomEnd"}}
  >
    <Toast
      body="Copied to the clipboard"
      isAutoHide={false}
      onDismiss={noop}
    />
  </LayerProvider>
</>
`,
    },
    {
      label: "Repeated toasts shown once",
      code: `
import {Button, LayerProvider, Toast} from '@astryxdesign/react-native';

<>
  <Button
    label="Show again"
    variant="secondary"
    size="sm"
    onClick={handleClick}
  />
  <LayerProvider>
    <Toast
      body="Syncing…"
      uniqueID="sync"
      isAutoHide={false}
      onDismiss={noop}
    />
    <Toast
      body="Sync complete"
      uniqueID="sync"
      isAutoHide={false}
      onDismiss={noop}
    />
  </LayerProvider>
</>
`,
    },
  ],
};
