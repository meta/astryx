// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Overlay — compact actions or labels layered over media, a card or another bounded surface, with an optional
 * scrim and a reveal rule (core Overlay).
 * @input content (inside the scrim), children (the base surface), showOn, isOpen, scrim, position, align; id/isHidden
 * @output A root View holding the base, and an absolutely positioned scrim with the content above it
 * @position Inside a card, thumbnail or media tile; not for floating, anchored content (Popover/Tooltip/Dialog)
 * RN/system control: none fits — RN has no media-overlay control; `Modal` covers the screen, not a surface.
 * Reveal: `always` shows; `hover` (and its alias) shows while a mouse/trackpad pointer is over it or focus is
 *   inside it, and on touch a tap on the base toggles it (core's touch toggle); `focus` shows while focus is
 *   inside. While a screen reader runs (useScreenReaderEnabled) the hover/focus modes show the content, since a
 *   screen-reader user cannot hover or perform the revealing tap. `isOpen` overrides all of them. Hidden content
 *   stays mounted (`display: 'none'`).
 * Composition: content and base are slots; content reads on-colours through MediaTheme for its scrim. The
 *   root is `accessible={false}` with no label: base and content are separately usable (A §4.2).
 */
import React from 'react';
import {View} from 'react-native';
import type {PointerEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import {MediaTheme} from '../theme/MediaTheme';
import type {OverlayCoreProps} from './Overlay.contract';
import {useOverlayStyles} from './Overlay.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type OverlayProps = OverlayCoreProps & RNBaseProps;

const MEDIA_SIDE = {dark: 'dark', light: 'light', none: 'off'} as const;

function isPointer(event: PointerEvent): boolean {
  const type = event.nativeEvent.pointerType;
  return type === 'mouse' || type === 'pen';
}

export function Overlay({
  content,
  children,
  showOn = 'always',
  isOpen,
  scrim = 'dark',
  position = 'fill',
  align = 'end',
  id,
  isHidden,
}: OverlayProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Overlay', inspectBase);
  const styles = useOverlayStyles();
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const [toggled, setToggled] = React.useState(false);
  const isScreenReader = useScreenReaderEnabled();

  const onHover = showOn === 'hover' || showOn === 'hover-or-focus';
  const onFocus = showOn !== 'always';
  // Under a screen reader the content is already shown, so a tap on the base must not hide it again.
  const touchToggles = isOpen === undefined && onHover && !isScreenReader;
  const visible =
    isOpen ??
    (showOn === 'always' ||
      isScreenReader ||
      (onHover && (hovered || toggled)) ||
      (onFocus && focused));

  const base = baseTargetProps(inspectBase);
  return (
    <View
      {...base}
      accessible={false}
      style={[styles.root.box, base.style]}
      {...(onHover
        ? {
            onPointerEnter: (event: PointerEvent) =>
              isPointer(event) && setHovered(true),
            onPointerLeave: (event: PointerEvent) =>
              isPointer(event) && setHovered(false),
          }
        : null)}
      {...(onFocus
        ? {onFocus: () => setFocused(true), onBlur: () => setFocused(false)}
        : null)}
      {...(touchToggles
        ? {
            // Bubbling responder: a press target inside (an action in the content) claims its own touch first,
            // so only a tap on the base or the scrim reaches here.
            onStartShouldSetResponder: () => true,
            onResponderRelease: () => setToggled(value => !value),
          }
        : null)}>
      {children}
      <View
        {...(id !== undefined ? {testID: `${id}-scrim`} : null)}
        style={[
          styles.scrim.base,
          styles.scrim[position],
          styles.scrim[scrim],
          styles.align[align],
          visible ? null : styles.scrim.hidden,
        ]}>
        <MediaTheme mode={MEDIA_SIDE[scrim]}>{content}</MediaTheme>
      </View>
    </View>
  );
}
