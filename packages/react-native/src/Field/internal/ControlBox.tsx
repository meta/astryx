// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Field/internal/ControlBox.tsx
 * @input The resolved state of a text-entry field (size, focus, disabled, status, loading, start icon, end adornments)
 *   and the RN TextInput it holds
 * @output The bordered, opaque control box: start icon, a leading node (the date toggle), the input, spinner, status
 *   icon, end adornments (clear, units, counter). A tap on the box outside the input focuses it; with a disabled reason a long press shows it.
 * @position Drawn by TextInput, TextArea and NumberInput. Any focus draws core's inset accent-muted ring and, without a
 *   status, the accent border; the theme's outer focus ring only when the focus did not come from a touch (focusVisible.ts). Inside an InputGroup it draws no border of its own.
 *   The box is a Pressable (not an accessibility element): its hit rect is padded to the platform floor by
 *   useHitSlop and registered with useTargetAudit; the input inside is the element screen readers reach.
 *   Its content sits in ConnectedGroupReset: the clear button of a grouped field is not an InputGroup addon.
 */
import React from 'react';
import {View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {useTargetAudit} from '../../internal/a11y';
import {ConnectedGroupReset} from '../../internal/connectedGroup';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useTooltipTrigger} from '../../internal/tooltip';
import {useHitSlop} from '../../platform/hitTarget';
import {Spinner} from '../../Spinner/Spinner';
import {Tooltip} from '../../Tooltip/Tooltip';
import {
  overrideTargetOf,
  useComponentOverrides,
} from '../../theme/componentOverrides';
import {
  FIELD_ICON_SLOT,
  FIELD_STATUS_ICONS,
  useFieldStyles,
  type FieldSize,
} from '../Field.styles';
import type {FieldStatusValue} from './fieldA11y';
import {useFocusVisible} from './focusVisible';

export interface ControlBoxProps {
  readonly component: string;
  readonly size: FieldSize;
  readonly isMultiline?: boolean;
  /** Core Typeahead: lanes `spacing-1` apart instead of the field box's `spacing-2`. */
  readonly isCompactGap?: boolean;
  readonly isGrouped: boolean;
  readonly isFocused: boolean;
  readonly isDisabled: boolean;
  readonly isLoading: boolean;
  readonly status?: FieldStatusValue | undefined;
  readonly statusVariant: 'attached' | 'detached' | 'tooltip';
  readonly startIcon?: IconName | undefined;
  /** An interactive node at the box's leading edge, before the input (DateInput's calendar toggle, as core). */
  readonly start?: React.ReactNode;
  readonly disabledMessage?: string | undefined;
  readonly end?: React.ReactNode;
  /** A tap on the box outside the input: the field focuses its input. */
  readonly onBoxTap: () => void;
  /** Pointer events on the box (the date family tells a mouse or trackpad from touch). */
  readonly onPointerDown?:
    ((event: {nativeEvent: {pointerType?: string}}) => void) | undefined;
  /** Receives the box's host node (a date field anchors its popover to the whole box, as core anchors it to the field). */
  readonly boxRef?: React.RefObject<HostInstance | null> | undefined;
  readonly children: React.ReactNode;
}

const DECORATIVE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function ControlBox(props: ControlBoxProps): React.JSX.Element {
  const {
    component,
    size,
    isMultiline = false,
    isCompactGap = false,
    isGrouped,
    isFocused,
    isDisabled,
    isLoading,
    status,
    statusVariant,
    startIcon,
    start,
    disabledMessage,
    end,
    onBoxTap,
    onPointerDown,
    boxRef,
    children,
  } = props;
  const s = useFieldStyles();
  const ref = React.useRef<HostInstance>(null);
  const setRef = React.useCallback(
    (node: HostInstance | null) => {
      ref.current = node;
      if (boxRef) {
        boxRef.current = node;
      }
    },
    [boxRef],
  );
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component, part: 'control', hitSlop});
  const trigger = useTooltipTrigger(
    isDisabled ? disabledMessage : undefined,
    ref,
  );
  const focus = useFocusVisible(isFocused);
  // Theme component overrides (DECISIONS I13) for the field this box draws; under the focus and group layers, so a focused
  // field keeps the accent border and a grouped one leaves its border to the group.
  const o = useComponentOverrides(overrideTargetOf(component), {
    size,
    status: status?.type,
    disabled: isDisabled,
    inputGroup: isGrouped,
  });

  const statusIcon = status ? (
    <SurroundingText color={o.icon?.color ?? s.statusIcon[status.type].color}>
      <Icon icon={FIELD_STATUS_ICONS[status.type]} />
    </SurroundingText>
  ) : null;

  return (
    <Pressable
      ref={setRef}
      accessible={false}
      focusable={false}
      hitSlop={hitSlop}
      onPress={onBoxTap}
      {...(onPointerDown !== undefined ? {onPointerDown} : null)}
      onTouchStart={focus.onTouchStart}
      onLongPress={trigger.onLongPress}
      onPressOut={trigger.onPressOut}
      style={[
        s.box,
        s.boxSize[size],
        isCompactGap && s.boxCompactGap,
        isMultiline && s.boxMultiline,
        isMultiline && size === 'lg' && s.boxMultilineLg,
        isDisabled && s.boxDisabled,
        !isDisabled && status !== undefined && s.boxStatus[status.type],
        o.root,
        // Core: a focused field draws the accent border unless a status holds its own colour, and the inset ring always.
        !isDisabled && isFocused && status === undefined && s.boxFocused,
        !isDisabled && isFocused && s.boxFocusInset,
        // Inside an InputGroup the group draws the ring around the whole row.
        !isDisabled && !isGrouped && focus.isFocusVisible && s.boxFocusRing,
        isGrouped && s.boxGrouped,
      ]}>
      <ConnectedGroupReset>
        <SlotSizeContext.Provider value={FIELD_ICON_SLOT}>
          {startIcon !== undefined ? (
            <View {...DECORATIVE}>
              <SurroundingText
                color={isDisabled ? s.inputDisabled.color : s.adornment.color}>
                <Icon icon={startIcon} />
              </SurroundingText>
            </View>
          ) : null}
          {start}
          {children}
          {isLoading ? (
            <View {...DECORATIVE}>
              <Spinner size="sm" shade="subtle" />
            </View>
          ) : null}
          {statusIcon !== null && status !== undefined ? (
            statusVariant === 'tooltip' && status.message ? (
              <Tooltip content={status.message} touchTrigger="always">
                <View style={s.statusTarget}>{statusIcon}</View>
              </Tooltip>
            ) : (
              <View {...DECORATIVE}>{statusIcon}</View>
            )
          ) : null}
          {end}
        </SlotSizeContext.Provider>
      </ConnectedGroupReset>
    </Pressable>
  );
}
