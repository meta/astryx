// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ResizeHandle (rn-library.md section 4). No runtime.
import type {ResizableProps} from './ResizeHandle.contract';
import type {ResizeHandleProps} from './ResizeHandle';

const region: ResizableProps = {
  _size: 200,
  _minSizePx: 50,
  _maxSizePx: Infinity,
  _onResizeStart: () => undefined,
  _onResizeMove: (delta: number) => delta,
  _onResizeEnd: () => undefined,
};

export const accepted: ResizeHandleProps[] = [
  {resizable: region},
  {
    resizable: {
      ...region,
      _direction: 'vertical',
      _isCollapsed: true,
      _collapsible: true,
      _collapsedSize: 40,
      _snaps: [100],
      _onResizeCancel: () => undefined,
      _onCollapse: () => undefined,
      _onExpand: () => undefined,
    },
    direction: 'vertical',
    isReversed: true,
    isDisabled: true,
    hasDivider: true,
    isAlwaysVisible: false,
    pillPlacement: 'center',
    label: 'Resize',
    children: null,
    id: 'r',
    isHidden: false,
  },
];

export const rejected: ResizeHandleProps[] = [
  // prettier-ignore
  // @ts-expect-error resizable is required
  {},
  // prettier-ignore
  // @ts-expect-error a region needs its size and callbacks
  {resizable: {_size: 1}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {resizable: region, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {resizable: region, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {resizable: region, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {resizable: region, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label is)
  {resizable: region, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error position (overlay mode) is not documented, so not offered
  {resizable: region, position: 'overlay'},
  // prettier-ignore
  // @ts-expect-error pillPlacement is a closed set
  {resizable: region, pillPlacement: 'left'},
];
