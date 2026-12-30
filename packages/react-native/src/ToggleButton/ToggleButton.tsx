// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ToggleButton — a button that stays pressed or unpressed (core ToggleButton).
 * @input label, isPressed, onPressedChange, size, elevation, isDisabled, isLoading, icon, isIconOnly, pressedIcon,
 *   children (visible words), tooltip, value; id/isHidden
 * @output a Pressable exposing the pressed state: role togglebutton with `checked` on iOS; on Android role button with
 *   `selected` and "not selected" in the value while unpressed, an empty value while pressed (RN's Android togglebutton
 *   is a widget TalkBack calls a switch); pressed: secondary fill, semibold words, pressed icon;
 *   icon-only (an icon and no words, or isIconOnly) is square, named by label, with label as its tooltip
 * @position standalone for bold/mute/favorite; in a ToggleButtonGroup (value required) or a ButtonGroup
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: React Native `Pressable` — RN `Switch` was considered and rejected: a switch is a setting
 *   (core: use Switch for those), not a pressed action, and cannot carry a label, icon or the button look.
 * Composition: in a ToggleButtonGroup with a value, the group owns the pressed state (isPressed/onPressedChange are
 *   ignored, core); a ButtonGroup/ToggleButtonGroup disables it and squares the corners it shares (PositionContext).
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {HostInstance} from 'react-native';
import {ButtonElevationOwnerContext} from '../Button/internal/group';
import {
  BUTTON_ICON_SLOT,
  BUTTON_SPINNER_SIZE,
  useButtonStyles,
} from '../Button/Button.styles';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {useIconButtonStyles} from '../IconButton/IconButton.styles';
import {
  composeLabel,
  noteActivation,
  useAnnounceOnChange,
  useTargetAudit,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {
  connectedMemberStyle,
  connectedSeamStyle,
  useConnectedGroup,
} from '../internal/connectedGroup';
import {toggleButtonAccessibility} from '../internal/platformRoles';
import {SlotSizeContext, useSlotSize} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {
  pressHint,
  useTooltipTrigger,
  useWrappedTooltipHint,
} from '../internal/tooltip';
import {useStrings} from '../i18n/strings';
import {useHaptics} from '../platform/haptics';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {cornerRadiiOf} from '../platform/useRowPressFeedback';
import {AnimatedPressable} from '../platform/Pressable';
import {usePressScale} from '../platform/usePressScale';
import {Spinner} from '../Spinner/Spinner';
import {StackContext, useParentStack} from '../Stack/internal/StackFrame';
import {parentStretches} from '../Stack/internal/selfAlign';
import {withoutPadding} from '../theme/componentOverrides';
import {usePressableOverrides} from '../theme/internal/usePressableOverrides';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {ToggleButtonGroupContext} from './internal/group';
import type {ToggleButtonCoreProps} from './ToggleButton.contract';
import {useToggleButtonStyles} from './ToggleButton.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';
import {warnIfNameHidesVisibleWords} from '../internal/accessibleNameOverride';

export type ToggleButtonProps = ToggleButtonCoreProps & RNBaseProps;

export function ToggleButton({
  label,
  isPressed: isPressedProp = false,
  onPressedChange,
  size,
  elevation = 'none',
  isDisabled: isDisabledProp = false,
  isLoading = false,
  icon,
  isIconOnly = false,
  pressedIcon,
  children,
  tooltip,
  value,
  accessibilityLabel,
  accessibilityHint,
  ...base
}: ToggleButtonProps): React.JSX.Element {
  useInspectable('ToggleButton', base, undefined, size);
  const b = useButtonStyles();
  const square = useIconButtonStyles();
  const s = useToggleButtonStyles();
  const a = useAstryx();
  const strings = useStrings();
  const resolvedSize = useSlotSize(size, 'md');
  const group = React.useContext(ToggleButtonGroupContext);
  const connected = useConnectedGroup();
  const position = usePosition();
  const stack = useParentStack();
  const groupOwnsElevation =
    React.useContext(ButtonElevationOwnerContext) ||
    connected?.join === 'flush';

  const isGroupMember = group !== null && value !== undefined;
  const isPressed = isGroupMember ? group.value.includes(value) : isPressedProp;
  const isDisabled =
    isDisabledProp ||
    connected?.isDisabled === true ||
    group?.isDisabled === true;
  const isBlocked = isDisabled || isLoading;
  const hasWords = children !== undefined && children !== '';
  const iconOnly = isIconOnly || (icon !== undefined && !hasWords);
  const words = hasWords ? children : label;
  // core: an icon-only toggle shows its label as the tooltip.
  const tooltipWords = tooltip ?? (iconOnly ? label : undefined);

  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'ToggleButton',
    ...(hitSlop ? {hitSlop} : null),
  });
  const trigger = useTooltipTrigger(tooltipWords, ref, {hasAction: !isBlocked});
  const derivedHint = pressHint(
    trigger.accessibilityHint,
    useWrappedTooltipHint(),
    label,
  );
  const hint =
    accessibilityHint !== undefined && accessibilityHint !== ''
      ? accessibilityHint
      : derivedHint;
  // The visible words: the children, else the label when it is drawn (an icon-only toggle draws none).
  warnIfNameHidesVisibleWords(
    'ToggleButton',
    accessibilityLabel,
    typeof words === 'string' && !iconOnly ? words : undefined,
  );
  useAnnounceOnChange(isLoading ? strings.loading : undefined);
  // Theme component overrides (DECISIONS I13): core renders ToggleButton as a ghost Button, so it reads Button's rules.
  // `pressed` means a finger is down, not the toggle's on state.
  const pressable = usePressableOverrides(
    'Button',
    {variant: 'ghost', size: resolvedSize, disabled: isDisabled},
    {fontWeight: a.tokens.font.weight.medium},
    isBlocked,
  );
  const o = pressable.styles;
  const themed =
    iconOnly && o.root !== undefined ? withoutPadding(o.root) : o.root;
  const feedback = usePressFeedback(
    typeof themed?.borderRadius === 'number'
      ? themed.borderRadius
      : a.tokens.radius.element,
  );
  const [isFocused, setFocused] = React.useState(false);
  // Core renders ToggleButton through Button, so it shrinks on press as Button does (usePressScale): never while
  // blocked, or as a ButtonGroup member; a ToggleButtonGroup member shrinks.
  const pressScale = usePressScale({
    isInactive: isBlocked || connected?.isMemberPressScaled === false,
  });
  const onPressIn = () => {
    pressable.onPressIn();
    pressScale.onPressIn();
  };
  const onPressOut = () => {
    trigger.onPressOut?.();
    pressable.onPressOut();
    pressScale.onPressOut();
  };

  const haptics = useHaptics();
  const onPress = () => {
    if (isBlocked) {
      return;
    }
    noteActivation(ref.current);
    // A toggle, not a plain tap: the pressed state flips (capabilities/hapticMap `toggle`).
    haptics.toggle(!isPressed);
    if (isGroupMember) {
      group.toggle(value);
    } else {
      onPressedChange?.(!isPressed);
    }
  };

  const fill = isDisabled
    ? isPressed
      ? s.fill.disabledPressed
      : s.fill.disabledUnpressed
    : isPressed
      ? s.fill.pressed
      : s.fill.unpressed;
  const wordsColor =
    (isDisabled ? undefined : o.text?.color) ??
    (isDisabled ? s.words.disabled : s.words.enabled).color;
  const glyph = isPressed ? (pressedIcon ?? icon) : icon;
  const ring = (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {/* The wrapper is a plain View: the ring reads no stack there, not the stack around the button (selfAlign). */}
      <StackContext.Provider value={null}>
        <Spinner size={BUTTON_SPINNER_SIZE[resolvedSize]} shade="inherit" />
      </StackContext.Provider>
    </View>
  );
  const leading =
    glyph === undefined ? null : isLoading ? ring : <Icon icon={glyph} />;
  const ringOverLabel = isLoading && glyph === undefined;
  // The Button rule: hug only in a stretching column; a column stack's hAlign (or a row's vAlign) places it otherwise.
  const placement =
    stack?.flow === 'row'
      ? b.placement.rowContent
      : parentStretches(stack)
        ? b.placement.columnContent
        : b.placement.columnContentAligned;
  const baseProps = baseTargetProps(base);
  const pressedA11y = toggleButtonAccessibility({
    strings: strings,
    isPressed: isPressed,
  });

  return (
    <AnimatedPressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={onPress}
      onLongPress={trigger.onLongPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled && tooltipWords === undefined ? {disabled: true} : null)}
      {...(isBlocked ? null : {android_ripple: feedback.androidRipple})}
      accessibilityRole={pressedA11y.accessibilityRole}
      accessibilityLabel={
        accessibilityLabel !== undefined && accessibilityLabel !== ''
          ? accessibilityLabel
          : composeLabel(strings, [label])
      }
      {...(hint !== undefined ? {accessibilityHint: hint} : null)}
      accessibilityState={{
        ...pressedA11y.accessibilityState,
        disabled: isBlocked,
        busy: isLoading,
      }}
      {...(pressedA11y.accessibilityValue
        ? {accessibilityValue: pressedA11y.accessibilityValue}
        : null)}
      style={[
        b.root,
        b.size[resolvedSize],
        iconOnly && square.size[resolvedSize],
        fill,
        !groupOwnsElevation && b.shadow[elevation],
        placement,
        themed,
        connectedMemberStyle(connected, position),
        connectedSeamStyle(connected, position, false),
        feedback.clip,
        isFocused && b.focusRing,
        baseProps.style,
        pressScale.style,
      ]}>
      {state => (
        <SlotSizeContext.Provider value={BUTTON_ICON_SLOT[resolvedSize]}>
          <SurroundingText color={wordsColor} textStyle={b.label}>
            {iconOnly && isLoading && glyph === undefined ? ring : leading}
            {iconOnly ? null : (
              <RNText
                style={[
                  b.label,
                  o.text,
                  {color: wordsColor},
                  isPressed && s.pressedWeight,
                  ringOverLabel && b.concealedLabel,
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
                {...textRamp('label')}>
                {words}
              </RNText>
            )}
            {ringOverLabel && !iconOnly ? (
              <View style={b.loadingOverlay}>{ring}</View>
            ) : null}
            {isBlocked
              ? null
              : feedback.overlay(
                  state,
                  cornerRadiiOf(connectedMemberStyle(connected, position)),
                )}
          </SurroundingText>
        </SlotSizeContext.Provider>
      )}
    </AnimatedPressable>
  );
}

ToggleButton.astryxPart = 'ToggleButton';
