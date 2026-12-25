// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Selectable token — Token's selectable variants: a compact filter, action, suggestion or
 *   entry.
 * @input label, variant, size, icon, isSelected, onSelectedChange, value, isDisabled, onClick, onRemove, href,
 *   description, endContent; id/isHidden
 * @output a one-line chip: leading icon (a check on a selected filter chip), label, endContent and a remove button
 *   with onRemove. filter: a checkbox (a radio in a single-select ChipGroup) with its checked state; assist and
 *   suggestion: a button (a link with href); input: Token's look, a button with onClick
 * @position filter rows, prompt suggestions, category rows, recipient entries; inside a ChipGroup or alone
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: none fits — React Native has no chip; a View row with `Pressable` for the press surface and the
 *   remove button (as Token). Compose FilterChip/AssistChip are not reachable from React Native core.
 * Composition: inside a ChipGroup the group's context decides selection, size and disabled; the icon and endContent
 *   take the word colour through SurroundingText and the `sm` slot size.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {Icon} from '../../Icon/Icon';
import {composeLabel, useTargetAudit} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {useContentAlignSelf} from '../../Stack/internal/selfAlign';
import {isAcceptedHref} from '../../internal/href';
import {useOpenURL} from '../../internal/link';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useStrings} from '../../i18n/strings';
import {useHitSlop} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import type {TokenChipCoreProps} from '../Token';
import {useChipStyles} from './chip.styles';
import {useChipGroup} from './chipContext';
import {pressHandler} from '../../internal/pressProps';
import {screenReaderElementProps} from '../../internal/screenReaderElement';

/** The chip's props, plus the component name its press-target audit uses. */
export type ChipViewProps = TokenChipCoreProps &
  RNBaseProps & {
    inspectName: 'Token';
  };

const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

export function ChipView({
  inspectName,
  label,
  variant,
  size,
  icon,
  isSelected = false,
  onSelectedChange,
  value,
  isDisabled = false,
  onClick: onClickProp,
  onPress,
  onRemove,
  href,
  description,
  endContent,
  ...base
}: ChipViewProps): React.JSX.Element {
  const selfAlign = useContentAlignSelf();
  const onClick = pressHandler(onPress, onClickProp);
  const s = useChipStyles();
  const strings = useStrings();
  const openURL = useOpenURL();
  const group = useChipGroup();
  const kind = variant ?? (group?.isSelectable ? 'filter' : 'assist');
  const chipSize = size ?? group?.size ?? 'md';
  const disabled = isDisabled || group?.isDisabled === true;
  const inGroupSelection =
    kind === 'filter' && group?.isSelectable === true && value !== undefined;
  const selected =
    kind === 'filter' &&
    (inGroupSelection ? group.selected.has(value) : isSelected);
  // A destination the navigation rule rejects is inert (src/internal/href.ts): no link role, nothing opens.
  const link = href !== undefined && isAcceptedHref(href) ? href : undefined;
  const isPressable =
    kind === 'filter' || onClick !== undefined || link !== undefined;
  const surfaceRef = React.useRef<HostInstance>(null);
  const removeRef = React.useRef<HostInstance>(null);
  const surfaceHitSlop = useHitSlop(surfaceRef);
  const removeHitSlop = useHitSlop(removeRef);
  useTargetAudit(isPressable ? surfaceRef : NO_TARGET, {
    component: inspectName,
    hitSlop: surfaceHitSlop,
  });
  useTargetAudit(onRemove !== undefined ? removeRef : NO_TARGET, {
    component: inspectName,
    part: 'remove',
    hitSlop: removeHitSlop,
  });
  const {radius: chipRadius, size: chipTokens} = useAstryx().tokens;
  // The fill sits inside an outlined chip's border, so it takes the concentric corner (Chip.styles `pressTargetOutlined`).
  const feedback = usePressFeedback(
    kind === 'filter' || kind === 'assist'
      ? Math.max(0, chipRadius.element - chipTokens.borderWidth)
      : chipRadius.element,
  );
  const [isFocused, setFocused] = React.useState(false);

  const words = disabled ? s.disabledWords : s.words;
  const iconColour = disabled
    ? s.disabledWords.color
    : kind === 'assist'
      ? s.assistIcon.color
      : s.icon.color;
  const leading = selected ? 'check' : icon;
  const role =
    kind === 'filter'
      ? inGroupSelection && group.type === 'single'
        ? 'radio'
        : 'checkbox'
      : link !== undefined && !disabled
        ? 'link'
        : 'button';

  const press = () => {
    if (disabled) {
      return;
    }
    if (kind === 'filter') {
      if (inGroupSelection) {
        group.toggle(value);
      } else {
        onSelectedChange?.(!isSelected);
      }
    }
    onClick?.();
    if (link !== undefined) {
      openURL(link);
    }
  };

  const contentChildren = (
    <SlotSizeContext.Provider value="sm">
      {leading !== undefined ? (
        <SurroundingText color={iconColour}>
          <Icon icon={leading} size="xsm" />
        </SurroundingText>
      ) : null}
      <SurroundingText color={words.color} textStyle={s.label[chipSize]}>
        <RNText
          style={[s.label[chipSize], words, s.labelBox]}
          numberOfLines={1}
          ellipsizeMode="tail"
          {...textRamp(chipSize === 'lg' ? 'label' : 'supporting')}>
          {label}
        </RNText>
        {endContent !== undefined &&
        endContent !== null &&
        endContent !== false ? (
          <View style={s.end}>{endContent}</View>
        ) : null}
      </SurroundingText>
    </SlotSizeContext.Provider>
  );
  const a11y = {
    accessibilityLabel: composeLabel(strings, [label]),
    ...(description ? {accessibilityHint: description} : null),
  };
  const state = kind === 'filter' ? {disabled, checked: selected} : {disabled};

  const content = isPressable ? (
    <Pressable
      ref={surfaceRef}
      hitSlop={surfaceHitSlop}
      onPress={press}
      {...(disabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole={role}
      {...a11y}
      accessibilityState={state}
      style={[
        s.content,
        onRemove !== undefined
          ? s.contentPadRemovable[chipSize]
          : s.contentPad[chipSize],
        kind === 'filter' || kind === 'assist'
          ? s.pressTargetOutlined
          : s.pressTarget,
        onRemove !== undefined && s.pressTargetRemovable,
        feedback.clip,
        isFocused && s.focusRing,
      ]}>
      {pressState => (
        <>
          {contentChildren}
          {disabled
            ? null
            : feedback.overlay(
                pressState,
                onRemove !== undefined ? s.pressTargetRemovable : null,
              )}
        </>
      )}
    </Pressable>
  ) : (
    <View
      {...screenReaderElementProps()}
      accessibilityRole="text"
      {...a11y}
      {...(disabled ? {accessibilityState: {disabled: true}} : null)}
      style={s.content}>
      {contentChildren}
    </View>
  );

  const baseProps = baseTargetProps(base);
  return (
    <View
      accessible={false}
      {...baseProps}
      style={[
        s.root,
        selfAlign,
        s.size[chipSize],
        isPressable &&
          (onRemove !== undefined ? s.rootPressableRemovable : s.rootPressable),
        s.shape[kind],
        selected && s.selected,
        baseProps.style,
      ]}>
      {content}
      {onRemove !== undefined ? (
        <Pressable
          ref={removeRef}
          hitSlop={removeHitSlop}
          onPress={() => (disabled ? undefined : onRemove())}
          {...(disabled ? {disabled: true} : null)}
          accessibilityRole="button"
          accessibilityLabel={composeLabel(strings, [strings.remove, label])}
          accessibilityState={{disabled}}
          style={s.remove}>
          <SurroundingText color={words.color}>
            <Icon icon="close" size="xsm" />
          </SurroundingText>
        </Pressable>
      ) : null}
    </View>
  );
}
