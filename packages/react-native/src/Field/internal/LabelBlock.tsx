// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Field/internal/LabelBlock.tsx
 * @input The label props every field shares (label, labelID, icon, tooltip, optional/required, description, hidden,
 *   disabled) and whether the words are read on their own or carried by the control
 * @output The label row (icon, words, optional/required word, info tooltip target) and the description below it
 * @position FieldLabel draws it alone; FieldShell draws it above every field's control.
 *   `exposure: 'own'` (Field, FieldLabel): the label and description are text elements of their own, hidden visually
 *   with VisuallyHidden when `isLabelHidden`. `exposure: 'control'` (the library inputs): the control's
 *   accessibilityLabel/Hint already carry them (fieldAccessibility), so the visible words are hidden from screen
 *   readers and a hidden label draws nothing. The info tooltip (B04 Tooltip, opened by a tap) stays readable.
 *   `readerName` (Android, FieldShell, when an edit field is labelled by this label): the label words stay readable,
 *   named by the control's composed name, so TalkBack can read them through the field's label relation.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {HostInstance} from 'react-native';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {useTargetAudit} from '../../internal/a11y';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useStrings} from '../../i18n/strings';
import {textRamp} from '../../theme/typography';
import {Tooltip} from '../../Tooltip/Tooltip';
import {VisuallyHidden} from '../../VisuallyHidden/VisuallyHidden';
import {
  FIELD_ICON_SLOT,
  FIELD_INFO_ICON,
  useFieldStyles,
} from '../Field.styles';

export interface LabelBlockProps {
  readonly label: string;
  readonly labelID?: string | undefined;
  readonly isLabelHidden: boolean;
  readonly isDisabled: boolean;
  readonly isOptional: boolean;
  readonly isRequired: boolean;
  readonly labelIcon?: IconName | undefined;
  readonly labelTooltip?: string | undefined;
  readonly description?: string | undefined;
  readonly descriptionID?: string | undefined;
  readonly exposure: 'own' | 'control';
  /** Words drawn at the end of the label row (Slider's `valueDisplay="text"`). */
  readonly trailing?: React.ReactNode;
  /** No space below: the block stands alone (FieldLabel). */
  readonly isAlone?: boolean;
  /** Android, `exposure: 'control'`: an edit field is labelled by this label; the words stay readable with this name. */
  readonly readerName?: string | undefined;
}

const HIDDEN_FROM_READERS = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

function InfoTooltip({words}: {words: string}): React.JSX.Element {
  const s = useFieldStyles();
  const ref = React.useRef<HostInstance>(null);
  useTargetAudit(ref, {component: 'Field', part: 'labelTooltip'});
  return (
    <Tooltip content={words} touchTrigger="always">
      <View ref={ref} style={s.infoTarget}>
        <SurroundingText color={s.infoIcon.color}>
          <Icon icon={FIELD_INFO_ICON} />
        </SurroundingText>
      </View>
    </Tooltip>
  );
}

export function LabelBlock(props: LabelBlockProps): React.JSX.Element | null {
  const {
    label,
    labelID,
    isLabelHidden,
    isDisabled,
    isOptional,
    isRequired,
    labelIcon,
    labelTooltip,
    description,
    descriptionID,
    exposure,
    trailing,
    isAlone = false,
    readerName,
  } = props;
  const s = useFieldStyles();
  const strings = useStrings();
  const readerProps = exposure === 'control' ? HIDDEN_FROM_READERS : null;
  const idProps = (value: string | undefined) =>
    value !== undefined ? {nativeID: value} : null;

  if (isLabelHidden) {
    if (exposure === 'control') {
      return trailing ? <View style={s.labelRow}>{trailing}</View> : null;
    }
    return (
      <>
        <VisuallyHidden>{label}</VisuallyHidden>
        {description ? <VisuallyHidden>{description}</VisuallyHidden> : null}
      </>
    );
  }

  // Core shows one indicator: the localized word for whichever of optional/required is set (required wins).
  const indicator = isRequired
    ? strings.required
    : isOptional
      ? strings.optional
      : null;
  return (
    <View style={isAlone ? s.labelBlockAlone : s.labelBlock}>
      <SlotSizeContext.Provider value={FIELD_ICON_SLOT}>
        <View style={s.labelRow}>
          {labelIcon !== undefined ? (
            <SurroundingText
              color={isDisabled ? s.labelDisabled.color : s.labelIcon.color}>
              <Icon icon={labelIcon} />
            </SurroundingText>
          ) : null}
          <Text
            {...idProps(labelID)}
            {...(readerName !== undefined
              ? {accessibilityLabel: readerName}
              : readerProps)}
            style={[s.label, isDisabled && s.labelDisabled]}
            {...textRamp('label')}>
            {label}
          </Text>
          {indicator !== null ? (
            <Text
              {...readerProps}
              style={[s.indicator, isDisabled && s.labelDisabled]}
              {...textRamp('supporting')}>
              {indicator}
            </Text>
          ) : null}
          {labelTooltip ? <InfoTooltip words={labelTooltip} /> : null}
          {trailing}
        </View>
      </SlotSizeContext.Provider>
      {description ? (
        <Text
          {...idProps(descriptionID)}
          {...readerProps}
          style={[s.description, isDisabled && s.descriptionDisabled]}
          {...textRamp('supporting')}>
          {description}
        </Text>
      ) : null}
    </View>
  );
}
