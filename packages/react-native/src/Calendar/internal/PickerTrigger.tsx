// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Calendar/internal/PickerTrigger.tsx
 * @input The field's resolved state (words or placeholder, glyph, size, status, disabled/loading, clear), its
 *   accessible name/hint, open state and the open action
 * @output The Astryx control box holding one press target (role button, the words as its value): a leading glyph and
 *   the words, then the clear button
 * @position The field an engine draws to open its picker (the iOS sheet and Android's Material pickers, through
 *   NativeDatePickerProps.renderField), and the drawn date field on touch (DateSegment: the calendar opens from a tap
 *   anywhere on it). Not typed into: the picker has its own entry. The one press target is the element screen readers
 *   reach; Enter or Space on a hardware keyboard and a screen reader's activation run its press, like a tap.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {AccessibilityActionEvent, HostInstance} from 'react-native';
import {InputClearButton} from '../../Field/InputClearButton';
import {ControlBox} from '../../Field/internal/ControlBox';
import type {FieldStatusValue} from '../../Field/internal/fieldA11y';
import type {FieldSize} from '../../Field/Field.styles';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {noteActivation, useTargetAudit} from '../../internal/a11y';
import type {BaseTargetProps} from '../../internal/base';
import {SurroundingText} from '../../internal/surroundingText';
import {useHitSlopLayout} from '../../platform/hitTarget';
import {Pressable} from '../../platform/Pressable';
import {withInspectRef} from '../../platform/inspect/registry';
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
  /** Inside an InputGroup the box draws no border of its own (ControlBox). */
  readonly isGrouped?: boolean | undefined;
  /** The spoken value when it differs from the shown words (a date read out in full). Default: the words. */
  readonly accessibilityValueText?: string | undefined;
  readonly accessibilityActions?:
    ReadonlyArray<{readonly name: string; readonly label?: string}> | undefined;
  readonly onAccessibilityAction?:
    ((event: AccessibilityActionEvent) => void) | undefined;
  /** Pointer events on the box (the date family tells a mouse or trackpad from touch). */
  readonly onPointerDown?:
    ((event: {nativeEvent: {pointerType?: string}}) => void) | undefined;
  /** Receives the press target's view (focus returns to it when the picker closes). */
  readonly reportRef?: ((node: HostInstance | null) => void) | undefined;
  /** The whole control box (its border and padding included), for a surface that must keep the field in view. */
  readonly boxRef?: React.RefObject<HostInstance | null> | undefined;
  /** The component's base target props (id, isHidden, the inspector's ref) for the press target. */
  readonly targetProps?: BaseTargetProps | undefined;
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
    isGrouped = false,
    accessibilityValueText,
    accessibilityActions,
    onAccessibilityAction,
    onPointerDown,
    reportRef,
    boxRef,
    targetProps,
  } = props;
  const s = usePickerTriggerStyles();
  const ref = React.useRef<HostInstance>(null);
  const setRef = React.useCallback(
    (node: HostInstance | null) => {
      ref.current = node;
      reportRef?.(node);
    },
    [reportRef],
  );
  const target = {
    ...(targetProps?.testID !== undefined
      ? {testID: targetProps.testID}
      : null),
    ...(targetProps?.nativeID !== undefined
      ? {nativeID: targetProps.nativeID}
      : null),
    ...(targetProps?.accessibilityElementsHidden !== undefined
      ? {accessibilityElementsHidden: targetProps.accessibilityElementsHidden}
      : null),
    ...(targetProps?.importantForAccessibility !== undefined
      ? {importantForAccessibility: targetProps.importantForAccessibility}
      : null),
  };
  const {hitSlop, onLayout} = useHitSlopLayout();
  useTargetAudit(ref, {component, part: 'trigger', hitSlop});
  const editable = !isDisabled && !isLoading;
  const open = () => {
    if (editable) {
      // The surface it opens (the date sheet) returns focus to the control activated last: this field.
      noteActivation(ref.current);
      onOpen();
    }
  };
  return (
    <ControlBox
      component={component}
      size={size}
      {...(boxRef !== undefined ? {boxRef} : null)}
      isGrouped={isGrouped}
      isFocused={isOpen}
      isDisabled={isDisabled}
      isLoading={isLoading}
      status={status}
      statusVariant={statusVariant}
      disabledMessage={disabledMessage}
      onBoxTap={open}
      onPointerDown={onPointerDown}
      end={
        hasClear && words !== '' && editable ? (
          <InputClearButton label={clearLabel} onClick={onClear} />
        ) : null
      }>
      <Pressable
        {...(testID !== undefined ? {testID} : null)}
        {...(nativeID !== undefined ? {nativeID} : null)}
        {...target}
        ref={withInspectRef(targetProps ?? {}, setRef)}
        onLayout={onLayout}
        hitSlop={hitSlop}
        onPress={open}
        {...(isDisabled && disabledMessage === undefined
          ? {disabled: true}
          : null)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        {...(accessibilityHint !== undefined ? {accessibilityHint} : null)}
        accessibilityValue={{text: accessibilityValueText ?? words}}
        {...(accessibilityActions !== undefined
          ? {accessibilityActions: [...accessibilityActions]}
          : null)}
        {...(onAccessibilityAction !== undefined
          ? {onAccessibilityAction}
          : null)}
        accessibilityState={{
          disabled: !editable,
          busy: isLoading,
          expanded: isOpen,
        }}
        style={[s.trigger, targetProps?.style]}>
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
