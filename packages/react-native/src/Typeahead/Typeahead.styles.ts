// Copyright (c) Meta Platforms, Inc. and affiliates.

// Typeahead styles (rn-library.md section 4; proposal B §2.2). The field column, label block, control box (border,
// opaque fill, element height per size, focus ring, status border, disabled fill), the input's words, placeholder and
// status icon are B07's field family table (`useFieldStyles`), so a Typeahead draws the same box as TextInput. The
// results panel is the selector family's (Selector.styles.ts). Typeahead adds no value of its own.
export {useFieldStyles as useTypeaheadStyles} from '../Field/Field.styles';
