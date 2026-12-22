// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Field — the label, description and status shell around a control that has none of its own (core Field).
 * @input label, labelID, labelIcon, labelTooltip, isOptional/isRequired, description (+ descriptionID), isLabelHidden,
 *   isDisabled, status {type, message, messageID}, statusVariant, children (the control); id/isHidden on the root
 * @output a column: label block, the control, the status (attached under the control, detached below, or none with
 *   `tooltip`, where the message is announced and kept as hidden words)
 * @position around a custom RN control or a library control without a field shell (never around TextInput & co.)
 * RN/system control: RN `View`/`Text`; the control is the caller's. RN labels cannot point at a control
 *   (`inputID` is web-only): the caller's control names the label with accessibilityLabelledBy={labelID} and the
 *   description with its descriptionID, as aria-labelledby/aria-describedby do on the web.
 * Accessibility: the label, description and status are text elements of their own, read before/after the control.
 *   A status message announced once when it appears or changes (errors interrupt), so conditional status is safe.
 * Composition: Field/internal/FieldShell (shared with every library field); FieldLabel and FieldStatus are its parts.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import type {FieldCoreProps} from './Field.contract';
import {FieldShell} from './internal/FieldShell';
import {useComponentOverrides} from '../theme/componentOverrides';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type FieldProps = FieldCoreProps & RNBaseProps;

export function Field({
  label,
  labelID,
  children,
  isLabelHidden = false,
  isDisabled = false,
  description,
  descriptionID,
  isOptional = false,
  isRequired = false,
  labelIcon,
  labelTooltip,
  status,
  statusVariant = 'attached',
  ...base
}: FieldProps): React.JSX.Element {
  useInspectable('Field', base);
  // Theme component overrides (DECISIONS I13): Field's root. It paints nothing, so a themed radius shows nothing (as on the web).
  const o = useComponentOverrides('Field', {disabled: isDisabled});
  const target = baseTargetProps(base);
  return (
    <FieldShell
      label={label}
      labelID={labelID}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={isOptional}
      isRequired={isRequired}
      labelIcon={labelIcon}
      labelTooltip={labelTooltip}
      description={description}
      descriptionID={descriptionID}
      exposure="own"
      status={status}
      statusVariant={statusVariant}
      // The control is the caller's, so core's eligibility test (opaque, bordered, fixed height) cannot be made
      // here: an attached status sits directly under the control without sliding behind it.
      overlapSize={null}
      keepTooltipWords
      rootProps={
        o.root === undefined
          ? target
          : {...target, style: {...o.root, ...target.style}}
      }>
      {children}
    </FieldShell>
  );
}
