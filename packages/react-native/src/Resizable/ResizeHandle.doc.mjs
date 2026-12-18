// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ResizeHandle",
  displayName: "Resize Handle",
  import: "@astryxdesign/react-native",
  group: "Resizable",
  category: "Layout",
  usage: {
    description: "Pill-grip design: fully opaque during drag; isAlwaysVisible shows the grip at rest, which touch screens need.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- resizable is a hand-reduced ResizableProps record (dp sizes, bounds, collapse, snaps and the drag callbacks); the library’s useResizable takes dp numbers only: percent sizes, shrinkOrder cascades and autoSaveId persistence are not offered\n- core’s overlay position mode is not offered (not in the documented props); the handle always sits in the flex row or column\n- there is no double-press to collapse; a collapsible region collapses by dragging below its threshold or with the screen-reader activate action",
  },
  props: [
    {
      name: "direction",
      type: "'horizontal' | 'vertical'",
      description: "Layout direction: determines the grip’s orientation and the drag axis.",
      default: "'horizontal'",
    },
    {
      name: "isReversed",
      type: "boolean",
      description: "isReversed.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "hasDivider",
      type: "boolean",
      description: "hasDivider.",
      default: "false",
    },
    {
      name: "isAlwaysVisible",
      type: "boolean",
      description: "Show the pill grip at rest instead of only while it is pressed or focused, or while a screen reader runs.",
      default: "true",
    },
    {
      name: "pillPlacement",
      type: "'start' | 'end' | 'center' | 'auto'",
      description: "pillPlacement.",
      default: "'auto'",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      default: "'Resize handle'",
    },
    {
      name: "resizable",
      type: "ResizableProps",
      description: "resizable.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "backGesture",
      type: "'always' | 'atLeadingEdge' | 'never'",
      description: "When the back gesture may begin on a drag that starts on the handle. Unset: a horizontal handle keeps its drags along its axis, also at the screen edge. 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture; 'never' keeps both directions. The handle keeps the screen edge unset and under 'never' (a handle at the edge stays draggable); 'always' and 'atLeadingEdge' hand it over with the back direction. A vertical handle is unaffected.",
    },
  ],
  examples: [
    {
      label: "Resizable side pane",
      code: `
import {ResizeHandle, Section, Text} from '@astryxdesign/react-native';

<>
  <Section
    variant="muted"
    padding={2}
  >
    <Text>140 dp</Text>
  </Section>
  <ResizeHandle
    hasDivider
    direction="horizontal"
    resizable={{
      _direction: "horizontal",
      _size: 140,
      _minSizePx: 60,
      _maxSizePx: 260,
      _isCollapsed: false,
      _collapsible: false,
      _collapsedSize: 40,
      _snaps: [],
      _onResizeStart,
      _onResizeMove,
      _onResizeEnd,
      _onResizeCancel,
      _onCollapse,
      _onExpand,
    }}
  />
  <Section
    padding={2}
  >
    <Text>Content</Text>
  </Section>
</>
`,
    },
    {
      label: "Pane on the end side (reversed drag)",
      code: `
import {ResizeHandle, Section, Text} from '@astryxdesign/react-native';

<>
  <Section
    padding={2}
  >
    <Text>Content</Text>
  </Section>
  <ResizeHandle
    isReversed
    hasDivider
    label="Resize details panel"
    direction="horizontal"
    resizable={{
      _direction: "horizontal",
      _size: 140,
      _minSizePx: 60,
      _maxSizePx: 260,
      _isCollapsed: false,
      _collapsible: false,
      _collapsedSize: 40,
      _snaps: [],
      _onResizeStart,
      _onResizeMove,
      _onResizeEnd,
      _onResizeCancel,
      _onCollapse,
      _onExpand,
    }}
  />
  <Section
    variant="muted"
    padding={2}
  >
    <Text>140 dp</Text>
  </Section>
</>
`,
    },
    {
      label: "Collapsible pane with snap points",
      code: `
import {ResizeHandle, Section, Text} from '@astryxdesign/react-native';

<>
  <Section
    variant="muted"
    padding={2}
  >
    <Text>140 dp</Text>
  </Section>
  <ResizeHandle
    hasDivider
    direction="horizontal"
    resizable={{
      _direction: "horizontal",
      _size: 140,
      _minSizePx: 60,
      _maxSizePx: 260,
      _isCollapsed: false,
      _collapsible: true,
      _collapsedSize: 40,
      _snaps: [120, 200],
      _onResizeStart,
      _onResizeMove,
      _onResizeEnd,
      _onResizeCancel,
      _onCollapse,
      _onExpand,
    }}
  />
  <Section
    padding={2}
  >
    <Text>Content</Text>
  </Section>
</>
`,
    },
  ],
};
