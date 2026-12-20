// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatLayoutScrollButton — the floating "scroll to latest" button above the composer (core ChatLayoutScrollButton).
 * @input isVisible, label (expands the button, e.g. "New messages"), onClick; id/isHidden on the frame
 * @output a fading frame holding core's popover pill (`shadow.med`, `size.elementMd` tall) around a ghost md B03
 *   IconButton (chevronDown), or a ghost md B03 Button with the label and the chevron when `label` is set; invisible frames take no touches and leave the accessibility tree
 * @position ChatLayout renders it by default above the composer dock; callers may place their own
 * RN/system control: B03 IconButton/Button (RN `Pressable` with the floor, audit and press feedback); no system
 *   jump-to-latest control exists. The fade is RN `Animated` with useMotion (native driver; none under Reduce Motion).
 * Accessibility: named by `label`, else by the catalog's "Scroll to latest messages"; hidden from screen readers while
 *   not visible, and out of the keyboard focus order then: the pill sits in the platform's InertView (on Android its
 *   native view blocks focus for the faded-out button; on iOS `pointerEvents="none"` already takes it out).
 * Material: under a capabilities provider's `surfaceMaterial` (translucent or material) the pill floats over the messages
 *   as a material surface (MaterialBackdrop) instead of the opaque popover fill.
 * Composition: none.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import {Button} from '../Button/Button';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {IconButton} from '../IconButton/IconButton';
import {baseTargetProps} from '../internal/base';
import {
  MaterialBackdrop,
  useSurfaceMaterial,
} from '../platform/capabilities/MaterialSurface';
import {useMotion} from '../platform/useMotion';
import {InertView} from '../../platform/src/focus/InertView';
import type {ChatLayoutScrollButtonCoreProps} from './ChatLayoutScrollButton.contract';
import {
  CHAT_SCROLL_ICON,
  useChatLayoutScrollButtonStyles,
} from './ChatLayoutScrollButton.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import type {OneOfPress} from '../internal/pressProps';

/** Core requires `onClick`; React Native's `onPress` is the same press, so the props take either. */
export type ChatLayoutScrollButtonProps = Omit<
  ChatLayoutScrollButtonCoreProps,
  'onClick' | 'onPress'
> &
  OneOfPress &
  RNBaseProps;

export function ChatLayoutScrollButton({
  isVisible,
  label,
  onClick: onClickProp,
  onPress,
  ...base
}: ChatLayoutScrollButtonProps): React.JSX.Element {
  useInspectable('ChatLayoutScrollButton', base);
  // The props require one of the two (OneOfPress), so the fallback never runs; it keeps the type a handler.
  const onClick = pressHandler(onPress, onClickProp) ?? (() => undefined);
  const s = useChatLayoutScrollButtonStyles();
  const strings = useStrings();
  const motion = useMotion();
  const opacity = React.useRef(new Animated.Value(isVisible ? 1 : 0)).current;
  React.useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: isVisible ? 1 : 0,
      duration: motion.duration,
      easing: motion.easing,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [isVisible, motion.duration, motion.easing, opacity]);
  const hidden = base.isHidden === true || !isVisible;
  const baseProps = baseTargetProps(base);
  const hasLabel = label !== undefined && label !== '';
  const paint = useSurfaceMaterial();
  return (
    <Animated.View
      {...baseProps}
      pointerEvents={isVisible ? 'box-none' : 'none'}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[s.frame, {opacity}, baseProps.style]}>
      <InertView inert={hidden}>
        <View style={[s.pill, paint !== 'opaque' && s.pillMaterial]}>
          <MaterialBackdrop
            paint={paint}
            fill={s.pill.backgroundColor}
            cornerRadius={s.pill.borderRadius}
          />
          {hasLabel ? (
            <Button
              label={label}
              icon={CHAT_SCROLL_ICON}
              variant="ghost"
              size="md"
              onClick={onClick}
            />
          ) : (
            <IconButton
              label={strings.chatScrollToLatest}
              icon={CHAT_SCROLL_ICON}
              variant="ghost"
              size="md"
              onClick={onClick}
            />
          )}
        </View>
      </InertView>
    </Animated.View>
  );
}

ChatLayoutScrollButton.astryxPart = 'ChatLayoutScrollButton';
