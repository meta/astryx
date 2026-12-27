// Copyright (c) Meta Platforms, Inc. and affiliates.

// TypeaheadItem styles (rn-library.md section 4; proposal B §2.2). The row is B06's Item (density padding, text ramps,
// text colours, disabled words); TypeaheadItem adds nothing of its own beyond the icon slot's colour, shared with the
// selector family's option rows (`color.iconSecondary`, Selector.styles.ts).
export {useSelectorStyles as useTypeaheadItemStyles} from '../Selector/Selector.styles';
