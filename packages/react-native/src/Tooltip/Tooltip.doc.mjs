// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A short hint anchored to a trigger.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- On a phone a tooltip opens only for a pointer (iPad trackpad, mouse) or keyboard focus (HIG › Offering help): a touch never opens it — not a hold, and not a tap under touchTrigger \"auto\" — so the trigger keeps its own tap and hold, and touch and screen-reader users get the words as the trigger’s accessibility hint. touchTrigger \"always\" still opens it on a tap, for a trigger whose only job is the tooltip. Core’s auto opens on a tap when the trigger has no action of its own; here it does not.\n- Any open tooltip holds the LayerProvider’s dismiss shield: a touch outside closes it and reaches nothing beneath (so a shown tooltip is modal to touch, unlike a web tooltip). A parent that keeps isOpen true after that touch keeps the tooltip, but the shield lets go until it closes and reopens.\n- React Native has no describedby relation and the wrapper does not clone its child, so text words reach screen readers as the hint only of the library press controls that read them from context (Button, IconButton, ToggleButton); any other trigger, or content that is not text, gets them as a separate VisuallyHidden element right after it. Whether VoiceOver/TalkBack read the hint was not heard on a device.\n- The position is measured when the tooltip opens, when the trigger’s own layout changes and every 120 ms while it shows, so it follows a trigger that an ancestor scrolls (up to that delay); while the trigger is outside its layer (scrolled off the window) nothing is drawn and no touch is held.\n- Without a LayerProvider the surface draws in place beside the trigger: no flip, no clamp, and an ancestor that clips its overflow clips it.\n- focusTrigger \"auto\" shows on every focus, as \"always\" does: React Native reports no keyboard-only (focus-visible) distinction.\n- Not offered here: `InfoTip` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Set touchTrigger to always when the trigger is a button whose only job is revealing the tooltip: here a touch opens a tooltip only with always (auto and none open on a pointer and focus only).",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "content",
      type: "React.ReactNode",
      description: "content.",
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "Position relative to the trigger. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors).",
      default: "'above'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "Logical: start/end resolve against the popover's own inherited direction (RTL mirrors).",
      default: "'center'",
    },
    {
      name: "delay",
      type: "number",
      description: "delay.",
      default: "200",
    },
    {
      name: "hideDelay",
      type: "number",
      description: "hideDelay.",
      default: "0",
    },
    {
      name: "focusTrigger",
      type: "'auto' | 'always' | 'none' /** @deprecated Use `'none'`. `astryx upgrade` rewrites it. */ | 'never'",
      description: "focusTrigger.",
      default: "'auto'",
    },
    {
      name: "touchTrigger",
      type: "'auto' | 'always' | 'none' /** @deprecated Use `'always'`. `astryx upgrade` rewrites it. */ | 'tap'",
      description: "auto opens nothing on touch here (a phone tooltip is for a pointer and keyboard focus; its words are the trigger’s accessibility hint), so a tap stays the trigger’s. The deprecated tap does the same as always; astryx upgrade rewrites it.",
      default: "'auto'",
    },
    {
      name: "isEnabled",
      type: "boolean",
      description: "isEnabled.",
      default: "true",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
    },
    {
      name: "isDefaultOpen",
      type: "boolean",
      description: "isDefaultOpen.",
    },
    {
      name: "isOpen",
      type: "boolean",
      description: "Held closed, focus that would open it calls onOpenChange(true) and shows nothing; held open, a dismissal calls onOpenChange(false) and it stays.",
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
  touchTrigger="always"
  content="Shipping is free over $50"
>
  <SampleTrigger label="Why free shipping?" />
</Tooltip>
`,
    },
  ],
};
