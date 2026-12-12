// Copyright (c) Meta Platforms, Inc. and affiliates.

// CommandPaletteInput styles (rn-library.md section 4; proposal B §2.2). The box (border, opaque fill, `md` element
// height, focus ring), the input's words and placeholder colour are B07's field family table (`useFieldStyles`), so the
// query field draws the same box as TextInput; the search glyph and the pending spinner are ControlBox's slots.
// Core's pending spinner is "delayed"; its delay is not in the vendored doc, so the library waits 150 ms (a quick
// local answer then never flashes the spinner).
export {useFieldStyles as useCommandPaletteInputStyles} from '../Field/Field.styles';

/** The query field's box size (B07 field heights). */
export const COMMAND_PALETTE_INPUT_SIZE = 'md' as const;
/** How long a search must stay pending before the spinner shows (library value). */
export const COMMAND_PALETTE_SPINNER_DELAY_MS = 150;
