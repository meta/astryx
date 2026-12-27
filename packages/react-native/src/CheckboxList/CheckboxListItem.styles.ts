// Copyright (c) Meta Platforms, Inc. and affiliates.

// CheckboxListItem styles (rn-library.md section 4; proposal B §2.2). The row is B06's Item (density, align, label and
// description type, disabled words) inside a press target; the box is B06's CheckboxIndicator at core's list size
// (`sm` 20 dp in a compact list, else `md` 24 dp). The row stretches across the list so the whole width toggles. A
// checked row that is neither disabled nor read-only is filled `color.accentMuted` (core CheckboxListItem `selected`).
import {createStyles} from '../styles/createStyles';
import type {IndicatorSize} from '../Indicator/CheckboxIndicator.styles';
import type {CheckboxListCoreProps} from './CheckboxList.contract';
import {selectionFill} from '../internal/selection';

type ListDensity = NonNullable<CheckboxListCoreProps['density']>;
/** The checkbox box size in a list row (core: `density === 'compact' ? 'sm' : 'md'`). */
export const LIST_ITEM_INDICATOR_SIZE: Readonly<
  Record<ListDensity, IndicatorSize>
> = {compact: 'sm', balanced: 'md', spacious: 'md'};
/** The loading ring inside the box (B03 Spinner, fits the box). */
export const LIST_ITEM_SPINNER_SIZE: Readonly<
  Record<ListDensity, IndicatorSize>
> = {compact: 'sm', balanced: 'md', spacious: 'md'};

export const useCheckboxListItemStyles = createStyles(a => ({
  row: {alignSelf: 'stretch', borderRadius: a.tokens.radius.element},
  selected: {backgroundColor: selectionFill(a)},
}));
