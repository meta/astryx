// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for LayerProvider (rn-library.md sections 3.7, 4; A §1.2, §2.1). The core doc is Layer/Layer.doc.mjs
// (component LayerProvider), present at the pinned checkout though the 0.7.3 manifest gives no docSource; the
// contract beside this file is generated from it. `toast` takes the portable LayerToastConfig record below (core's
// type, numbers only); `inset` (LayerInset, numbers or CSS lengths) has no portable definition yet, so upstream
// `fromComponentDoc` leaves it out (header: web-only list).
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'LayerProvider',
  doc: {file: 'Layer', component: 'LayerProvider'},
  /** The root View that holds the app and, above it, the layer host; `id`/`isHidden` land on it. */
  baseTarget: 'root',
  slots: {
    /** The app (or the part of it whose popovers, tooltips and toasts should float above it); any content. */
    children: 'content',
  },
  sameMeaning: {children: "the component's content, as on the web"},
  types: {
    /** core Layer/LayerContext.ts LayerToastConfig. */
    LayerToastConfig: {
      position: {
        type: {
          kind: 'enum',
          values: [
            'topEnd',
            'topStart',
            'bottomEnd',
            'bottomStart',
            'top',
            'bottom',
          ],
        },
        optional: true,
        doc: "Where the toast stack sits: the top or bottom edge, at the inline start or end, or horizontally centred ('top', 'bottom'; within the safe area, same width rules). Default 'bottomEnd'.",
      },
      maxVisible: {
        type: {kind: 'number'},
        optional: true,
        doc: 'How many toasts show at once (the newest); 0 shows every toast. Default 5.',
      },
      inset: {
        type: {
          kind: 'record',
          fields: {
            top: {type: {kind: 'number'}, optional: true},
            bottom: {type: {kind: 'number'}, optional: true},
            start: {type: {kind: 'number'}, optional: true},
            end: {type: {kind: 'number'}, optional: true},
          },
        },
        optional: true,
        doc: 'Extra distance in dp from each edge of the safe area for the toast stack (a bar floating over that edge).',
      },
    },
  },
};
