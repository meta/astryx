// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Field/internal/FieldShell.tsx
 * @input The shared label props, the status and how it is placed, the control (children), the base props of the root
 * @output Label block, control, status: `attached` joins the message box to the control (sliding under the lower
 *   half of an opaque bordered box, a strip of the status fill behind it), `detached` floats it below, `tooltip` draws no box (the control shows the icon)
 * @position The field column of Field and of every library input (TextInput, TextArea, NumberInput, Switch, Slider,
 *   InputGroup). It stays mounted while the status comes and goes, so it announces the message once when it
 *   appears or changes (errors interrupt) and tells the FieldStatus it draws not to announce again.
 *   It reads the nearest FormLayout (src/internal/formLayout.ts): the label goes beside the control when the form
 *   says `start`, and the label shows only the optionality word that is the exception to `defaultOptionality`.
 *   `labelTarget` (Android, from useEditableTextName): the edit field inside is labelled by the visible label Text, so
 *   that Text takes the given nativeID and stays in the accessibility tree carrying the field's composed name (A2:
 *   TalkBack does not read a label it cannot reach); iOS keeps the label hidden (the control's own name serves).
 */
import React from 'react';
import {View} from 'react-native';
import {FieldStatus} from '../../FieldStatus/FieldStatus';
import {useFieldStatusStyles} from '../../FieldStatus/FieldStatus.styles';
import {
  FieldStatusAnnouncerContext,
  statusPriority,
} from '../../FieldStatus/internal/announce';
import {useAnnounceOnChange} from '../../internal/a11y';
import {useFormLayout, useFormOptionality} from '../../internal/formLayout';
import type {BaseTargetProps} from '../../internal/base';
import {VisuallyHidden} from '../../VisuallyHidden/VisuallyHidden';
import {useFieldStyles, type FieldSize} from '../Field.styles';
import {LabelBlock, type LabelBlockProps} from './LabelBlock';
import type {FieldLabelTarget} from './textFieldName';

export interface ShellStatus {
  readonly type: 'error' | 'warning' | 'success';
  readonly message?: string;
  readonly messageID?: string;
}

export interface FieldShellProps extends Omit<LabelBlockProps, 'isAlone'> {
  readonly status?: ShellStatus | undefined;
  readonly statusVariant: 'attached' | 'detached' | 'tooltip';
  /** The control's size when it is an opaque bordered box an attached status may slide under; `null`: it sits right below. */
  readonly overlapSize: FieldSize | null;
  /** `tooltip` placement: whether the words stay readable as a hidden element (Field: no control carries them). */
  readonly keepTooltipWords?: boolean;
  readonly rootProps?: BaseTargetProps;
  /** The control draws the label block itself, beside it (Switch); the shell draws only the control and status. */
  readonly isLabelInControl?: boolean;
  /** Android: the edit field inside is labelled by the visible label (useEditableTextName's `shellProps`). */
  readonly labelTarget?: FieldLabelTarget | undefined;
  readonly children: React.ReactNode;
}

export function FieldShell(props: FieldShellProps): React.JSX.Element {
  const {
    status,
    statusVariant,
    overlapSize,
    keepTooltipWords = false,
    rootProps,
    isLabelInControl = false,
    labelTarget,
    children,
    isRequired,
    isOptional,
    ...rest
  } = props;
  const form = useFormLayout();
  const {marker} = useFormOptionality(isRequired, isOptional);
  const target = labelTarget
    ? {labelID: labelTarget.labelID, readerName: labelTarget.readerName}
    : null;
  const label = {
    ...rest,
    ...target,
    isRequired: marker === 'required',
    isOptional: marker === 'optional',
  };
  const isBeside =
    form?.labelPlacement === 'start' &&
    !isLabelInControl &&
    !label.isLabelHidden;
  const s = useFieldStyles();
  const statusStyles = useFieldStatusStyles();
  const message = status?.message ? status.message : undefined;
  useAnnounceOnChange(message, {
    priority: status ? statusPriority(status.type) : 'polite',
  });

  let statusNode: React.ReactNode = null;
  if (status && message) {
    const idProps =
      status.messageID !== undefined ? {id: status.messageID} : null;
    if (statusVariant === 'tooltip') {
      statusNode = keepTooltipWords ? (
        <VisuallyHidden {...idProps}>{message}</VisuallyHidden>
      ) : null;
    } else if (statusVariant === 'attached') {
      statusNode = (
        <>
          {overlapSize !== null ? (
            <View
              style={[
                s.overlap[overlapSize],
                s.overlapFill,
                statusStyles.fill[status.type],
              ]}
            />
          ) : null}
          <FieldStatus
            type={status.type}
            message={message}
            variant="attached"
            {...idProps}
          />
        </>
      );
    } else {
      statusNode = (
        <FieldStatus
          type={status.type}
          message={message}
          variant="detached"
          {...idProps}
        />
      );
    }
  }

  const status_ = (
    <FieldStatusAnnouncerContext.Provider value>
      {statusNode}
    </FieldStatusAnnouncerContext.Provider>
  );
  if (isBeside) {
    return (
      <View {...rootProps} style={[s.root, s.besideRow, rootProps?.style]}>
        <View style={s.besideLabel}>
          <LabelBlock {...label} />
        </View>
        <View style={s.besideControl}>
          {children}
          {status_}
        </View>
      </View>
    );
  }
  return (
    <View {...rootProps} style={[s.root, rootProps?.style]}>
      {isLabelInControl ? null : <LabelBlock {...label} />}
      {children}
      {status_}
    </View>
  );
}
