// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Dialog — a modal surface that blocks the screen until the person responds (core Dialog).
 * @input isOpen, onOpenChange, children, variant, purpose, isInline; id/isHidden
 * @output An RN `Modal` (transparent, under the system bars) with the scrim and a centred surface (`fullscreen`:
 *   the whole window); `isInline` draws the surface in place with no Modal, scrim or modal behaviour, inside a frame
 *   that is never wider than its parent (the surface fills it up to core's default width, so its words wrap there)
 * @position Anywhere; compose DialogHeader, the body and the actions inside (core anatomy)
 * RN/system control: RN `Modal` (native-first, rn-library.md section 3.7): a system window that takes touches and
 *   screen-reader focus from the app, with Android back as `onRequestClose`. Width and padding are web-only
 *   (DECISIONS A4): the window and the theme's container inset decide.
 * Dismissal by purpose: `info` — scrim tap, Android back, VoiceOver escape; `form` — back/escape, and the scrim
 *   only until an input calls `markInteracted` (FormInteractionContext, provided here); `required` — none.
 * Motion: `fade` for standard; `fullscreen` slides up, and fades instead under Reduce Motion (useMotion).
 * Composition: children inside SurfaceContent (body text defaults, owner slot size and position cleared) and a
 *   ScrollView (inline: it scrolls and bounces only when the content overflows, so a page swipe passes through); the surface is `role="dialog"` with `accessibilityViewIsModal`.
 */
import React from 'react';
import {ScrollView, View, useWindowDimensions} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {FormInteractionContext} from '../internal/interaction';
import {useMotion} from '../platform/useMotion';
import type {DialogCoreProps} from './Dialog.contract';
import {
  DIALOG_CONTAINER_INSET,
  DIALOG_MAX_HEIGHT_FRACTION,
  useDialogStyles,
} from './Dialog.styles';
import {useFormDismissal} from './internal/formDismissal';
import {ModalHost} from './internal/ModalHost';
import {
  OverlayBackdrop,
  overlayRadius,
  useOverlayMaterial,
  useOverlayPaintStyle,
} from '../platform/capabilities/MaterialSurface';
import {useOverflowScroll} from './internal/overflowScroll';
import {SurfaceContent} from './internal/SurfaceContent';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

export type DialogProps = DialogCoreProps & RNBaseProps;

export function Dialog({
  isOpen,
  onOpenChange,
  onDismissed,
  children,
  variant = 'standard',
  purpose = 'info',
  isInline = false,
  id,
  isHidden,
}: DialogProps): React.JSX.Element | null {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Dialog', inspectBase, variant);
  const styles = useDialogStyles();
  const motion = useMotion();
  const window = useWindowDimensions();
  const {interaction, hasInteracted} = useFormDismissal(isOpen);
  const base = baseTargetProps(inspectBase);
  const isFullscreen = variant === 'fullscreen';
  // Glass on iOS 26+ (useOverlayMaterial), as iOS 26's centred form sheet; a fullscreen dialog stays opaque, as a
  // full-screen modal is, and so does an inline preview.
  const overlay = useOverlayMaterial();
  const paint = isFullscreen || isInline ? 'opaque' : overlay;
  const paintStyle = useOverlayPaintStyle(paint);
  // Inline in a page: the body scrolls (and bounces) only when its content overflows, so page swipes pass through.
  const overflowScroll = useOverflowScroll(isInline);

  const body = (
    <FormInteractionContext.Provider value={interaction}>
      <SurfaceContent
        inset={DIALOG_CONTAINER_INSET}
        surface={
          isInline || isFullscreen
            ? undefined
            : styles.surface.standard.backgroundColor
        }>
        <ScrollView
          {...KEYBOARD_PERSIST_TAPS}
          style={isFullscreen ? styles.body.fill : styles.body.scroll}
          contentContainerStyle={styles.body.content}
          {...overflowScroll}>
          {children}
        </ScrollView>
      </SurfaceContent>
    </FormInteractionContext.Provider>
  );

  if (isInline) {
    if (!isOpen) {
      return null;
    }
    return (
      <View
        {...base}
        role="group"
        style={[styles.surface.inlineFrame, base.style]}>
        <View style={styles.surface.inline}>{body}</View>
      </View>
    );
  }

  const close = () => onOpenChange(false);
  const onEscape = purpose === 'required' ? undefined : close;
  const onBackdrop =
    purpose === 'info'
      ? close
      : purpose === 'form'
        ? () => (hasInteracted() ? undefined : close())
        : undefined;
  return (
    <ModalHost
      isOpen={isOpen}
      animation={isFullscreen && !motion.reduced ? 'slide' : 'fade'}
      onEscape={onEscape}
      onBackdrop={onBackdrop}
      contentStyle={
        isFullscreen ? styles.layout.fullscreen : styles.layout.standard
      }
      isHidden={isHidden === true}
      {...(id !== undefined ? {testID: `${id}-modal`} : null)}
      {...(onDismissed ? {onDismissed} : null)}>
      <View
        {...base}
        role="dialog"
        accessibilityViewIsModal
        style={[
          isFullscreen
            ? styles.surface.fullscreen
            : [
                styles.surface.standard,
                paintStyle,
                {maxHeight: window.height * DIALOG_MAX_HEIGHT_FRACTION},
              ],
          base.style,
        ]}>
        <OverlayBackdrop
          paint={paint}
          {...(overlayRadius(styles.surface.standard) !== undefined
            ? {cornerRadius: overlayRadius(styles.surface.standard)!}
            : null)}
          {...(id !== undefined ? {testID: `${id}-material`} : null)}
        />
        {body}
      </View>
    </ModalHost>
  );
}
