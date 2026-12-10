// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/BarButton/internal/target.tsx
 * @input What the button draws (children), its drawing's side inside the target, the press or the menu (items, title),
 *   its spoken name, value and state, its large-content title, its id
 * @output `BarTarget`: the whole touch target (44 pt iOS, 48 dp Android) laid out around a smaller drawing (a 36 pt
 *   circle, centred), taking the press; with `menu`, a DropdownMenu (`presentation="auto"`) whose system menu host wraps
 *   the whole target, so the menu opens from the full frame and the target says its expanded state. The pressed overlay
 *   covers the drawing, not the target (`inset`). Library-internal: BarButton draws its face in it; IconButton and other
 *   system-menu triggers can reuse it for a full-target menu around a smaller drawing (build 38's gap b).
 * @position BarButton (library addition)
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {ViewStyle} from 'react-native';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import type {DropdownMenuOption} from '../../DropdownMenu/DropdownMenu.contract';
import {isIOS} from '../../platform/constants';
import {Pressable} from '../../platform/Pressable';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {BAR_TARGET, M3_STATE_LAYER, M3_TARGET} from '../BarButton.styles';

export interface BarTargetProps {
  /** The drawing (a glass circle, a capsule of words): centred in the target. */
  readonly children: React.ReactNode;
  /** The drawing's height (pt), for the pressed overlay's inset and corners. Default: the target's. */
  readonly drawnSide?: number;
  /** The drawing's corner radius for the pressed overlay. Default: half `drawnSide`. */
  readonly drawnRadius?: number;
  readonly onClick?: (() => void) | undefined;
  /** A menu instead of a press: the system menu around the whole target where the platform has one. */
  readonly menu?:
    | {
        readonly items: readonly DropdownMenuOption[];
        readonly title?: string | undefined;
      }
    | undefined;
  readonly label: string;
  /** What the press does, for a screen reader. */
  readonly hint?: string | undefined;
  readonly value?: string | undefined;
  readonly isSelected?: boolean;
  readonly isDisabled?: boolean;
  /** iOS: the large content viewer's title (default `label`). */
  readonly largeContentTitle?: string;
  /** The press target's testID (a menu's: `<id>-trigger`; `<id>` is the menu anchor). */
  readonly id?: string | undefined;
  readonly nativeID?: string | undefined;
  /** The drawing is interactive glass (the engine's GlassView): the glass is the press response, so no drawn overlay. */
  readonly hasGlassResponse?: boolean;
  /** Extra style on the press target (disabled dimming is applied here). */
  readonly style?: ViewStyle | readonly ViewStyle[];
}

export function BarTarget({
  children,
  drawnSide,
  drawnRadius,
  onClick,
  menu,
  label,
  hint,
  value,
  isSelected = false,
  isDisabled = false,
  largeContentTitle,
  id,
  nativeID,
  hasGlassResponse = false,
  style,
}: BarTargetProps): React.JSX.Element {
  const ios = isIOS();
  const target = ios ? BAR_TARGET : M3_TARGET;
  const side = drawnSide ?? (ios ? BAR_TARGET : M3_STATE_LAYER);
  const feedback = usePressFeedback(drawnRadius ?? side / 2, {
    inset: {horizontal: 0, vertical: Math.max(0, (target - side) / 2)},
  });
  const pressable = (
    press: (() => void) | undefined,
    expanded: boolean | undefined,
    testID: string | undefined,
  ) => (
    <Pressable
      {...(testID !== undefined ? {testID} : null)}
      {...(nativeID !== undefined && menu === undefined ? {nativeID} : null)}
      onPress={press}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...(hint !== undefined ? {accessibilityHint: hint} : null)}
      accessibilityState={{
        disabled: isDisabled,
        ...(isSelected ? {selected: true} : null),
        ...(expanded !== undefined ? {expanded} : null),
      }}
      {...(value !== undefined ? {accessibilityValue: {text: value}} : null)}
      {...(ios
        ? {
            accessibilityShowsLargeContentViewer: true,
            accessibilityLargeContentTitle: largeContentTitle ?? label,
          }
        : null)}
      style={[
        {minWidth: target, minHeight: target},
        styles.target,
        isDisabled && styles.disabled,
        style,
      ]}>
      {state => (
        <>
          {children}
          {isDisabled || hasGlassResponse ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
  if (menu === undefined) return pressable(onClick, undefined, id);
  return (
    <DropdownMenu
      {...(id !== undefined ? {id} : null)}
      items={menu.items}
      // The menu is named by the bar item's own label (its identity, as a header's item menu is): DropdownMenu's
      // default name ("Menu") would not match the words the item and the menu's title show.
      button={{label: largeContentTitle ?? label}}
      presentation="auto"
      isDisabled={isDisabled}
      {...(menu.title !== undefined ? {title: menu.title} : null)}
      renderTrigger={trigger =>
        pressable(
          trigger.onClick,
          trigger.isExpanded,
          id !== undefined ? `${id}-trigger` : undefined,
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  target: {alignItems: 'center', justifyContent: 'center', flexShrink: 0},
  disabled: {opacity: 0.4},
});

/** The button's root: hides it (`isHidden`) and carries the inspector's ref (the base props' host). */
export function HiddenWrapper({
  hidden,
  style,
  hostRef,
  children,
}: {
  hidden: boolean;
  style?: ViewStyle | undefined;
  hostRef?: ((node: unknown) => void) | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <View
      style={style}
      {...(hostRef !== undefined ? {ref: hostRef} : null)}
      {...(hidden
        ? {
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants' as const,
          }
        : null)}>
      {children}
    </View>
  );
}
