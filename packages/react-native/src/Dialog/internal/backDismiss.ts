// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Android back for surfaces that are not in a Modal (Modal has `onRequestClose`): no-scrim BottomSheet and Drawer,
 * Popover and HoverCard in the layer. While `active`, a hardware back press calls `onEscape` and is consumed; the
 * most recently registered listener runs first (React Native's BackHandler order), so the last-opened surface
 * closes first. iOS has no back button; its escape path is `onAccessibilityEscape` on the surface. Not exported.
 * Registered through the router-free BackRegistry (platform/backRegistry), so a navigator knows a surface takes back.
 */
import {useBackHandler} from '../../platform/backRegistry';

export function useBackDismiss(
  active: boolean,
  onEscape: (() => void) | undefined,
): void {
  useBackHandler(
    () => {
      onEscape?.();
      return true;
    },
    active && onEscape !== undefined,
  );
}
