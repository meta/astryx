// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ResizeHandle (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ResizeHandle.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ResizeHandle',
  doc: {file: 'Resizable/Resizable', component: 'ResizeHandle'},
  baseTarget: 'root',
  slots: {label: 'text', children: 'content'},
  sameMeaning: {children: "the component's content, as on the web"},
  /**
   * core's `ResizableProps` (Resizable/useResizable.ts), reduced to the members ResizeHandle.tsx reads: the region's
   * axis, size and bounds in dp, collapse state and the drag callbacks. Names keep core's leading underscore so a
   * region object built for core reads the same; percentage bounds are resolved by the region, not the handle.
   */
  types: {
    ResizableProps: {
      _direction: {
        type: {kind: 'enum', values: ['horizontal', 'vertical']},
        optional: true,
      },
      _size: {
        type: {kind: 'number'},
        doc: 'Current size of the region in dp (0 while collapsed).',
      },
      _minSizePx: {type: {kind: 'number'}},
      _maxSizePx: {type: {kind: 'number'}},
      _isCollapsed: {type: {kind: 'boolean'}, optional: true},
      _collapsible: {type: {kind: 'boolean'}, optional: true},
      _collapsedSize: {type: {kind: 'number'}, optional: true},
      _snaps: {type: {kind: 'array', of: {kind: 'number'}}, optional: true},
      _onResizeStart: {type: {kind: 'fn', args: []}},
      _onResizeMove: {
        type: {kind: 'fn', args: [{kind: 'number'}]},
        doc: 'Drag distance in dp since the drag started, along the axis; positive grows the region.',
      },
      _onResizeEnd: {type: {kind: 'fn', args: []}},
      _onResizeCancel: {type: {kind: 'fn', args: []}, optional: true},
      _onCollapse: {
        type: {kind: 'fn', args: []},
        optional: true,
        doc: 'Collapses a collapsible region (the screen-reader activate action).',
      },
      _onExpand: {
        type: {kind: 'fn', args: []},
        optional: true,
        doc: 'Restores the size a collapsible region had before it collapsed.',
      },
    },
  },
  /** Core's `ResizableRegion | ResizableProps` mixes named types; the props record above is kept. */
  typeOverrides: {resizable: 'ResizableProps'},
  divergesFromUpstream: {
    backGesture:
      'Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component',
  },
  libraryProps: {
    backGesture: {
      type: {kind: 'enum', values: ['always', 'atLeadingEdge', 'never']},
      optional: true,
      doc: "When the back gesture may begin on a drag that starts on the handle. Unset: a horizontal handle keeps its drags along its axis, also at the screen edge. 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture; 'never' keeps both directions. The handle keeps the screen edge unset and under 'never' (a handle at the edge stays draggable); 'always' and 'atLeadingEdge' hand it over with the back direction. A vertical handle is unaffected.",
    },
  },
};
