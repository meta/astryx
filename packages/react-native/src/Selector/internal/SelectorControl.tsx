// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Selector/internal/SelectorControl.tsx
 * @input The resolved state of a selector trigger (size, variant, open, disabled, read-only, loading, status, start
 *   icon, the shown value or placeholder, the accessible name), the toggle, an optional clear action, and the anchor
 *   ref and touch marker of the picker
 * @output The painted control box: the trigger element (start icon, value, spinner), the status icon or the chevron,
 *   the clear button
 * @position Drawn by Selector, MultiSelector and ComplexSelector. The box is a Pressable that is not an accessibility
 *   element (like B07's ControlBox): a tap anywhere on it toggles; its hit rect is padded to the platform floor by
 *   useHitSlop and registered with useTargetAudit; a long press on a disabled box shows `disabledMessage`. Inside it the
 *   trigger View is the one element screen readers reach: role combobox on Android (a Spinner-like class) and button
 *   on iOS (React Native maps `combobox` to no trait there: the simulator's accessibility tree showed a generic element,
 *   M2; UIKit's pop-up button is a button), the field name, the shown value, expanded/disabled/busy state and an
 *   `activate` action (a screen reader's activation sends no touch to the box). The clear button is its own element.
 *   Its content sits in ConnectedGroupReset: the clear button is not an InputGroup addon.
 *   Press shrink (usePressScale): core shrinks the ghost and secondary triggers to PRESS_SCALE while pressed, never the
 *   `input` variant, a disabled or a read-only trigger.
 */
import React from 'react';
import {withInspectRef} from '../../platform/inspect/registry';
import {Text, View} from 'react-native';
import type {
  AccessibilityActionEvent,
  HostInstance,
  LayoutChangeEvent,
} from 'react-native';
import {
  FIELD_ICON_SLOT,
  FIELD_STATUS_ICONS,
  useFieldStyles,
} from '../../Field/Field.styles';
import type {FieldStatusValue} from '../../Field/internal/fieldA11y';
import {useFocusVisible} from '../../Field/internal/focusVisible';
import {InputClearButton} from '../../Field/InputClearButton';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {useTargetAudit} from '../../internal/a11y';
import type {BaseTargetProps} from '../../internal/base';
import {ConnectedGroupReset} from '../../internal/connectedGroup';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useTooltipTrigger} from '../../internal/tooltip';
import {useHitSlop} from '../../platform/hitTarget';
import {AnimatedPressable} from '../../platform/Pressable';
import {usePressScale} from '../../platform/usePressScale';
import {Spinner} from '../../Spinner/Spinner';
import {textRamp} from '../../theme/typography';
import {Tooltip} from '../../Tooltip/Tooltip';
import {
  SELECTOR_ICONS,
  useSelectorStyles,
  type SelectorSize,
  type SelectorVariant,
} from '../Selector.styles';
import type {StatusPlacement} from './field';
import {
  overrideTargetOf,
  useComponentOverrides,
} from '../../theme/componentOverrides';
import {listTriggerRole} from '../../platform/a11yRoles';
import {activateTapProps} from '../../internal/accessibility/activateTap';

export interface SelectorControlProps {
  readonly component: string;
  readonly size: SelectorSize;
  readonly variant: SelectorVariant;
  readonly isGrouped: boolean;
  readonly isOpen: boolean;
  readonly isDisabled: boolean;
  readonly isReadOnly: boolean;
  readonly isLoading: boolean;
  readonly status?: FieldStatusValue | undefined;
  readonly statusVariant: StatusPlacement;
  readonly startIcon?: IconName | undefined;
  /** The words shown for the current value; `undefined` shows the placeholder. */
  readonly valueText?: string | undefined;
  /** Drawn instead of the words (MultiSelector badges); `valueText` stays the accessibility value. */
  readonly valueContent?: React.ReactNode;
  readonly placeholder: string;
  readonly disabledMessage?: string | undefined;
  readonly a11y: {accessibilityLabel: string; accessibilityHint?: string};
  readonly onToggle: () => void;
  readonly clear?: {label: string; onClick: () => void} | null;
  readonly anchorRef: React.RefObject<HostInstance | null>;
  readonly onAnchorLayout: (event: LayoutChangeEvent) => void;
  readonly onTouchStart: () => void;
  readonly triggerRef: React.RefObject<HostInstance | null>;
  /** id/isHidden for the trigger element (the base target). */
  readonly baseProps: BaseTargetProps;
}

const DECORATIVE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function SelectorControl(
  props: SelectorControlProps,
): React.JSX.Element {
  const {
    component,
    size,
    variant,
    isGrouped,
    isOpen,
    isDisabled,
    isReadOnly,
    isLoading,
    status,
    statusVariant,
    startIcon,
    valueText,
    valueContent,
    placeholder,
    disabledMessage,
    a11y,
    onToggle,
    clear,
    anchorRef,
    onAnchorLayout,
    onTouchStart,
    triggerRef,
    baseProps,
  } = props;
  const s = useFieldStyles();
  const own = useSelectorStyles();
  const hitSlop = useHitSlop(anchorRef);
  useTargetAudit(anchorRef, {
    component,
    part: 'trigger',
    ...(hitSlop ? {hitSlop} : null),
  });
  const tooltip = useTooltipTrigger(
    isDisabled ? disabledMessage : undefined,
    anchorRef,
  );
  const isBlocked = isDisabled || isReadOnly;
  const pressScale = usePressScale({
    isInactive: isBlocked || variant === 'input',
  });
  const onPressOut = () => {
    tooltip.onPressOut?.();
    pressScale.onPressOut();
  };
  // Open draws the accent border; the focus ring only when it was not opened by a touch (a screen reader's activate).
  const focus = useFocusVisible(isOpen);
  const touchStart = () => {
    focus.onTouchStart();
    onTouchStart();
  };
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'activate' && !isBlocked) {
      onToggle();
    }
  };
  // Theme component overrides (DECISIONS I13) for the selector this trigger draws; under the open/focus and group layers.
  const o = useComponentOverrides(overrideTargetOf(component), {
    variant,
    size,
    status: status?.type,
    disabled: isDisabled,
    inputGroup: isGrouped,
  });
  const hasValue = valueText !== undefined && valueText !== '';
  const words = isDisabled
    ? own.disabledText
    : hasValue
      ? (o.text ?? null)
      : own.placeholderText;

  // Core: an attached or tooltip status shows its glyph in place of the disclosure chevron.
  const showsStatus = status !== undefined && statusVariant !== 'detached';
  const statusIcon = status ? (
    <SurroundingText color={o.icon?.color ?? s.statusIcon[status.type].color}>
      <Icon icon={FIELD_STATUS_ICONS[status.type]} />
    </SurroundingText>
  ) : null;

  return (
    <AnimatedPressable
      ref={anchorRef}
      accessible={false}
      focusable={false}
      hitSlop={hitSlop}
      onLayout={onAnchorLayout}
      onTouchStart={touchStart}
      onPress={isBlocked ? undefined : onToggle}
      onLongPress={tooltip.onLongPress}
      onPressIn={pressScale.onPressIn}
      onPressOut={onPressOut}
      style={[
        s.box,
        s.boxSize[size],
        own.variant[variant],
        isDisabled && s.boxDisabled,
        isDisabled && own.variantDisabled[variant],
        !isDisabled &&
          status !== undefined &&
          variant === 'input' &&
          s.boxStatus[status.type],
        o.root,
        // Core: only the `input` trigger draws the field focus (accent border unless a status holds its colour, inset ring);
        // `secondary` and `ghost` have no border and draw no inset ring.
        !isDisabled &&
          isOpen &&
          variant === 'input' &&
          status === undefined &&
          s.boxFocused,
        !isDisabled && isOpen && variant === 'input' && s.boxFocusInset,
        !isDisabled && !isGrouped && focus.isFocusVisible && s.boxFocusRing,
        isGrouped && s.boxGrouped,
        pressScale.style,
      ]}>
      <ConnectedGroupReset>
        <SlotSizeContext.Provider value={FIELD_ICON_SLOT}>
          <View
            {...baseProps}
            // After the spread: while the inspector records, the base props carry its ref; this keeps both.
            ref={withInspectRef(baseProps, triggerRef)}
            accessible
            accessibilityRole={listTriggerRole()}
            accessibilityLabel={a11y.accessibilityLabel}
            {...(a11y.accessibilityHint !== undefined
              ? {accessibilityHint: a11y.accessibilityHint}
              : null)}
            {...(hasValue ? {accessibilityValue: {text: valueText}} : null)}
            accessibilityState={{
              disabled: isDisabled,
              expanded: isOpen,
              busy: isLoading,
            }}
            accessibilityActions={[{name: 'activate'}]}
            onAccessibilityAction={onAccessibilityAction}
            {...activateTapProps(() => {
              if (!isBlocked) {
                onToggle();
              }
            })}
            style={[own.trigger, baseProps.style]}>
            {startIcon !== undefined ? (
              <View {...DECORATIVE}>
                <SurroundingText
                  color={
                    isDisabled ? s.inputDisabled.color : s.adornment.color
                  }>
                  <Icon icon={startIcon} />
                </SurroundingText>
              </View>
            ) : null}
            {valueContent !== undefined && valueContent !== null ? (
              <View style={own.valueRow}>{valueContent}</View>
            ) : (
              <Text
                style={[own.valueText, own.variantText[variant], words]}
                numberOfLines={1}
                ellipsizeMode="tail"
                {...textRamp('label')}>
                {hasValue ? valueText : placeholder}
              </Text>
            )}
            {isLoading ? (
              <View {...DECORATIVE}>
                <Spinner size="sm" shade="subtle" />
              </View>
            ) : null}
          </View>
          {clear ? (
            <InputClearButton label={clear.label} onClick={clear.onClick} />
          ) : null}
          {showsStatus && statusIcon !== null ? (
            statusVariant === 'tooltip' && status?.message ? (
              <Tooltip content={status.message} touchTrigger="always">
                <View style={s.statusTarget}>{statusIcon}</View>
              </Tooltip>
            ) : (
              <View {...DECORATIVE}>{statusIcon}</View>
            )
          ) : isReadOnly ? null : (
            <View {...DECORATIVE}>
              <SurroundingText
                color={
                  (isDisabled ? own.chevronDisabled.color : o.text?.color) ??
                  own.chevron.color
                }>
                <Icon icon={SELECTOR_ICONS.chevron} />
              </SurroundingText>
            </View>
          )}
        </SlotSizeContext.Provider>
      </ConnectedGroupReset>
    </AnimatedPressable>
  );
}
