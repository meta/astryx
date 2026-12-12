// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Resizable/Resizable.doc.mjs) with this library's additions (./ResizeHandle.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
// diverges from upstream:
//   backGesture (Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component)
// library additions (core does not document them; offered on iOS and Android): backGesture
// type overrides:
//   resizable (doc type replaced by `ResizableProps`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface ResizableProps {
  _direction?: 'horizontal' | 'vertical';
  /** Current size of the region in dp (0 while collapsed). */
  _size: number;
  _minSizePx: number;
  _maxSizePx: number;
  _isCollapsed?: boolean;
  _collapsible?: boolean;
  _collapsedSize?: number;
  _snaps?: ReadonlyArray<number>;
  _onResizeStart: () => void;
  /** Drag distance in dp since the drag started, along the axis; positive grows the region. */
  _onResizeMove: (arg0: number) => void;
  _onResizeEnd: () => void;
  _onResizeCancel?: () => void;
  /** Collapses a collapsible region (the screen-reader activate action). */
  _onCollapse?: () => void;
  /** Restores the size a collapsible region had before it collapsed. */
  _onExpand?: () => void;
}

/** ResizeHandle core contract: shared by iOS and Android. */
export interface ResizeHandleCoreProps extends AstryxSharedBaseProps {
  /** Layout direction: determines cursor and indicator orientation. */
  direction?: 'horizontal' | 'vertical';
  /** Reverse drag direction. Use when the handle controls a panel on the end/right/bottom side. */
  isReversed?: boolean;
  /** Whether the handle is interactive. */
  isDisabled?: boolean;
  /** Show a full-length 1px divider line through the handle. Use when adjacent panels share the same background. */
  hasDivider?: boolean;
  /** Show the pill grip at rest instead of only on hover. Use when discoverability is important. */
  isAlwaysVisible?: boolean;
  /** Which side of the divider the pill sits on. auto = content side (derived from isReversed), flips when collapsed. start = left/top, end = right/bottom, center = centered on divider. It moves only the pill, which a drag can still take wherever it sits; the grab zone stays centred on the divider. */
  pillPlacement?: 'start' | 'end' | 'center' | 'auto';
  /** Accessible label for the separator. */
  label?: string;
  /** The output of useResizable, or its props: connects handle to panel. Carries the region's axis ('horizontal' | 'vertical'), which must match this handle's direction. */
  resizable: ResizableProps;
  /** Custom handle content. Overrides the default pill + divider. */
  children?: React.ReactNode;
  /** When the back gesture may begin on a drag that starts on the handle. Unset: a horizontal handle keeps its drags along its axis, also at the screen edge. 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture; 'never' keeps both directions. The handle keeps the screen edge unset and under 'never' (a handle at the edge stays draggable); 'always' and 'atLeadingEdge' hand it over with the back direction. A vertical handle is unaffected. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
}

export const RESIZE_HANDLE_CONTRACT: ContractData = {
  name: 'ResizeHandle',
  baseTarget: 'root',
  core: {
    direction: {
      kind: 'enum',
      required: false,
      values: ['horizontal', 'vertical'],
      default: 'horizontal',
    },
    isReversed: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    hasDivider: {kind: 'boolean', required: false, default: false},
    isAlwaysVisible: {kind: 'boolean', required: false, default: true},
    pillPlacement: {
      kind: 'enum',
      required: false,
      values: ['start', 'end', 'center', 'auto'],
      default: 'auto',
    },
    label: {kind: 'string', required: false, default: 'Resize handle'},
    resizable: {kind: 'named', required: true},
    children: {kind: 'content', required: false},
    backGesture: {
      kind: 'enum',
      required: false,
      values: ['always', 'atLeadingEdge', 'never'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle'],
  divergesFromUpstream: ['backGesture'],
  typeOverrides: ['resizable'],
};
