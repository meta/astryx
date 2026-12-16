// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `SafeAreaView` (react-native-safe-area-context's name and props): a View whose chosen edges are padded (or
 * margined) by the nearest provider's insets. The native `AstryxSafeAreaView` applies them in its shadow node, so the
 * padding is part of the same layout as the insets — never a frame late — and its first layout already uses the
 * context's numbers (`initialInsets`). Where the native view is absent (web, Jest, an older binary) the same rule is
 * applied here, in JavaScript, from the context (`safeAreaEdgeStyle`): content never loses its padding.
 */
import React from 'react';
import {I18nManager, Platform, StyleSheet, View} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import {AstryxPlatform} from '../platform';
// The view's spec is imported here, beside its probe (isSafeAreaViewAvailable): the project host check keeps it optional.
import SafeAreaViewHost from '../specs/AstryxSafeAreaViewNativeComponent';
import {SafeAreaInsetsContext} from './SafeAreaProvider';
import type {
  Edge,
  EdgeInsets,
  EdgeMode,
  Edges,
  SafeAreaViewProps,
} from './types';

export const SAFE_AREA_VIEW_NAME = 'AstryxSafeAreaView';

const MODES: ReadonlySet<string> = new Set<EdgeMode>([
  'off',
  'additive',
  'maximum',
]);
const ZERO: EdgeInsets = {top: 0, right: 0, bottom: 0, left: 0};

/** Whether this binary registers the native safe-area view (iOS and Android with the platform linked). */
export function isSafeAreaViewAvailable(): boolean {
  return (
    (Platform.OS === 'ios' || Platform.OS === 'android') &&
    AstryxPlatform.isRegistered(SAFE_AREA_VIEW_NAME)
  );
}

/** Every edge's mode: none given = all `additive`; a list = those `additive`, the rest `off`; an object = its modes, unnamed `off`. */
export function edgeModes(
  edges: Edges | undefined,
): Readonly<Record<Edge, EdgeMode>> {
  if (edges === undefined) {
    return {
      top: 'additive',
      right: 'additive',
      bottom: 'additive',
      left: 'additive',
    };
  }
  if (Array.isArray(edges)) {
    const listed = new Set<string>(edges as readonly string[]);
    return {
      top: listed.has('top') ? 'additive' : 'off',
      right: listed.has('right') ? 'additive' : 'off',
      bottom: listed.has('bottom') ? 'additive' : 'off',
      left: listed.has('left') ? 'additive' : 'off',
    };
  }
  const record = edges as Readonly<Partial<Record<Edge, string>>>;
  const modeOf = (edge: Edge): EdgeMode => {
    const value = record[edge];
    return value !== undefined && MODES.has(value)
      ? (value as EdgeMode)
      : 'off';
  };
  return {
    top: modeOf('top'),
    right: modeOf('right'),
    bottom: modeOf('bottom'),
    left: modeOf('left'),
  };
}

type Slot =
  | 'all'
  | 'horizontal'
  | 'vertical'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'start'
  | 'end';
const SUFFIX: Readonly<Record<Slot, string>> = {
  all: '',
  horizontal: 'Horizontal',
  vertical: 'Vertical',
  left: 'Left',
  right: 'Right',
  top: 'Top',
  bottom: 'Bottom',
  start: 'Start',
  end: 'End',
};

/** I18nManager's direction and left/right swap (fixed until a reload). */
export function layoutDirection(): {
  isRTL: boolean;
  swapLeftAndRightInRTL: boolean;
} {
  try {
    const constants = I18nManager.getConstants?.() as
      {isRTL?: boolean; doLeftAndRightSwapInRTL?: boolean} | undefined;
    const isRTL = constants?.isRTL ?? I18nManager.isRTL ?? false;
    return {
      isRTL: isRTL === true,
      swapLeftAndRightInRTL:
        isRTL === true &&
        (constants?.doLeftAndRightSwapInRTL ??
          I18nManager.doLeftAndRightSwapInRTL) === true,
    };
  } catch {
    return {isRTL: false, swapLeftAndRightInRTL: false};
  }
}

/**
 * The style a `SafeAreaView` gets — the shadow node's rule (common/cpp/AstryxSafeArea/AstryxSafeAreaEdges.h), for the
 * JavaScript fallback and for tests: `style` flattened, then per physical edge whose mode is not `off`, the style's own
 * value for that edge (what Yoga resolves: Start/End by direction, then Left/Right, the axis, the shorthand; points only —
 * a percentage or `auto` is 0) combined with the inset (`additive` = sum, `maximum` = the larger), written to the
 * physical key, with the logical key that would win over it removed. `off` edges keep the style's own keys. Under React
 * Native's RTL left/right swap (app-wide) `…Left`/`…Right` move to `…Start`/`…End` first, as React Native would, and the
 * physical left goes to the logical key that is left in the view's direction (`…End` right to left, `…Start` left to
 * right), so the swap moves nothing. The view's own `direction` style counts; an ancestor's does not.
 */
export function safeAreaEdgeStyle(
  insets: EdgeInsets,
  edges: Edges | undefined,
  mode: 'padding' | 'margin',
  style: StyleProp<ViewStyle>,
  direction: {isRTL: boolean; swapLeftAndRightInRTL: boolean} = {
    isRTL: false,
    swapLeftAndRightInRTL: false,
  },
): ViewStyle {
  const out: Record<string, unknown> = {
    ...((StyleSheet.flatten(style) ?? {}) as Record<string, unknown>),
  };
  const key = (slot: Slot) => `${mode}${SUFFIX[slot]}`;
  const defined = (slot: Slot) =>
    out[key(slot)] !== undefined && out[key(slot)] !== null;
  const modes = edgeModes(edges);
  // The view's own `direction` when it sets one (as the shadow node reads it); the swap follows the app's direction.
  const rtl =
    out.direction === 'rtl'
      ? true
      : out.direction === 'ltr'
        ? false
        : direction.isRTL;
  const swap = direction.isRTL && direction.swapLeftAndRightInRTL;
  if (swap) {
    if (defined('left')) {
      out[key('start')] = out[key('left')];
      delete out[key('left')];
    }
    if (defined('right')) {
      out[key('end')] = out[key('right')];
      delete out[key('right')];
    }
  }
  const first = (order: readonly Slot[]): unknown => {
    for (const slot of order) {
      if (defined(slot)) {
        return out[key(slot)];
      }
    }
    return undefined;
  };
  const points = (value: unknown): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : 0;
  const apply = (edge: Edge, own: number) =>
    modes[edge] === 'maximum'
      ? Math.max(insets[edge], own)
      : insets[edge] + own;
  const leftLogical: Slot = rtl ? 'end' : 'start';
  const rightLogical: Slot = rtl ? 'start' : 'end';
  const own = {
    top: points(first(['top', 'vertical', 'all'])),
    bottom: points(first(['bottom', 'vertical', 'all'])),
    left: points(first([leftLogical, 'left', 'horizontal', 'all'])),
    right: points(first([rightLogical, 'right', 'horizontal', 'all'])),
  };
  if (modes.top !== 'off') {
    out[key('top')] = apply('top', own.top);
  }
  if (modes.bottom !== 'off') {
    out[key('bottom')] = apply('bottom', own.bottom);
  }
  if (modes.left !== 'off') {
    if (swap) {
      out[key(leftLogical)] = apply('left', own.left);
    } else {
      out[key('left')] = apply('left', own.left);
      delete out[key(leftLogical)];
    }
  }
  if (modes.right !== 'off') {
    if (swap) {
      out[key(rightLogical)] = apply('right', own.right);
    } else {
      out[key('right')] = apply('right', own.right);
      delete out[key(rightLogical)];
    }
  }
  return out as ViewStyle;
}

export function SafeAreaView({
  edges,
  mode = 'padding',
  style,
  children,
  ...rest
}: SafeAreaViewProps): React.JSX.Element {
  const insets = React.useContext(SafeAreaInsetsContext);
  const Host = SafeAreaViewHost;
  const isNative = isSafeAreaViewAvailable();
  const modes = edgeModes(edges);
  const nativeEdges = React.useMemo(
    () => ({
      top: modes.top,
      right: modes.right,
      bottom: modes.bottom,
      left: modes.left,
    }),
    [modes.top, modes.right, modes.bottom, modes.left],
  );
  const direction = layoutDirection();
  if (!isNative) {
    return (
      <View
        {...rest}
        style={safeAreaEdgeStyle(
          insets ?? ZERO,
          edges,
          mode,
          style,
          direction,
        )}>
        {children}
      </View>
    );
  }
  const seed = insets ?? ZERO;
  return (
    <Host
      {...rest}
      style={style}
      mode={mode}
      edges={nativeEdges}
      initialInsets={{
        top: seed.top,
        right: seed.right,
        bottom: seed.bottom,
        left: seed.left,
      }}
      isRTL={direction.isRTL}
      swapLeftAndRightInRTL={direction.swapLeftAndRightInRTL}>
      {children}
    </Host>
  );
}
