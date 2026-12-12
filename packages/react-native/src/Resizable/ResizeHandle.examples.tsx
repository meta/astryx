// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {SampleFrame} from '../Layout/internal/samples';
import {SplitSample} from './internal/SplitSample';
import type {ResizeHandleProps} from './ResizeHandle';
import {RESIZE_HANDLE_CONTRACT} from './ResizeHandle.contract';

export const examples = defineExamples<ResizeHandleProps>({
  name: 'ResizeHandle',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'resizable is a hand-reduced ResizableProps record (dp sizes, bounds, collapse, snaps and the drag callbacks); the library’s useResizable takes dp numbers only: percent sizes, shrinkOrder cascades and autoSaveId persistence are not offered',
    },
    {
      kind: 'missing',
      text: 'core’s overlay position mode is not offered (not in the documented props); the handle always sits in the flex row or column',
    },
    {
      kind: 'missing',
      text: 'there is no double-press to collapse; a collapsible region collapses by dragging below its threshold or with the screen-reader activate action',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['direction', 'pillPlacement'],
  examples: [
    {
      id: 'default',
      title: 'Resizable side pane',
      props: {
        ...seed<ResizeHandleProps>('ResizeHandle', RESIZE_HANDLE_CONTRACT),
        hasDivider: true,
      },
      source: [
        '<>',
        '  <Section',
        '    variant="muted"',
        '    padding={2}',
        '  >',
        '    <Text>140 dp</Text>',
        '  </Section>',
        '  <ResizeHandle',
        '    hasDivider',
        '    direction="horizontal"',
        '    resizable={{',
        '      _direction: "horizontal",',
        '      _size: 140,',
        '      _minSizePx: 60,',
        '      _maxSizePx: 260,',
        '      _isCollapsed: false,',
        '      _collapsible: false,',
        '      _collapsedSize: 40,',
        '      _snaps: [],',
        '      _onResizeStart: () => …,',
        '      _onResizeMove: () => …,',
        '      _onResizeEnd: () => …,',
        '      _onResizeCancel: () => …,',
        '      _onCollapse: () => …,',
        '      _onExpand: () => …,',
        '    }}',
        '  />',
        '  <Section',
        '    padding={2}',
        '  >',
        '    <Text>Content</Text>',
        '  </Section>',
        '</>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <SplitSample handle={props} />
        </SampleFrame>
      ),
    },
    {
      id: 'end-pane',
      title: 'Pane on the end side (reversed drag)',
      props: {
        isReversed: true,
        hasDivider: true,
        label: 'Resize details panel',
      },
      source: [
        '<>',
        '  <Section',
        '    padding={2}',
        '  >',
        '    <Text>Content</Text>',
        '  </Section>',
        '  <ResizeHandle',
        '    isReversed',
        '    hasDivider',
        '    label="Resize details panel"',
        '    direction="horizontal"',
        '    resizable={{',
        '      _direction: "horizontal",',
        '      _size: 140,',
        '      _minSizePx: 60,',
        '      _maxSizePx: 260,',
        '      _isCollapsed: false,',
        '      _collapsible: false,',
        '      _collapsedSize: 40,',
        '      _snaps: [],',
        '      _onResizeStart: () => …,',
        '      _onResizeMove: () => …,',
        '      _onResizeEnd: () => …,',
        '      _onResizeCancel: () => …,',
        '      _onCollapse: () => …,',
        '      _onExpand: () => …,',
        '    }}',
        '  />',
        '  <Section',
        '    variant="muted"',
        '    padding={2}',
        '  >',
        '    <Text>140 dp</Text>',
        '  </Section>',
        '</>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <SplitSample handle={props} />
        </SampleFrame>
      ),
    },
    {
      id: 'collapsible',
      title: 'Collapsible pane with snap points',
      description:
        'Dragging below 40 dp collapses the pane; it snaps to 120 and 200 dp.',
      props: {hasDivider: true},
      source: [
        '<>',
        '  <Section',
        '    variant="muted"',
        '    padding={2}',
        '  >',
        '    <Text>140 dp</Text>',
        '  </Section>',
        '  <ResizeHandle',
        '    hasDivider',
        '    direction="horizontal"',
        '    resizable={{',
        '      _direction: "horizontal",',
        '      _size: 140,',
        '      _minSizePx: 60,',
        '      _maxSizePx: 260,',
        '      _isCollapsed: false,',
        '      _collapsible: true,',
        '      _collapsedSize: 40,',
        '      _snaps: [120, 200],',
        '      _onResizeStart: () => …,',
        '      _onResizeMove: () => …,',
        '      _onResizeEnd: () => …,',
        '      _onResizeCancel: () => …,',
        '      _onCollapse: () => …,',
        '      _onExpand: () => …,',
        '    }}',
        '  />',
        '  <Section',
        '    padding={2}',
        '  >',
        '    <Text>Content</Text>',
        '  </Section>',
        '</>',
      ].join('\n'),
      render: props => (
        <SampleFrame>
          <SplitSample
            handle={props}
            region={{collapsible: true, collapsedSize: 40, snaps: [120, 200]}}
          />
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {id: 'no-divider', label: 'No divider', props: {hasDivider: false}},
    {
      id: 'pill-hidden-at-rest',
      label: 'Pill hidden at rest',
      props: {isAlwaysVisible: false},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    // Edge cases.
    {
      id: 'bare',
      label: 'No divider, pill hidden at rest',
      props: {hasDivider: false, isAlwaysVisible: false},
    },
    {
      id: 'disabled-no-divider',
      label: 'Disabled, no divider',
      props: {isDisabled: true, hasDivider: false},
    },
    {
      id: 'disabled-hidden-pill',
      label: 'Disabled, pill hidden at rest',
      props: {isDisabled: true, isAlwaysVisible: false},
    },
    {
      id: 'vertical-reversed',
      label: 'Vertical, reversed',
      props: {direction: 'vertical', isReversed: true},
    },
    {
      id: 'long-label',
      label: 'Long accessibility label',
      props: {
        label:
          'Resize the conversation list and the message preview beside it; drag or use the adjust actions',
      },
    },
    {
      id: 'custom-content',
      label: 'Custom handle content',
      props: {children: <Icon icon="moreHorizontal" size="sm" />},
    },
    {
      id: 'at-minimum',
      label: 'Pane at its minimum size',
      render: props => (
        <SampleFrame>
          <SplitSample handle={props} region={{defaultSize: 60}} />
        </SampleFrame>
      ),
    },
    {
      id: 'at-maximum',
      label: 'Pane at its maximum size',
      render: props => (
        <SampleFrame>
          <SplitSample handle={props} region={{defaultSize: 260}} />
        </SampleFrame>
      ),
    },
    {
      id: 'fixed-size',
      label: 'Minimum equals maximum',
      render: props => (
        <SampleFrame>
          <SplitSample
            handle={props}
            region={{defaultSize: 140, minSize: 140, maxSize: 140}}
          />
        </SampleFrame>
      ),
    },
    {
      id: 'vertical-collapsible',
      label: 'Vertical, collapsible',
      props: {direction: 'vertical'},
      render: props => (
        <SampleFrame>
          <SplitSample
            handle={props}
            region={{collapsible: true, collapsedSize: 40, snaps: [120, 200]}}
          />
        </SampleFrame>
      ),
    },
  ],
});
