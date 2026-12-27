// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SegmentedControlItem — one segment of a SegmentedControl (core SegmentedControlItem).
 * @input value, label, isLabelHidden, icon, isDisabled; id/isHidden on the segment
 * @output a Pressable segment: icon and words (one line, ellipsis when narrow), the raised pill when selected; in a
 *   wrapping track (large text) it starts from its words' width, grows to fill its row and keeps the segment height
 * @position inside SegmentedControl, which owns the selection; outside one a segment is unselected and does nothing
 * RN/system control: React Native `Pressable` with the platform's press feedback (usePressFeedback: iOS overlay,
 *   Android ripple); see SegmentedControl for the system controls considered.
 * Accessibility: role radio, `checked` when selected, named by `label` (also when hidden), disabled
 *   with the control or alone; the control's disabled reason is the hint and shows on a long press.
 * Composition: reads SegmentedControlContext and B01's ConnectedGroupContext (connectedMemberStyle: no frame of its
 *   own under `flush`) with its PositionContext place; the pill is an inner layer so the segment keeps no radius.
 */
import React from 'react';
import {
  Text as RNText,
  View,
  type LayoutChangeEvent,
  type TextLayoutEvent,
} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {
  connectedMemberStyle,
  useConnectedGroup,
} from '../internal/connectedGroup';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useTooltipTrigger} from '../internal/tooltip';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useComponentOverrides} from '../theme/componentOverrides';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {
  breaksInsideAWord,
  warnWhenWrapped,
  wordParts,
} from './internal/wrapWarning';
import {useSegmentedControl} from './internal/context';
import type {SegmentedControlItemCoreProps} from './SegmentedControlItem.contract';
import {
  SEGMENT_ICON_SLOT,
  useSegmentedControlItemStyles,
} from './SegmentedControlItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type SegmentedControlItemProps = SegmentedControlItemCoreProps &
  RNBaseProps;

export function SegmentedControlItem({
  value,
  label,
  isLabelHidden = false,
  icon,
  isDisabled: isDisabledProp = false,
  ...base
}: SegmentedControlItemProps): React.JSX.Element {
  useInspectable('SegmentedControlItem', base);
  const s = useSegmentedControlItemStyles();
  const a = useAstryx();
  const control = useSegmentedControl();
  const group = useConnectedGroup();
  const position = usePosition();
  const isSelected = control?.value === value;
  const isGroupDisabled = group?.isDisabled === true;
  const isDisabled = isDisabledProp || isGroupDisabled;
  const reason = isGroupDisabled ? control?.disabledMessage : undefined;
  const size = control?.size ?? 'md';
  const layout = control?.layout ?? 'hug';
  const wraps = control?.wraps === true;
  const platformPill =
    control?.platformShape === true
      ? wraps
        ? s.platformWrappedPill[size]
        : s.platformPill
      : null;

  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'SegmentedControlItem',
    ...(hitSlop ? {hitSlop} : null),
  });
  const trigger = useTooltipTrigger(reason, ref);
  const feedback = usePressFeedback(
    platformPill?.borderRadius ?? s.pill.borderRadius,
  );
  const [isFocused, setFocused] = React.useState(false);
  const isBlocked = isDisabled || control === null;
  // Theme component overrides (DECISIONS I13): the selected segment's surface is the pill this item draws.
  const o = useComponentOverrides('SegmentedControlItem', {
    size,
    selected: isSelected,
    disabled: isDisabled,
  });
  // A label broken inside a word asks the track to wrap (its segments then keep their words' width); development also
  // warns, once per label, when a label wraps at the default text size.
  const reportWordBreak = control?.reportWordBreak;
  // A wrapping track balances its rows from each segment's one-line width (icon, words and padding), measured unseen.
  const reportNaturalWidth = control?.reportNaturalWidth;
  const onNaturalFrame = (event: LayoutChangeEvent) => {
    if (position !== null) {
      reportNaturalWidth?.(position.index, event.nativeEvent.layout.width);
    }
  };
  const onLabelLayout = (event: TextLayoutEvent) => {
    // Broken inside a word: the track re-lays out wrapping (no warning, nothing is wrong yet); a word wrap warns.
    if (
      breaksInsideAWord(
        label,
        event.nativeEvent.lines.map(line => line.text),
      )
    ) {
      reportWordBreak?.();
    } else if (__DEV__) {
      warnWhenWrapped(label, a.textScale)(event);
    }
  };
  // The fallback check: the label's box against its longest word's own width, both from layout.
  // Every part measured (the widest glyphs, not the most letters, decide).
  const widths = React.useRef<{label: number; parts: number[]; of: string}>({
    label: -1,
    parts: [],
    of: label,
  });
  // New words: forget the old measures (an idempotent reset, safe in render).
  if (widths.current.of !== label) {
    widths.current = {label: -1, parts: [], of: label};
  }
  // The label's box and its words' measures are laid out in one commit, but their layout events arrive one at a time: a
  // style change between them (the selected segment's semibold, a text size step) briefly pairs one new width with the
  // other's old one, which read as a word wider than its box and switched the track to wrapping for good on the first
  // selection change (remounting every segment). The check runs once that commit's events are all in.
  const pendingCheck = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const reportWordBreakRef = React.useRef(reportWordBreak);
  reportWordBreakRef.current = reportWordBreak;
  React.useEffect(
    () => () => {
      if (pendingCheck.current !== null) {
        clearTimeout(pendingCheck.current);
      }
    },
    [],
  );
  const checkWidths = () => {
    if (pendingCheck.current !== null) {
      return;
    }
    pendingCheck.current = setTimeout(() => {
      pendingCheck.current = null;
      const {label: box, parts} = widths.current;
      if (box > 0 && parts.some(part => part > box + 0.5)) {
        reportWordBreakRef.current?.();
      }
    }, 0);
  };
  const onLabelFrame = (event: LayoutChangeEvent) => {
    widths.current.label = event.nativeEvent.layout.width;
    checkWidths();
  };
  const onWordFrame = (index: number, event: LayoutChangeEvent) => {
    widths.current.parts[index] = event.nativeEvent.layout.width;
    checkWidths();
  };
  const words = [
    s.label,
    s.labelSize[size],
    isSelected && s.selectedLabel,
    isDisabled && s.disabledLabel,
  ];
  const color = (
    isDisabled ? s.disabledLabel : isSelected ? s.selectedLabel : s.label
  ).color;
  const baseProps = baseTargetProps(base);

  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => {
        if (!isBlocked) {
          control.select(value);
        }
      }}
      onLongPress={trigger.onLongPress}
      onPressOut={trigger.onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled && reason === undefined ? {disabled: true} : null)}
      {...(isBlocked ? null : {android_ripple: feedback.androidRipple})}
      accessible
      accessibilityRole="radio"
      accessibilityLabel={label}
      {...(trigger.accessibilityHint !== undefined
        ? {accessibilityHint: trigger.accessibilityHint}
        : null)}
      accessibilityState={{checked: isSelected, disabled: isDisabled}}
      style={[
        s.segment,
        s.padding[size],
        s.layout[layout],
        wraps && [s.wrapped, s.wrappedHeight[size]],
        connectedMemberStyle(group, position),
        platformPill,
        feedback.clip,
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state => (
        <>
          {isSelected ? <View style={[s.pill, platformPill, o.root]} /> : null}
          <SlotSizeContext.Provider value={SEGMENT_ICON_SLOT[size]}>
            <SurroundingText color={color}>
              {icon !== undefined ? <Icon icon={icon} /> : null}
              {isLabelHidden ? null : (
                // Never cut: a label wider than its segment wraps at word breaks (a single word longer than
                // the segment breaks inside it) and the segment grows taller; development warns when it wraps at the
                // default text size, where a shorter label or `layout="hug"` reads better.
                <RNText
                  style={words}
                  {...textRamp('label')}
                  onTextLayout={onLabelLayout}
                  onLayout={onLabelFrame}>
                  {label}
                </RNText>
              )}
              {/* Each unbreakable part measured at its own width, unseen and unread: one wider than the label's box would
                  break inside a word (a fallback for renderers without text-line events). */}
              {/* In a wrapping track: the segment's content on one line at its own width, unseen and unread (the track's
                  balanced rows read it). */}
              {wraps && reportNaturalWidth !== undefined ? (
                <View
                  pointerEvents="none"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={s.measureRoom}>
                  <View
                    style={[s.naturalRow, s.padding[size]]}
                    onLayout={onNaturalFrame}>
                    {icon !== undefined ? <Icon icon={icon} /> : null}
                    {isLabelHidden ? null : (
                      <RNText
                        style={[words, s.measureWord]}
                        {...textRamp('label')}
                        numberOfLines={1}>
                        {`${label}\u2060`}
                      </RNText>
                    )}
                  </View>
                </View>
              ) : null}
              {isLabelHidden || wraps ? null : (
                <View
                  pointerEvents="none"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={s.measureRoom}>
                  {wordParts(label).map((part, index) => (
                    // A word joiner after it (no width, no break): a measure never reads as the label's own text node.
                    <RNText
                      key={index}
                      style={[words, s.measureWord]}
                      {...textRamp('label')}
                      onLayout={event => onWordFrame(index, event)}
                      numberOfLines={1}>
                      {`${part}\u2060`}
                    </RNText>
                  ))}
                </View>
              )}
            </SurroundingText>
          </SlotSizeContext.Provider>
          {isBlocked ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}

SegmentedControlItem.astryxPart = 'SegmentedControlItem';
