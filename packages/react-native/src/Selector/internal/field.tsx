// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Selector/internal/field.tsx
 * @input A selector-like control's field props (label, description, optional/required, status and its placement,
 *   variant, size, disabled and its reason, isHidden)
 * @output useSelectorField: the resolved size, disabled state, status placement and accessible name/hint, plus `wrap`,
 *   which puts the control in B07's FieldShell (label block, control, status) or, inside an InputGroup, in the group's
 *   row with no shell of its own
 * @position Shared by Selector, MultiSelector, ComplexSelector and Typeahead (batch B13). Required state comes from
 *   useFormOptionality (src/internal/formLayout), the name from B07's fieldAccessibility, so a selector reads like the
 *   other library fields: the control carries the name and the visible label is hidden from screen readers.
 */
import React from 'react';
import {View} from 'react-native';
import type {Strings} from '../../i18n/strings';
import {useStrings} from '../../i18n/strings';
import {FieldShell} from '../../Field/internal/FieldShell';
import type {FieldLabelTarget} from '../../Field/internal/textFieldName';
import {
  fieldAccessibility,
  type FieldStatusValue,
} from '../../Field/internal/fieldA11y';
import {
  useInputGroup,
  type InputGroupValue,
} from '../../InputGroup/internal/context';
import {baseTargetProps} from '../../internal/base';
import {useFormOptionality} from '../../internal/formLayout';
import {useSlotSize} from '../../internal/size';
import {
  useSelectorStyles,
  type SelectorSize,
  type SelectorVariant,
} from '../Selector.styles';

export type StatusPlacement = 'attached' | 'detached' | 'tooltip';

export interface SelectorFieldInput {
  readonly label: string;
  readonly isLabelHidden: boolean;
  readonly description?: string | undefined;
  readonly labelTooltip?: string | undefined;
  readonly isOptional: boolean;
  readonly isRequired: boolean;
  readonly status?: FieldStatusValue | undefined;
  readonly statusVariant?: StatusPlacement | undefined;
  readonly variant: SelectorVariant;
  readonly size?: SelectorSize | undefined;
  readonly isDisabled: boolean;
  readonly disabledMessage?: string | undefined;
  readonly isHidden?: boolean | undefined;
}

export interface SelectorField {
  readonly strings: Strings;
  readonly group: InputGroupValue | null;
  readonly size: SelectorSize;
  readonly isDisabled: boolean;
  readonly status: FieldStatusValue | undefined;
  /** Where the control draws the status icon (core: attached/tooltip replace the chevron; detached keeps it). */
  readonly statusVariant: StatusPlacement;
  readonly a11y: {accessibilityLabel: string; accessibilityHint?: string};
  /** Puts the control in its field column (or the group's row) with `isHidden` on the column. */
  /** `labelTarget`: an edit field inside is labelled by the visible label (useEditableTextName's shellProps, Android). */
  wrap(
    control: React.ReactNode,
    labelTarget?: FieldLabelTarget,
  ): React.JSX.Element;
}

export function useSelectorField(input: SelectorFieldInput): SelectorField {
  const strings = useStrings();
  const styles = useSelectorStyles();
  const group = useInputGroup();
  const size = useSlotSize(input.size ?? group?.size, 'md');
  const isDisabled = input.isDisabled || group?.isDisabled === true;
  const optionality = useFormOptionality(input.isRequired, input.isOptional);
  const status = group ? group.status : input.status;
  // Core: attached by default for input selectors; secondary and ghost selectors detach an attached status.
  const requested =
    input.statusVariant ??
    (input.variant === 'input' ? 'attached' : 'detached');
  const statusVariant: StatusPlacement = group
    ? 'attached'
    : requested === 'attached' && input.variant !== 'input'
      ? 'detached'
      : requested;
  const a11y = fieldAccessibility(strings, {
    groupLabel: group?.label,
    label: input.label,
    isRequired: optionality.isRequired || group?.isRequired === true,
    status,
    description: group ? group.description : input.description,
    disabledMessage: input.disabledMessage,
    isDisabled,
  });
  const hidden =
    input.isHidden !== undefined ? {isHidden: input.isHidden} : null;

  const wrap = (
    control: React.ReactNode,
    labelTarget?: FieldLabelTarget,
  ): React.JSX.Element => {
    const root = baseTargetProps({...hidden});
    if (group) {
      return <View style={[styles.grouped, root.style]}>{control}</View>;
    }
    return (
      <FieldShell
        label={input.label}
        isLabelHidden={input.isLabelHidden}
        isDisabled={isDisabled}
        isOptional={input.isOptional}
        isRequired={input.isRequired}
        labelTooltip={input.labelTooltip}
        description={input.description}
        exposure="control"
        labelTarget={labelTarget}
        status={input.status}
        statusVariant={statusVariant}
        overlapSize={input.variant === 'input' ? size : null}
        rootProps={root}>
        {control}
      </FieldShell>
    );
  };
  return {strings, group, size, isDisabled, status, statusVariant, a11y, wrap};
}
