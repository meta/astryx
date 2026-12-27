// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Forwarding `AccessibilityProps` (src/accessibility.ts): the keys every view passes through, and `accessibilityOf`,
 * which picks the ones a caller set (undefined keys left out, so a spread never overrides a view's own default such as
 * the zoom pager's `adjustable` role). Used by the present and the absent render alike, so a screen reader hears the
 * same control either way.
 */
import type {AccessibilityProps} from './accessibility';

export const ACCESSIBILITY_KEYS = [
  'accessible',
  'accessibilityLabel',
  'accessibilityHint',
  'accessibilityRole',
  'accessibilityState',
  'accessibilityValue',
  'accessibilityActions',
  'onAccessibilityAction',
  'onAccessibilityEscape',
  'accessibilityElementsHidden',
  'importantForAccessibility',
  'accessibilityLanguage',
  'accessibilityLiveRegion',
  'accessibilityViewIsModal',
] as const satisfies ReadonlyArray<keyof AccessibilityProps>;

/** The accessibility props `props` carries (set keys only), ready to spread onto a native or plain view. */
export function accessibilityOf(props: AccessibilityProps): AccessibilityProps {
  const picked: Record<string, unknown> = {};
  for (const key of ACCESSIBILITY_KEYS) {
    const value = props[key];
    if (value !== undefined) {
      picked[key] = value;
    }
  }
  return picked as AccessibilityProps;
}

/**
 * The host-level accessibility props (what React Native applies to the host view itself, not to an element inside it):
 * for a control whose accessibility element is a native control inside the host (the iOS button and text field), the
 * element props travel as the spec's `ax*` props and these stay on the host.
 */
export const HOST_ACCESSIBILITY_KEYS = [
  'accessibilityActions',
  'onAccessibilityAction',
  'onAccessibilityEscape',
  'accessibilityElementsHidden',
  'importantForAccessibility',
  'accessibilityLiveRegion',
  'accessibilityViewIsModal',
] as const satisfies ReadonlyArray<keyof AccessibilityProps>;

export type HostAccessibilityProps = Pick<
  AccessibilityProps,
  (typeof HOST_ACCESSIBILITY_KEYS)[number]
>;

/** The host-level accessibility props `props` carries (set keys only). */
export function hostAccessibilityOf(
  props: AccessibilityProps,
): HostAccessibilityProps {
  const picked: Record<string, unknown> = {};
  for (const key of HOST_ACCESSIBILITY_KEYS) {
    const value = props[key];
    if (value !== undefined) {
      picked[key] = value;
    }
  }
  return picked as HostAccessibilityProps;
}
