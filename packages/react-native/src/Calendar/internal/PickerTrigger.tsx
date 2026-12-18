// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Calendar/internal/PickerTrigger.tsx
 * @input The field's resolved state (words or placeholder, glyph, size, status, disabled/loading, clear), its
 *   accessible name/hint, open state and the open action
 * @output The Astryx control box holding one press target (role button, the words as its value): a leading glyph and
 *   the words, then the clear button
 * @position The field an engine draws when it opens a dialog from the Astryx field (Android's Material pickers, through
 *   NativeDatePickerProps.renderField). Not typed into: the dialog has its own keyboard entry.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {HostInstance} from 'react-native';
import {InputClearButton} from '../../Field/InputClearButton';
import {ControlBox} from '../../Field/internal/ControlBox';
import type {FieldStatusValue} from '../../Field/internal/fieldA11y';
import type {FieldSize} from '../../Field/Field.styles';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {useTargetAudit} from '../../internal/a11y';
import {SurroundingText} from '../../internal/surroundingText';
import {useHitSlopLayout} from '../../platform/hitTarget';
import {Pressable} from '../../platform/Pressable';
import {textRamp} from '../../theme/typography';
import {usePickerTriggerStyles} from './PickerTrigger.styles';

export interface PickerTriggerProps {
  readonly component: string;
  readonly icon: IconName;
  /** The formatted value, or '' for none (the placeholder shows). */
  readonly words: string;
  readonly placeholder: string;
  readonly size: FieldSize;
  readonly status?: FieldStatusValue | undefined;
  readonly statusVariant: 'attached' | 'detached' | 'tooltip';
  readonly isDisabled: boolean;
  readonly disabledMessage?: string | undefined;
  readonly isLoading: boolean;
  readonly isOpen: boolean;
  readonly onOpen: () => void;
  readonly hasClear: boolean;
  readonly clearLabel: string;
  readonly onClear: () => void;
  readonly accessibilityLabel: string;
  readonly accessibilityHint?: string | undefined;
  readonly testID?: string | undefined;
  readonly nativeID?: string | undefined;
}

export function PickerTrigger(props: PickerTriggerProps): React.JSX.Element {
  const {
    component,
    icon,
    words,
    placeholder,
    size,
    status,
    statusVariant,
    isDisabled,
    disabledMessage,
    isLoading,
    isOpen,
    onOpen,
    hasClear,
    clearLabel,
    onClear,
    accessibilityLabel,
    accessibilityHint,
    testID,
    nativeID,
  } = props;
  const s = usePickerTriggerStyles();
  const ref = React.useRef<HostInstance>(null);
  const {hitSlop, onLayout} = useHitSlopLayout();
  useTargetAudit(ref, {component, part: 'trigger', hitSlop});
  const editable = !isDisabled && !isLoading;
  const open = () => {
    if (editable) {
      onOpen();
    }
  };
  return (
    <ControlBox
      component={component}
      size={size}
      isGrouped={false}
      isFocused={isOpen}
      isDisabled={isDisabled}
      isLoading={isLoading}
      status={status}
      statusVariant={statusVariant}
      disabledMessage={disabledMessage}
      onBoxTap={open}
      end={
        hasClear && words !== '' && editable ? (
          <InputClearButton label={clearLabel} onClick={onClear} />
        ) : null
      }>
      <Pressable
        ref={ref}
        {...(testID !== undefined ? {testID} : null)}
        {...(nativeID !== undefined ? {nativeID} : null)}
        onLayout={onLayout}
        hitSlop={hitSlop}
        onPress={open}
        {...(isDisabled && disabledMessage === undefined
          ? {disabled: true}
          : null)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        {...(accessibilityHint !== undefined ? {accessibilityHint} : null)}
        accessibilityValue={{text: words}}
        accessibilityState={{
          disabled: !editable,
          busy: isLoading,
          expanded: isOpen,
        }}
        style={s.trigger}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <SurroundingText
            color={isDisabled ? s.iconDisabled.color : s.icon.color}>
            <Icon icon={icon} size="sm" />
          </SurroundingText>
        </View>
        <Text
          style={[
            s.words,
            words === '' && s.placeholder,
            isDisabled && s.wordsDisabled,
          ]}
          numberOfLines={1}
          {...textRamp('body')}>
          {words !== '' ? words : placeholder}
        </Text>
      </Pressable>
    </ControlBox>
  );
}
