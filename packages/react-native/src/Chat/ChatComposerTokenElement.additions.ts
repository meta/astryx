// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatComposerTokenElement (rn-library.md section 4; authored by A §1.2: upstream has no
// components/ChatComposerTokenElement.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatComposerTokenElement',
  /** The chip (B03 Badge) the token draws; `id`/`isHidden` land on its frame. */
  baseTarget: 'root',
  /**
   * core's ChatComposerToken is a union of a badge config `{value, label, variant?, icon?}` and a custom renderer
   * `{value, render}`; the renderer returns web elements and has no portable form, so the badge config is the record
   * every Chat contract shares (ChatTokenizedText and ChatComposer name it through typeImports).
   */
  types: {
    ChatComposerToken: {
      value: {
        type: {kind: 'string'},
        doc: 'The serialized text the token stands for in the message string.',
      },
      label: {type: {kind: 'string'}, doc: 'The words the chip shows.'},
      variant: {
        type: {
          kind: 'enum',
          values: [
            'neutral',
            'info',
            'success',
            'warning',
            'error',
            'blue',
            'cyan',
            'green',
            'orange',
            'pink',
            'purple',
            'red',
            'teal',
            'yellow',
          ],
        },
        optional: true,
        doc: "Badge colour (B03 Badge's variants).",
      },
      icon: {
        type: {kind: 'icon'},
        optional: true,
        doc: 'Leading glyph by shared icon name.',
      },
    },
  },
};
