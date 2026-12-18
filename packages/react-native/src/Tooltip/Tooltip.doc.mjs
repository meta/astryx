// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Tooltip",
  displayName: "Tooltip",
  import: "@astryxdesign/react-native",
  group: "Tooltip",
  category: "Overlay",
  keywords: [
    "tooltip",
    "hint",
    "infotip",
    "title",
    "hover",
    "flyout",
    "balloon",
    "helpertext",
  ],
  usage: {
    description: "A short text hint that appears for a resting pointer or keyboard focus, anchored to a trigger element; on touch its words are the trigger’s accessibility hint. Use it to describe icon-only buttons, show the full text of truncated labels, or provide supplementary context without cluttering the UI.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- On a phone a tooltip opens only for a pointer (iPad trackpad, mouse) or keyboard focus (HIG › Offering help): a touch never opens it — not a hold, and not a tap under touchTrigger \"auto\" — so the trigger keeps its own tap and hold, and touch and screen-reader users get the words as the trigger’s accessibility hint. touchTrigger \"tap\" still opens it on a tap, for a trigger whose only job is the tooltip. Core’s auto opens on a tap when the trigger has no action of its own; here it does not.\n- Any open tooltip holds the LayerProvider’s dismiss shield: a touch outside closes it and reaches nothing beneath (so a shown tooltip is modal to touch, unlike a web tooltip). A parent that keeps isOpen true after that touch keeps the tooltip, but the shield lets go until it closes and reopens.\n- React Native has no describedby relation and the wrapper does not clone its child, so text words reach screen readers as the hint only of the library press controls that read them from context (Button, IconButton, ToggleButton); any other trigger, or content that is not text, gets them as a separate VisuallyHidden element right after it. Whether VoiceOver/TalkBack read the hint was not heard on a device.\n- The position is measured when the tooltip opens, when the trigger’s own layout changes and every 120 ms while it shows, so it follows a trigger that an ancestor scrolls (up to that delay); while the trigger is outside its layer (scrolled off the window) nothing is drawn and no touch is held.\n- Without a LayerProvider the surface draws in place beside the trigger: no flip, no clamp, and an ancestor that clips its overflow clips it.\n- focusTrigger \"auto\" shows on every focus, as \"always\" does: React Native reports no keyboard-only (focus-visible) distinction.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep tooltip content concise: aim for under 140 characters of plain text.",
      },
      {
        guidance: true,
        description: "Add a tooltip to icon-only buttons and controls that lack a visible label.",
      },
      {
        guidance: true,
        description: "Set touchTrigger to tap when the trigger is a button whose only job is revealing the tooltip: here a touch opens a tooltip only with tap (auto and none open on a pointer and focus only). For an info icon, use InfoTip, which also pins its help on a press.",
      },
      {
        guidance: false,
        description: "Place interactive elements like links or buttons inside a tooltip; use HoverCard or Popover instead.",
      },
      {
        guidance: false,
        description: "Use tooltips for essential information that users must see to complete a task.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Trigger element(s) that activate the tooltip.",
    },
    {
      name: "content",
      type: "React.ReactNode",
      description: "Tooltip content, typically short text.",
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "Position relative to the anchor element. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors).",
      default: "'above'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "Alignment along the placement axis. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors).",
      default: "'center'",
    },
    {
      name: "delay",
      type: "number",
      description: "Show delay in milliseconds.",
      default: "200",
    },
    {
      name: "hideDelay",
      type: "number",
      description: "Hide delay in milliseconds.",
      default: "0",
    },
    {
      name: "focusTrigger",
      type: "'auto' | 'always' | 'never'",
      description: "Controls when focus events trigger the tooltip.",
      default: "'auto'",
    },
    {
      name: "touchTrigger",
      type: "'auto' | 'tap' | 'none'",
      description: "What a tap does. auto opens nothing on touch here (a phone tooltip is for a pointer and keyboard focus; its words are the trigger’s accessibility hint), so a tap stays the trigger’s. tap always opens, for a button whose only job is to reveal the tooltip; for an info icon, use InfoTip. none never opens on touch.",
      default: "'auto'",
    },
    {
      name: "isEnabled",
      type: "boolean",
      description: "Enables or disables the tooltip triggers.",
      default: "true",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback fired when tooltip visibility changes. Called with true when shown and false when hidden.",
    },
    {
      name: "isDefaultOpen",
      type: "boolean",
      description: "Whether the tooltip should be shown on mount. Still dismissible.",
    },
    {
      name: "isOpen",
      type: "boolean",
      description: "Controlled open state for the tooltip. Held closed, focus that would open it calls onOpenChange(true) and shows nothing; held open, a dismissal calls onOpenChange(false) and it stays.",
    },
  ],
  examples: [
    {
      label: "Point at or focus the trigger",
      code: `
import {Tooltip} from '@astryxdesign/react-native';

// SampleTrigger is a plain pressable the doc site uses as the trigger, not a library component.
<Tooltip
  content="Helpful tooltip text"
  isOpen={false}
  onOpenChange={setIsOpen}
>
  <SampleTrigger label="Point at me" />
</Tooltip>
`,
    },
    {
      label: "Placement and alignment",
      code: `
import {HStack, Tooltip} from '@astryxdesign/react-native';

// SampleTrigger is a plain pressable the doc site uses as the trigger, not a library component.
<>
  <HStack
    hAlign="start"
  >
    <Tooltip
      isDefaultOpen
      content="Above, start"
      placement="above"
      alignment="start"
    >
      <SampleTrigger label="Above" testID="tooltip-above" />
    </Tooltip>
  </HStack>
  <HStack
    hAlign="start"
  >
    <Tooltip
      isDefaultOpen
      content="End, end"
      placement="end"
      alignment="end"
    >
      <SampleTrigger label="End" testID="tooltip-end" />
    </Tooltip>
  </HStack>
  <HStack
    hAlign="end"
  >
    <Tooltip isDefaultOpen content="Start" placement="start">
      <SampleTrigger label="Start" testID="tooltip-start" />
    </Tooltip>
  </HStack>
  <HStack
    hAlign="center"
  >
    <Tooltip isDefaultOpen content="Below" placement="below">
      <SampleTrigger label="Below" testID="tooltip-below" />
    </Tooltip>
  </HStack>
</>
`,
    },
    {
      label: "A trigger whose only job is the tooltip",
      code: `
import {Tooltip} from '@astryxdesign/react-native';

// SampleTrigger is a plain pressable the doc site uses as the trigger, not a library component.
<Tooltip
  touchTrigger="tap"
  content="Shipping is free over $50"
>
  <SampleTrigger label="Why free shipping?" />
</Tooltip>
`,
    },
  ],
};
